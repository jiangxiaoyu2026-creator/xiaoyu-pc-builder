"""Run from the repo root with python3 -m scripts.build_score_checks. No database writes."""
import asyncio
from types import SimpleNamespace
from unittest.mock import Mock

from server_py.routers.simulator import ValidationRequest, validate_bom


def part(category, model, **specs):
    return SimpleNamespace(id=category + "-id", category=category, model=model,
                           brand="Sample", price=1, specs=specs)


def simulate(*parts):
    db = Mock()
    db.exec.return_value.first.side_effect = parts
    request = ValidationRequest(item_ids=[x.id for x in parts])
    return asyncio.run(validate_bom(request, db))


cpu = part("cpu", "CPU", master_lu_score="650000", power_draw="65W")
gpu = part("gpu", "GPU", ludashiScore="830,000", power_draw=200)
ram = part("ram", "32GB", memoryType="DDR5")
disk = part("disk", "1TB", protocol="PCIe 4.0")
assert simulate(cpu, gpu).total_lu_score == 0
assert simulate(cpu, part("gpu", "GPU", master_lu_score=None), ram, disk).total_lu_score == 0
result = simulate(cpu, gpu, ram, disk, part("fan", "Fan", master_lu_score=80000))
assert result.total_lu_score == 1900000
assert [x["lu_score"] for x in result.items[:4]] == [650000, 830000, 200000, 220000]
assert result.total_power_draw == 355
ram.specs["master_lu_score"] = 170218
disk.specs["master_lu_score"] = 271440
assert simulate(cpu, gpu, ram, disk, ram).total_lu_score == 1921658
print("PASS | complete builds, missing data, memory and disk estimates, explicit scores and duplicates")
