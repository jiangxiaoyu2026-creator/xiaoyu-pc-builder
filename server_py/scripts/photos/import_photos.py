"""Apply an offline, reviewed photo bundle to missing images only. No live downloads."""
import argparse
import hashlib
import json
import os
import re
import sqlite3
import tempfile
from datetime import datetime, timezone
from pathlib import Path
from uuid import UUID

ROOT = Path(__file__).resolve().parents[3]
HERE = Path(__file__).resolve().parent
BUNDLE = HERE / "staged"
UPLOADS = ROOT / "uploads"


def read_json(path):
    return json.loads(path.read_text(encoding="utf-8"))


def identity(row):
    return tuple("".join(row[f].upper().split()) for f in ("category", "brand", "model"))


def missing(image, uploads):
    if not image or not image.strip():
        return True
    if not re.fullmatch(r"/uploads/[a-zA-Z0-9_.-]+\.(?:webp|png|jpe?g|avif|gif)", image, re.I):
        return False
    return not os.path.lexists(uploads / image.split("/")[-1])


def verify_bundle(rows, staged):
    ready = {}
    for r in rows:
        uid = r["id"]
        if str(UUID(uid)) != uid or uid in ready:
            raise ValueError("Non-unique or invalid product id")
        path = staged / (uid + ".webp")
        if not path.is_file():
            continue
        raw = path.read_bytes()
        if not (512 <= len(raw) <= 4_000_000 and raw[:4] == b"RIFF"
                and raw[8:12] == b"WEBP" and int.from_bytes(raw[4:8], "little") == len(raw) - 8):
            raise ValueError(f"Invalid WebP: {uid}")
        digest = hashlib.sha256(raw).hexdigest()
        prefix = "ref" if r.get("reference") else "product"
        ready[uid] = (r, raw, f"{prefix}-{uid}-{digest[:16]}.webp")
    return ready


def install_file(path, raw):
    if not path.exists():
        with tempfile.NamedTemporaryFile(dir=path.parent, delete=False) as tmp:
            tmp.write(raw)
            tmp.flush()
            os.fsync(tmp.fileno())
        try:
            os.chmod(tmp.name, 0o644)
            os.link(tmp.name, path)  # No clobber, even on a concurrent import.
        finally:
            os.unlink(tmp.name)
    if path.is_symlink() or path.read_bytes() != raw:
        raise ValueError(f"Conflict: {path.name}")


def apply(db, uploads, rows, staged, write=False, rollback=None):
    ready = verify_bundle(rows, staged) if rollback is None else {}
    history = db.parent / "photo-imports"
    target = read_json(rollback) if rollback else list(ready)
    if write and ready:
        uploads.mkdir(exist_ok=True)
    journal = []
    con = sqlite3.connect(db.resolve().as_uri() + "?mode=rw", uri=True, timeout=5)
    con.row_factory = sqlite3.Row
    try:
        con.execute("BEGIN IMMEDIATE" if write else "BEGIN")
        for item in target:
            uid = item["id"] if rollback else item
            hw = con.execute("SELECT id, category, brand, model, image, imageSource, status, price "
                             "FROM hardware WHERE id=?", (uid,)).fetchone()
            if not hw:
                continue
            before = [hw["image"], hw["imageSource"]]
            if rollback:
                if before != item["after"] or identity(hw) != identity(item):
                    continue
                after = item["before"]
            else:
                spec, raw, name = ready[uid]
                if hw["status"] != "active" or hw["price"] <= 0 or identity(spec) != identity(hw):
                    print("Skip changed product", uid)
                    continue
                if not missing(hw["image"], uploads):
                    continue
                if write:
                    install_file(uploads / name, raw)
                after = ["/uploads/" + name, "ai_suggested" if spec.get("reference") else hw["imageSource"]]
            journal.append({**{k: hw[k] for k in ("id", "category", "brand", "model")},
                            "before": before, "after": after})
        if write and journal:
            history.mkdir(exist_ok=True, mode=0o700)
            stamp = datetime.now(timezone.utc).strftime("%Y%m%dT%H%M%S%fZ")
            backup = history / (stamp + ".json")
            with backup.open("x", encoding="utf-8") as f:
                json.dump(journal, f, indent=2, ensure_ascii=False)
                f.flush()
                os.fsync(f.fileno())
            for change in journal:
                con.execute("UPDATE hardware SET image=?, imageSource=? WHERE id=?",
                            (*change["after"], change["id"]))
            con.commit()
            print("Before and after values:", backup)
        print("Updated" if write else "Would update", len(journal), "products")
        return journal
    finally:
        con.close()


if __name__ == "__main__":
    cli = argparse.ArgumentParser()
    cli.add_argument("--apply", action="store_true")
    cli.add_argument("--rollback", type=Path, help="Restore only unmodified rows in this journal")
    opts = cli.parse_args()
    db = ROOT / os.environ.get("SQLITE_DB_PATH", "data/xiaoyu.db")
    apply(db, UPLOADS, read_json(HERE / "catalog-images.json"), BUNDLE, opts.apply, opts.rollback)
