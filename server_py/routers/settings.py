from fastapi import APIRouter, Depends, HTTPException
from sqlmodel import Session, select
from typing import List, Optional
from ..db import get_session
from ..models import Setting, User
from ..services.catalog_tax import TAX_KEY, DEFAULT_TAX, get_catalog_tax
from .auth import get_current_admin, get_current_user_optional
import json

router = APIRouter()

SENSITIVE_SETTING_KEYS = {"sms_config", "payment_config", "aiSettings"}

def _is_admin(user: Optional[User]) -> bool:
    return user is not None and user.role == "admin"

@router.get("/")
@router.get("")
async def get_all_settings(
    session: Session = Depends(get_session),
    current_user: Optional[User] = Depends(get_current_user_optional)
):
    """获取所有设置。非管理员不返回敏感配置（短信/支付/AI密钥）。"""
    result = {}
    settings = session.exec(select(Setting)).all()
    for s in settings:
        try:
            result[s.key] = json.loads(s.value)
        except:
            result[s.key] = s.value
    result[TAX_KEY] = get_catalog_tax(session)
    if not _is_admin(current_user):
        result = {k: v for k, v in result.items() if k not in SENSITIVE_SETTING_KEYS}
    return result

def _tax_value(data):
    if not isinstance(data, dict) or type(data.get("enabled")) is not bool:
        raise HTTPException(status_code=422, detail="含税报价开关必须是布尔值")
    return {**DEFAULT_TAX, "enabled": data["enabled"]}


@router.post("/")
@router.post("")
async def save_settings(
    data: dict,
    session: Session = Depends(get_session),
    admin: User = Depends(get_current_admin)
):
    """保存多个设置"""
    if TAX_KEY in data:
        data[TAX_KEY] = _tax_value(data[TAX_KEY])
    for key, value in data.items():
        setting = session.get(Setting, key)
        if not setting:
            setting = Setting(key=key, value=json.dumps(value))
        else:
            setting.value = json.dumps(value)
        session.add(setting)
    session.commit()
    return {"success": True}

@router.get("/{key}")
async def get_setting(
    key: str,
    session: Session = Depends(get_session),
    current_user: Optional[User] = Depends(get_current_user_optional)
):
    if key == TAX_KEY:
        return get_catalog_tax(session)
    if key in SENSITIVE_SETTING_KEYS and not _is_admin(current_user):
        raise HTTPException(status_code=403, detail="权限不足")
    setting = session.get(Setting, key)
    if not setting:
        return {"key": key, "value": None}
    try:
        return {"key": key, "value": json.loads(setting.value)}
    except:
        return {"key": key, "value": setting.value}

@router.post("/{key}")
async def save_setting(
    key: str, 
    value: dict, 
    session: Session = Depends(get_session),
    admin: User = Depends(get_current_admin)
):
    if key == TAX_KEY:
        value = _tax_value(value)
    setting = session.get(Setting, key)
    if not setting:
        setting = Setting(key=key, value=json.dumps(value))
    else:
        setting.value = json.dumps(value)
    
    session.add(setting)
    session.commit()
    if key == TAX_KEY:
        return get_catalog_tax(session)
    return {"success": True}
