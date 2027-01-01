"""Exercise actual API routes against in-memory fixtures only. Run with python3 scripts/check-catalog-tax.py."""
import os
import sys
from pathlib import Path
from tempfile import TemporaryDirectory

from fastapi import FastAPI
from fastapi.testclient import TestClient
from sqlmodel import SQLModel, Session, create_engine, select
from sqlalchemy.pool import StaticPool

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))


def main():
    from server_py.db import get_session
    from server_py.models import Hardware, PriceHistory, Setting, User
    from server_py.routers import auth, products, settings, simulator, stats
    from server_py.services.ai_service import AiService
    from server_py.services.catalog_tax import DEFAULT_TAX, display_price

    engine = create_engine("sqlite://", connect_args={"check_same_thread": False}, poolclass=StaticPool)
    SQLModel.metadata.create_all(engine)

    def session():
        with Session(engine) as db:
            yield db

    app = FastAPI()
    for mod in (products, settings, simulator, stats):
        app.include_router(mod.router, prefix="/api/" + mod.__name__.split(".")[-1])
    app.dependency_overrides[get_session] = session
    base = dict(brand="Test", model="Board", category="mainboard")
    with Session(engine) as db:
        db.add_all([
            Hardware(id="board", price=1380, previousPrice=1300, costPrice=1100, **base),
            Hardware(id="cpu", price=125, brand="Test", model="CPU", category="cpu"),
            Hardware(id="other", price=799.99, brand="Test", model="Case", category="case"),
            Hardware(id="zero", price=0, status="archived", **base),
            Setting(key="pricingStrategy", value='{"serviceFeeRate":0.06}'),
            PriceHistory(hardwareId="board", hardwareName="Test Board", category="mainboard",
                         oldPrice=1300, newPrice=1380, changeAmount=80, changePercent=6.15),
        ])
        db.commit()

    assert [display_price(p, DEFAULT_TAX) for p in [0, 1, 125, 475, 799.99, 1250, 1380, None]] == [
        0, 5, 135, 505, 850, 1325, 1465, None]
    url = "/api/settings/catalogTax"
    with TestClient(app) as client:
        assert client.get(url).json() == DEFAULT_TAX
        assert client.post(url, json={"enabled": False}).status_code in (401, 403)
        app.dependency_overrides[auth.get_current_user] = lambda: User(role="user")
        assert client.post(url, json={"enabled": False}).status_code == 403
        app.dependency_overrides[auth.get_current_user] = lambda: User(role="admin")
        assert client.post(url, json={"enabled": "false"}).status_code == 422
        assert client.post("/api/settings", json={"catalogTax": {"enabled": 1}}).status_code == 422
        for mode in (True, False, False, True):
            expected = {"board": 1465, "cpu": 135, "other": 850} if mode else {"board": 1380, "cpu": 125, "other": 799.99}
            state = dict(DEFAULT_TAX, enabled=mode)
            assert client.post(url, json={"enabled": mode}).json() == state
            assert client.get(url).json() == state
            common = client.get("/api/settings").json()
            assert common["catalogTax"] == state and common["pricingStrategy"] == {"serviceFeeRate": 0.06}
            body = client.get("/api/products").json()
            assert body["catalogTax"] == state and body["total"] == 3
            assert {row["id"]: row["price"] for row in body["items"]} == expected
            assert {row["id"]: row["priceExTax"] for row in body["items"]} == {"board": 1380, "cpu": 125, "other": 799.99}
            assert all(row["taxIncluded"] == mode for row in body["items"])
            card = client.get("/api/products/batch?ids=board").json()[0]
            assert card["previousPrice"] == (1380 if mode else 1300)
            assert card["price"] == expected["board"]
            assert client.post("/api/products/batch", json={"ids": ["board"]}).json() == [card]
            admin = {p["id"]: p for p in client.get("/api/products/admin").json()["items"]}
            assert admin["board"]["price"] == 1380 and admin["board"]["taxIncludedPrice"] == 1465
            assert admin["zero"]["taxIncludedPrice"] == 0 and admin["zero"]["status"] == "archived"
            validate = client.post("/api/simulator/validate", json={"item_ids": ["board"]}).json()
            assert validate["items"][0]["price"] == expected["board"]
            chart = client.get("/api/stats/product-price-history?hardware_id=board").json()
            assert chart["products"][0]["price"] == expected["board"]
            assert chart["historicalExtremes"]["maxPrice"] == expected["board"]
            with Session(engine) as db:
                ai = AiService(db)
                candidates = ai._active_sellable_hardware(False)
                assert {h.id: h.price for h in candidates} == expected
                ai_items = [ai._hardware_to_result(h) for h in candidates]
                assert {item["id"]: item["priceExTax"] for item in ai_items} == {"board": 1380, "cpu": 125, "other": 799.99}
                assert all(item["price"] == expected[item["id"]] and item["taxIncluded"] == mode for item in ai_items)
                assert not db.dirty
                assert db.get(Hardware, "board").price == 1380
                assert db.get(Hardware, "board").costPrice == 1100
                assert db.exec(select(PriceHistory)).one().newPrice == 1380
        edit = client.put("/api/products/board", json={"price": 1400})
        assert edit.status_code == 200 and edit.json()["price"] == 1400
        assert client.get("/api/products/batch?ids=board").json()[0]["price"] == 1485
        assert client.get("/api/products/batch?ids=board").json()[0]["priceExTax"] == 1400
    print("PASS | default, access, ON/OFF/OFF/ON, admin, list, batch, AI, validator, chart, zero, decimal, edits")


if __name__ == "__main__":
    with TemporaryDirectory() as tmp:
        os.environ["SQLITE_DB_PATH"] = os.path.join(tmp, "isolated.db")
        os.environ["JWT_SECRET"] = os.urandom(32).hex()
        main()
