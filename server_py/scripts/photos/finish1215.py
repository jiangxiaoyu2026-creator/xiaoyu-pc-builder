"""Exact-ID catalog update. Only invoked on the catalog-1215 release."""
import os
import sqlite3
import hashlib
import json
from datetime import datetime, timezone
from import_photos import ROOT, HERE, UPLOADS, identity, missing, install_file, read_json

def update(db, uploads, pack):
    rows = read_json(pack / 'items.json')
    if len(rows) != 6 or len({r['id'] for r in rows}) != 6:
        raise ValueError('Unexpected manifest')
    con = sqlite3.connect(db.resolve().as_uri()+'?mode=rw', uri=True, timeout=10)
    con.row_factory = sqlite3.Row
    changes = []
    try:
        con.execute('BEGIN IMMEDIATE')
        for r in rows:
            hw = con.execute('SELECT id, category, brand, model, image, imageSource, status FROM hardware WHERE id=?',(r['id'],)).fetchone()
            if not hw or identity(hw)!=identity(r):
                raise ValueError('Unexpected product '+r['id'])
            before = dict(hw)
            after = dict(hw)
            if r['category']=='mainboard':
                if hw['status']=='archived':
                    continue
                if hw['status']!='active':
                    raise ValueError('Unexpected board status')
                after['status']='archived'
            else:
                raw = (pack / r['file']).read_bytes()
                if hashlib.sha256(raw).hexdigest()!=r['sha256'] or not raw.startswith(b'\xff\xd8\xff'):
                    raise ValueError('Image verification failed')
                if not missing(hw['image'],uploads):
                    print('Preserved existing image', hw['id'])
                    continue
                if hw['status']!='active':
                    raise ValueError('Out of date')
                uploads.mkdir(exist_ok=True)
                install_file(uploads/r['file'],raw)
                after.update(image='/uploads/'+r['file'], imageSource=r['source'])
            changes.append({'before':before,'after':after})
        if changes:
            history = db.parent/'photo-imports'
            history.mkdir(mode=0o700, exist_ok=True)
            journal = history/('catalog-'+datetime.now(timezone.utc).strftime('%Y%m%dT%H%M%S%fZ')+'.json')
            with journal.open('x',encoding='utf8') as f:
                json.dump(changes, f, ensure_ascii=False, indent=2)
                f.flush()
                os.fsync(f.fileno())
            print('Backup:',journal)
            for change in changes:
                r=change['after']
                if r['category']=='mainboard':
                    con.execute('UPDATE hardware SET status=:status WHERE id=:id',r)
                else:
                    con.execute('UPDATE hardware SET image=:image,imageSource=:imageSource WHERE id=:id',r)
            con.commit()
        print('Catalog archived:',sum(x['after']['status']=='archived' for x in changes),
              'photos:',sum(x['after']['status']=='active' for x in changes))
        return changes
    finally:
        con.close()

if __name__=='__main__':
    update(ROOT / os.environ.get('SQLITE_DB_PATH','data/xiaoyu.db'),UPLOADS,HERE/'release1215')
