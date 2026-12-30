"""One display policy for hardware quotes. Stored prices and history stay untaxed."""
import json
from decimal import Decimal, ROUND_HALF_UP

from ..models import Setting

TAX_KEY = "catalogTax"
DEFAULT_TAX = {"enabled": True, "rate": 0.06, "step": 5}


def get_catalog_tax(session):
    row = session.get(Setting, TAX_KEY)
    if row:
        try:
            value = json.loads(row.value)
            if isinstance(value, dict) and isinstance(value.get("enabled"), bool):
                return {**DEFAULT_TAX, "enabled": value["enabled"]}
        except (TypeError, ValueError):
            pass
    return DEFAULT_TAX.copy()


def display_price(value, policy):
    """Round each positive unit once to the closest multiple, half steps up."""
    if value is None or value <= 0 or not policy["enabled"]:
        return value
    step = policy["step"]
    scaled = Decimal(str(value)) * (1 + Decimal(str(policy["rate"]))) / step
    return max(1, int(scaled.to_integral_value(rounding=ROUND_HALF_UP))) * step
