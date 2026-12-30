from fastapi import APIRouter, Depends, HTTPException, Request
from sqlmodel import Session, select, func
from typing import Any, Dict, List, Optional
from pydantic import BaseModel
from ..db import get_session
from ..models import DailyStat, User, Order, Hardware, UsedItem, Config, RecycleRequest, PriceHistory, VisitEvent
from .auth import get_current_admin, get_current_streamer_or_admin
from ..services.catalog_tax import display_price, get_catalog_tax
from ..services.price_safety import has_valid_previous_price, is_valid_price_history_change
from datetime import date, datetime, timedelta
from types import SimpleNamespace
from urllib.parse import urlparse
import hashlib
import time

router = APIRouter()

class VisitPayload(BaseModel):
    visitorId: str
    sessionId: str
    path: str
    referrer: Optional[str] = None
    device: Optional[str] = "desktop"
    userAgent: Optional[str] = None

def _now_cst() -> datetime:
    return datetime.utcnow() + timedelta(hours=8)

def _hash_ip(ip: Optional[str]) -> Optional[str]:
    if not ip:
        return None
    return hashlib.sha256(ip.encode("utf-8")).hexdigest()[:32]

def _get_client_ip(request: Request) -> Optional[str]:
    forwarded_for = request.headers.get("x-forwarded-for", "")
    if forwarded_for:
        return forwarded_for.split(",")[0].strip()
    real_ip = request.headers.get("x-real-ip")
    if real_ip:
        return real_ip.strip()
    return request.client.host if request.client else None

def _referrer_label(referrer: Optional[str]) -> str:
    if not referrer:
        return "直接访问"
    try:
        host = urlparse(referrer).netloc
        return host or "站内跳转"
    except Exception:
        return "其他来源"

def _is_valid_trend_change(change: PriceHistory) -> bool:
    return is_valid_price_history_change(change.oldPrice, change.newPrice)


def _trend_changes(rows, policy):
    """按同一展示规则处理调价前后两端，保留数据库中的原始行情。"""
    changes = []
    for row in rows:
        if not _is_valid_trend_change(row):
            continue
        if not policy["enabled"]:
            changes.append(row)
            continue
        old = display_price(row.oldPrice, policy)
        new = display_price(row.newPrice, policy)
        if old == new:  # 取整后价格不变，不计入涨跌次数。
            continue
        changes.append(SimpleNamespace(
            id=row.id, hardwareId=row.hardwareId, hardwareName=row.hardwareName,
            category=row.category, changedAt=row.changedAt, oldPrice=old, newPrice=new,
            changeAmount=new - old, changePercent=round((new - old) / old * 100, 2) if old else 0,
        ))
    return changes


def _trend_date_range(days: int, start_date: Optional[str], end_date: Optional[str], max_days: int = 90):
    if bool(start_date) != bool(end_date):
        raise HTTPException(status_code=400, detail="start_date and end_date must be provided together")
    if start_date and end_date:
        try:
            start, end = date.fromisoformat(start_date), date.fromisoformat(end_date)
        except ValueError:
            raise HTTPException(status_code=400, detail="Dates must use YYYY-MM-DD")
        if end < start:
            raise HTTPException(status_code=400, detail="end_date must be on or after start_date")
        days = min((end - start).days, max_days)
    else:
        days = max(1, min(days, max_days))
        end = _now_cst().date()
    start = end - timedelta(days=days)
    return start, end, days


def _range_end_prices(session: Session, cutoff_end: str, category: Optional[str] = None, hardware_id: Optional[str] = None):
    # Undo changes after a historical endpoint. Taking the last change before
    # it misses products whose first recorded change happened afterwards.
    query = select(PriceHistory).where(PriceHistory.changedAt > cutoff_end)
    if category and category != "all":
        query = query.where(PriceHistory.category == category)
    if hardware_id:
        query = query.where(PriceHistory.hardwareId == hardware_id)
    prices = {}
    for change in session.exec(query.order_by(PriceHistory.changedAt.desc(), PriceHistory.id.desc())).all():
        if _is_valid_trend_change(change):
            prices[change.hardwareId] = change.oldPrice
    return prices

@router.get("/")
@router.get("")
async def get_stats(
    session: Session = Depends(get_session),
    admin: User = Depends(get_current_admin)
):
    """获取系统统计数据（仅限管理员）"""
    try:
        today = (datetime.utcnow() + timedelta(hours=8)).strftime("%Y-%m-%d")
        
        # 计算总 AI 生成数
        total_ai = session.exec(select(func.sum(DailyStat.aiGenerations))).first() or 0
        
        # Calculate total revenue and orders
        total_revenue = session.exec(select(func.sum(Order.amount)).where(Order.status == "paid")).first() or 0
        total_orders = session.exec(select(func.count(Order.id)).where(Order.status == "paid")).first() or 0
        
        # 获取最近 30 天的统计数据
        daily_stats = session.exec(
            select(DailyStat)
            .order_by(DailyStat.date.desc())
            .limit(30)
        ).all()
        
        # --- 实时计算的统计 ---
        # 今日新增硬件
        today_new_hardware = session.exec(
            select(func.count(Hardware.id)).where(Hardware.createdAt.startswith(today))
        ).first() or 0
        
        # 活跃 VIP 用户数
        now_ts = int(time.time() * 1000)  # milliseconds
        vip_by_expire = session.exec(
            select(func.count(User.id)).where(User.vipExpireAt > now_ts)
        ).first() or 0
        vip_by_role = session.exec(
            select(func.count(User.id)).where(User.role.in_(["admin", "streamer", "sub_admin"]))
        ).first() or 0
        active_vip_count = max(vip_by_expire, vip_by_role)
        
        # 二手闲置统计
        total_used = session.exec(select(func.count(UsedItem.id))).first() or 0
        pending_used = session.exec(
            select(func.count(UsedItem.id)).where(UsedItem.status == "pending")
        ).first() or 0
        today_new_used = session.exec(
            select(func.count(UsedItem.id)).where(UsedItem.createdAt.startswith(today))
        ).first() or 0
        
        # 待审核回收申请
        pending_recycle = session.exec(
            select(func.count(RecycleRequest.id)).where(RecycleRequest.status == "pending")
        ).first() or 0
        
        # 今日新增配置
        today_new_configs = session.exec(
            select(func.count(Config.id)).where(Config.createdAt.startswith(today))
        ).first() or 0
        
        # 今日新增用户
        today_new_users = session.exec(
            select(func.count(User.id)).where(User.createdAt.startswith(today))
        ).first() or 0
        
        # 硬件总数
        total_hardware = session.exec(select(func.count(Hardware.id))).first() or 0
        active_hardware = session.exec(
            select(func.count(Hardware.id)).where(Hardware.status == "active")
        ).first() or 0
        
        return {
            "totalAiGenerations": total_ai,
            "totalRevenue": total_revenue / 100.0,
            "totalOrders": total_orders,
            "dailyStats": sorted(daily_stats, key=lambda x: x.date),
            # 新增实时统计
            "todayNewHardware": today_new_hardware,
            "todayNewConfigs": today_new_configs,
            "todayNewUsers": today_new_users,
            "todayNewUsed": today_new_used,
            "activeVipCount": active_vip_count,
            "totalHardware": total_hardware,
            "activeHardware": active_hardware,
            "totalUsed": total_used,
            "pendingUsed": pending_used,
            "pendingRecycle": pending_recycle,
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@router.post("/log")
async def log_event(
    event_data: dict,
    session: Session = Depends(get_session)
):
    """记录自定义事件（内部/公开）"""
    event_type = event_data.get("type")
    today = (datetime.utcnow() + timedelta(hours=8)).strftime("%Y-%m-%d")
    
    try:
        # 获取或创建当天的统计记录
        stat = session.get(DailyStat, today)
        if not stat:
            stat = DailyStat(date=today)
            session.add(stat)
            
        if event_type == "ai_generation":
            stat.aiGenerations += 1
        elif event_type == "new_config":
            stat.newConfigs += 1
        elif event_type == "new_user":
            stat.newUsers += 1
        else:
            raise HTTPException(status_code=400, detail="无效的事件类型")
            
        session.commit()
        return {"success": True}
    except Exception as e:
        session.rollback()
        raise HTTPException(status_code=500, detail=str(e))

@router.post("/visit")
async def log_visit(
    payload: VisitPayload,
    request: Request,
    session: Session = Depends(get_session)
):
    """记录前台访问事件。后台页面不计入访问统计。"""
    path = (payload.path or "").strip()[:300]
    if not path:
        raise HTTPException(status_code=400, detail="path is required")
    if not path.startswith("/"):
        path = f"/{path}"
    if path.lower().startswith("/admin"):
        return {"success": True, "tracked": False}

    visitor_id = (payload.visitorId or "").strip()[:80]
    session_id = (payload.sessionId or "").strip()[:80]
    if not visitor_id or not session_id:
        raise HTTPException(status_code=400, detail="visitorId and sessionId are required")

    device = (payload.device or "desktop").strip().lower()
    if device not in ("desktop", "mobile", "tablet"):
        device = "desktop"

    event = VisitEvent(
        visitorId=visitor_id,
        sessionId=session_id,
        path=path,
        referrer=(payload.referrer or "")[:500] or None,
        device=device,
        ipHash=_hash_ip(_get_client_ip(request)),
        userAgent=(payload.userAgent or request.headers.get("user-agent") or "")[:300] or None,
        visitedAt=_now_cst().isoformat(),
    )
    try:
        session.add(event)
        session.commit()
        return {"success": True, "tracked": True}
    except Exception as e:
        session.rollback()
        raise HTTPException(status_code=500, detail=str(e))

@router.get("/visits/summary")
async def get_visit_summary(
    days: int = 7,
    session: Session = Depends(get_session),
    admin: User = Depends(get_current_admin)
):
    """获取访问统计汇总（仅限管理员）"""
    days = max(1, min(days, 90))
    today_dt = _now_cst().date()
    start_dt = today_dt - timedelta(days=days - 1)
    cutoff = f"{start_dt.isoformat()}T00:00:00"

    events = session.exec(
        select(VisitEvent)
        .where(VisitEvent.visitedAt >= cutoff)
        .order_by(VisitEvent.visitedAt.asc())
    ).all()

    daily: Dict[str, Dict[str, Any]] = {}
    for i in range(days):
        day = (start_dt + timedelta(days=i)).isoformat()
        daily[day] = {
            "date": day,
            "pv": 0,
            "visitors": set(),
            "sessions": set(),
        }

    total_visitors = set()
    total_sessions = set()
    page_counts: Dict[str, int] = {}
    referrer_counts: Dict[str, int] = {}
    device_counts: Dict[str, int] = {"desktop": 0, "mobile": 0, "tablet": 0}

    for event in events:
        day = event.visitedAt[:10]
        if day not in daily:
            continue

        visitor_key = event.visitorId or event.ipHash or "unknown"
        session_key = event.sessionId or visitor_key

        daily[day]["pv"] += 1
        daily[day]["visitors"].add(visitor_key)
        daily[day]["sessions"].add(session_key)
        total_visitors.add(visitor_key)
        total_sessions.add(session_key)

        page_counts[event.path] = page_counts.get(event.path, 0) + 1
        source = _referrer_label(event.referrer)
        referrer_counts[source] = referrer_counts.get(source, 0) + 1

        device = event.device if event.device in device_counts else "desktop"
        device_counts[device] += 1

    daily_trends = []
    for value in daily.values():
        daily_trends.append({
            "date": value["date"],
            "pv": value["pv"],
            "uv": len(value["visitors"]),
            "sessions": len(value["sessions"]),
        })

    today_key = today_dt.isoformat()
    today_stat = daily.get(today_key, {"pv": 0, "visitors": set(), "sessions": set()})

    return {
        "days": days,
        "today": {
            "pv": today_stat["pv"],
            "uv": len(today_stat["visitors"]),
            "sessions": len(today_stat["sessions"]),
        },
        "total": {
            "pv": len(events),
            "uv": len(total_visitors),
            "sessions": len(total_sessions),
        },
        "dailyTrends": daily_trends,
        "topPages": [
            {"path": path, "pv": count}
            for path, count in sorted(page_counts.items(), key=lambda item: item[1], reverse=True)[:8]
        ],
        "referrers": [
            {"source": source, "pv": count}
            for source, count in sorted(referrer_counts.items(), key=lambda item: item[1], reverse=True)[:8]
        ],
        "devices": [
            {"device": device, "pv": count}
            for device, count in device_counts.items()
            if count > 0
        ],
    }

@router.get("/price-trends")
async def get_price_trends(
    days: int = 30,
    category: Optional[str] = None,
    subcategory: Optional[str] = None,
    start_date: Optional[str] = None,
    end_date: Optional[str] = None,
    session: Session = Depends(get_session)
):
    """获取价格变化趋势数据（支持自定义日期范围）"""
    from datetime import timedelta
    
    days = min(days, 90)  # 上限放宽到 90 天
    
    if start_date and end_date:
        cutoff = f"{start_date}T00:00:00"
        cutoff_end = f"{end_date}T23:59:59"
    else:
        cutoff = (datetime.utcnow() + timedelta(hours=8) - timedelta(days=days)).isoformat()
        cutoff_end = None
    
    # Get recent price changes
    query = select(PriceHistory).where(PriceHistory.changedAt >= cutoff)
    if cutoff_end:
        query = query.where(PriceHistory.changedAt <= cutoff_end)
    if category and category != "all":
        query = query.where(PriceHistory.category == category)
    query = query.order_by(PriceHistory.changedAt.desc())
    
    changes = _trend_changes(session.exec(query.limit(3000)).all(), get_catalog_tax(session))
    
    # Optional subcategory filtering (DDR4/5 or specific spec)
    if subcategory and category in ['ram', 'disk']:
        filtered_changes = []
        for c in changes:
            label = _parse_ram_specs(c.hardwareName) if category == 'ram' else _parse_disk_specs(c.hardwareName)
            if subcategory in label:
                filtered_changes.append(c)
        changes = filtered_changes

    # Today's summary
    # Use CST to match stored timestamps
    now_cst = datetime.utcnow() + timedelta(hours=8)
    if now_cst.hour < 13:
        today = (now_cst - timedelta(days=1)).strftime("%Y-%m-%d")
    else:
        today = now_cst.strftime("%Y-%m-%d")
    today_changes = [c for c in changes if c.changedAt.startswith(today)]
    today_up = [c for c in today_changes if c.changeAmount > 0]
    today_down = [c for c in today_changes if c.changeAmount < 0]
    
    # Monthly (window) summary
    month_up = [c for c in changes if c.changeAmount > 0]
    month_down = [c for c in changes if c.changeAmount < 0]
    
    # Group by date for chart data
    date_map = {}
    for c in changes:
        date_key = c.changedAt[:10]  # YYYY-MM-DD
        if date_key not in date_map:
            date_map[date_key] = {"date": date_key, "upCount": 0, "downCount": 0, "totalChanges": 0, "avgChange": 0, "changes": []}
        entry = date_map[date_key]
        entry["totalChanges"] += 1
        if c.changeAmount > 0:
            entry["upCount"] += 1
        else:
            entry["downCount"] += 1
        entry["changes"].append(c.changeAmount)
    
    # Calculate averages
    chart_data = []
    for date_key in sorted(date_map.keys()):
        entry = date_map[date_key]
        entry["avgChange"] = round(sum(entry["changes"]) / len(entry["changes"]), 2) if entry["changes"] else 0
        del entry["changes"]
        chart_data.append(entry)
    
    # Recent changes list (latest 50)
    recent = []
    for c in changes[:50]:
        recent.append({
            "id": c.id,
            "hardwareId": c.hardwareId,
            "hardwareName": c.hardwareName,
            "category": c.category,
            "oldPrice": c.oldPrice,
            "newPrice": c.newPrice,
            "changeAmount": c.changeAmount,
            "changePercent": c.changePercent,
            "changedAt": c.changedAt
        })
    
    # Get available categories
    categories = session.exec(select(Hardware.category).distinct()).all()
    
    return {
        "todaySummary": {
            # Monthly (window) stats
            "monthUpCount": len(month_up),
            "monthDownCount": len(month_down),
            "monthTotalChanges": len(changes),
            # Today stats
            "todayUpCount": len(today_up),
            "todayDownCount": len(today_down),
            "todayTotalChanges": len(today_changes),
            # Legacy fields for backward compatibility
            "upCount": len(today_up),
            "downCount": len(today_down),
            "totalChanges": len(today_changes),
            "avgUpAmount": round(sum(c.changeAmount for c in today_up) / len(today_up), 2) if today_up else 0,
            "avgDownAmount": round(sum(c.changeAmount for c in today_down) / len(today_down), 2) if today_down else 0,
        },
        "chartData": chart_data,
        "recentChanges": recent,
        "categories": sorted([c for c in categories if c]),
    }

import re

def _parse_ram_specs(name: str) -> str:
    name_upper = name.upper()
    capacity = 0
    m_mul = re.search(r'(\d+)[G]?\*(\d+)', name_upper)
    if m_mul:
        capacity = int(m_mul.group(1)) * int(m_mul.group(2))
    else:
        m_single = re.search(r'(\d+)G', name_upper)
        if m_single:
            capacity = int(m_single.group(1))
            
    freq = ""
    m_freq = re.search(r'(3200|3600|4800|5200|5600|6000|6400|6800|7200|7600|8000)', name_upper)
    if m_freq:
        freq = m_freq.group(1)
        
    ddr = ""
    if "DDR4" in name_upper:
        ddr = "DDR4"
    elif "DDR5" in name_upper:
        ddr = "DDR5"
    elif freq:
        ddr = "DDR4" if int(freq) <= 4000 else "DDR5"
        
    tags = []
    if ddr: tags.append(ddr)
    if freq: tags.append(f"{freq}MHz")
    if capacity: tags.append(f"{capacity}GB")
    return " ".join(tags) if tags else "其他未分类规格"


def _parse_disk_specs(name: str) -> str:
    name_upper = name.upper()
    m = re.search(r'(\d+)\s*(TB|T|GB|G)', name_upper)
    if m:
        num = m.group(1)
        unit = m.group(2)
        if unit == 'T': unit = 'TB'
        if unit == 'G': unit = 'GB'
        return f"{num}{unit}"
    return "其他未分类规格"


@router.get("/public-category-trends/{category}")
async def get_public_category_trends(
    category: str,
    days: int = 7,
    session: Session = Depends(get_session)
):
    """前台获取特定品类（内存/硬盘）的细分规格价格变动组"""
    from datetime import timedelta
    
    if category not in ['ram', 'disk']:
        raise HTTPException(status_code=400, detail="Only ram and disk are supported for trend categorization")
        
    cutoff = (datetime.utcnow() + timedelta(hours=8) - timedelta(days=days)).isoformat()
    
    query = select(PriceHistory).where(
        PriceHistory.category == category, 
        PriceHistory.changedAt >= cutoff
    ).order_by(PriceHistory.changedAt.desc())
    
    changes = _trend_changes(session.exec(query.limit(1000)).all(), get_catalog_tax(session))
    
    valid_changes = [
        c for c in changes
        if c.changeAmount != 0
    ]
            
    groups = {}
    for c in valid_changes:
        label = _parse_ram_specs(c.hardwareName) if category == 'ram' else _parse_disk_specs(c.hardwareName)
        
        if label not in groups:
            groups[label] = {
                "label": label,
                "count": 0,
                "upCount": 0,
                "downCount": 0,
                "totalChangeAmount": 0,
                "items": []
            }
            
        grp = groups[label]
        grp["count"] += 1
        grp["totalChangeAmount"] += float(c.changeAmount) if c.changeAmount else 0.0
        
        if c.changeAmount and c.changeAmount > 0:
            grp["upCount"] += 1
        elif c.changeAmount and c.changeAmount < 0:
            grp["downCount"] += 1
            
        if len(grp["items"]) < 5:
            pct = round(c.changeAmount / c.oldPrice * 100, 2) if c.oldPrice else 0
            grp["items"].append({
                "name": c.hardwareName,
                "old": c.oldPrice,
                "new": c.newPrice,
                "change": c.changeAmount,
                "changePercent": pct
            })
            
    result = []
    for label, grp in groups.items():
        grp["avgChange"] = round(grp["totalChangeAmount"] / grp["count"], 2) if grp["count"] > 0 else 0
        del grp["totalChangeAmount"]
        result.append(grp)
        
    result.sort(key=lambda x: x["count"], reverse=True)
    
    return {
        "category": category,
        "totalChanges": len(valid_changes),
        "days": days,
        "groups": result
    }

@router.get("/public-price-trends")
async def get_public_price_trends(
    days: int = 30, # 默认给前台看30天的
    session: Session = Depends(get_session)
):
    """前台获取公开价格变化趋势（所有人可用）"""
    from datetime import timedelta
    
    cutoff = (datetime.utcnow() + timedelta(hours=8) - timedelta(days=days)).isoformat()
    
    # Get recent price changes
    query = select(PriceHistory).where(PriceHistory.changedAt >= cutoff).order_by(PriceHistory.changedAt.desc())
    changes = _trend_changes(session.exec(query.limit(200)).all(), get_catalog_tax(session))
    
    # Today's summary
    now_cst = datetime.utcnow() + timedelta(hours=8)
    if now_cst.hour < 13:
        today = (now_cst - timedelta(days=1)).strftime("%Y-%m-%d")
    else:
        today = now_cst.strftime("%Y-%m-%d")
    today_changes = [c for c in changes if c.changedAt.startswith(today)]
    today_up = [c for c in today_changes if c.changeAmount > 0]
    today_down = [c for c in today_changes if c.changeAmount < 0]
    
    # Group by date for chart data
    date_map = {}
    for c in changes:
        date_key = c.changedAt[:10]  # YYYY-MM-DD
        if date_key not in date_map:
            date_map[date_key] = {"date": date_key, "upCount": 0, "downCount": 0, "totalChanges": 0, "avgChange": 0, "changes": []}
        entry = date_map[date_key]
        entry["totalChanges"] += 1
        if c.changeAmount > 0:
            entry["upCount"] += 1
        else:
            entry["downCount"] += 1
        entry["changes"].append(c.changeAmount)
    
    # Calculate averages
    chart_data = []
    for date_key in sorted(date_map.keys()):
        entry = date_map[date_key]
        entry["avgChange"] = round(sum(entry["changes"]) / len(entry["changes"]), 2) if entry["changes"] else 0
        del entry["changes"]
        chart_data.append(entry)
    
    # Recent changes list (latest 50 for public)
    recent = []
    for c in changes[:50]:
        recent.append({
            "id": c.id,
            "hardwareName": c.hardwareName,
            "category": c.category,
            "oldPrice": c.oldPrice,
            "newPrice": c.newPrice,
            "changeAmount": c.changeAmount,
            "changePercent": c.changePercent,
            "changedAt": c.changedAt
        })
    
    return {
        "todaySummary": {
            "upCount": len(today_up),
            "downCount": len(today_down),
            "totalChanges": len(today_changes),
        },
        "chartData": chart_data,
        "recentChanges": recent,
    }

@router.get("/product-price-history")
async def get_product_price_history(
    hardware_id: Optional[str] = None,
    category: Optional[str] = None,
    subcategory: Optional[str] = None,
    days: int = 30,
    start_date: Optional[str] = None,
    end_date: Optional[str] = None,
    session: Session = Depends(get_session)
):
    """获取产品级别价格历史趋势（真实品类/细分均价 + 单品走势，支持自定义日期范围）"""
    from datetime import timedelta
    from collections import defaultdict

    range_start, range_end, days = _trend_date_range(days, start_date, end_date, max_days=365 if hardware_id else 90)
    cutoff = f"{range_start.isoformat()}T00:00:00"
    cutoff_end = f"{range_end.isoformat()}T23:59:59.999999"

    # Build the query for price history records
    query = select(PriceHistory).where(PriceHistory.changedAt >= cutoff)
    if cutoff_end:
        query = query.where(PriceHistory.changedAt <= cutoff_end)
    if category and category != "all":
        query = query.where(PriceHistory.category == category)
    if hardware_id:
        query = query.where(PriceHistory.hardwareId == hardware_id)
    query = query.order_by(PriceHistory.changedAt.asc())

    custom_range = bool(start_date and end_date)
    # Do not truncate a category's history at an arbitrary row count.  The old
    # 5,000-row cap could silently drop early records for busy categories and
    # make the 30/90-day baseline depend on database ordering.
    policy = get_catalog_tax(session)
    changes = _trend_changes(session.exec(query).all(), policy)

    range_end_prices = _range_end_prices(session, cutoff_end, category, hardware_id) if custom_range else {}

    # --- Build per-product DAILY price timeline ---
    # Reconstruct full daily price for each product using backward reconstruction
    # This ensures each product shows a price on every day, not just change-event days
    product_names = {}  # hardwareId -> name
    product_changes = defaultdict(list)  # hardwareId -> [change records, newest first]

    for c in changes:
        product_names[c.hardwareId] = c.hardwareName
        product_changes[c.hardwareId].append(c)

    # Generate date range
    all_dates = [(range_start + timedelta(days=i)).strftime("%Y-%m-%d") for i in range(days + 1)]

    # Include every active product in the selected category. A product with no
    # price change in the window still has a truthful flat line; omitting it
    # made the list and the category average use different cohorts.
    all_products_query = select(
        Hardware.id, Hardware.brand, Hardware.model, Hardware.price,
        Hardware.category, Hardware.createdAt, Hardware.specs
    ).where(Hardware.status == "active", Hardware.price > 0)
    if category and category != "all":
        all_products_query = all_products_query.where(Hardware.category == category)
    if hardware_id:
        all_products_query = all_products_query.where(Hardware.id == hardware_id)
    all_product_rows = session.exec(all_products_query).all()
    end_key = range_end.isoformat()
    all_product_rows = [row for row in all_product_rows if not row[5] or row[5][:10] <= end_key]
    if subcategory and category in ["ram", "disk"]:
        all_product_rows = [
            row for row in all_product_rows
            if subcategory in ((_parse_ram_specs(f"{row[1]} {row[2]}") if category == "ram" else _parse_disk_specs(f"{row[1]} {row[2]}")))
        ]
    product_meta = {row[0]: row for row in all_product_rows}
    for row in all_product_rows:
        product_names.setdefault(row[0], f"{row[1]} {row[2]}".strip())
    product_current_prices = {
        row[0]: display_price(range_end_prices.get(row[0], row[3]), policy)
        for row in all_product_rows
    }

    product_trends = []
    for hw_id, meta in product_meta.items():
        hw_changes = product_changes.get(hw_id, [])
        # Sort changes newest-first for backward reconstruction
        sorted_changes = sorted(hw_changes, key=lambda x: x.changedAt, reverse=True)
        changes_by_date_product = defaultdict(list)
        for c in sorted_changes:
            changes_by_date_product[c.changedAt[:10]].append(c)

        # Start from current price and walk backward
        current_price = product_current_prices[hw_id]
        daily_points = []
        created_key = (meta[5] or "2000-01-01")[:10]

        for d in reversed(all_dates):
            if d >= created_key:
                daily_points.append({
                    "date": d,
                    "price": current_price,
                    "oldPrice": current_price,
                })
            # Reverse any changes on this day to get previous day's price
            for c in changes_by_date_product.get(d, []):
                current_price = c.oldPrice

        daily_points.reverse()
        product_trends.append({
            "hardwareId": hw_id,
            "name": product_names[hw_id],
            "brand": meta[1],
            "model": meta[2],
            "category": meta[4],
            "createdAt": meta[5],
            "points": daily_points
        })

    # --- Category average price trend ---
    category_avg_trend = [] # Legacy field to avoid breaking frontend blindly, leaving empty

    # 2. Total category average (new "全量均价" or "细分规格均价")
    category_total_avg_trend = []
    if category and category != "all":
        # Get current prices and creation dates for all active products in category
        # Exclude products with price=0 (unpriced/discontinued items would corrupt the average)
        hw_data = session.exec(
            select(Hardware.id, Hardware.brand, Hardware.model, Hardware.price, Hardware.createdAt)
            .where(Hardware.category == category, Hardware.status == "active", Hardware.price > 0)
        ).all()
        
        # Filter by subcategory if requested
        if subcategory and category in ['ram', 'disk']:
            filtered_hw_data = []
            for h in hw_data:
                hw_name = f"{h[1]} {h[2]}" # h.brand + h.model
                if not hw_name.strip(): continue
                label = _parse_ram_specs(hw_name) if category == 'ram' else _parse_disk_specs(hw_name)
                # substring match to allow matching "DDR4" to "DDR4 3600MHz..."
                if subcategory in label:
                    filtered_hw_data.append(h)
            hw_data = filtered_hw_data
        
        if hw_data:
            # Build set of valid hardware IDs for quick lookup
            valid_hw_ids = {h[0] for h in hw_data}
            
            # Reconstruct history working backwards from the selected end date
            # Use CST to match stored timestamps
            dates = [(range_start + timedelta(days=i)).strftime("%Y-%m-%d") for i in range(days + 1)]
            
            # Map changes by date - only for products in our filtered set
            changes_by_date = defaultdict(list)
            for c in sorted(changes, key=lambda x: x.changedAt, reverse=True):
                # Only include changes for products that belong to our filtered hw_data set
                if c.hardwareId not in valid_hw_ids:
                    continue
                changes_by_date[c.changedAt[:10]].append(c)
            
            temp_prices = {h[0]: display_price(range_end_prices.get(h[0], h[3]), policy) for h in hw_data}
            hw_created = {h[0]: h[4][:10] if h[4] else "2000-01-01" for h in hw_data} # h.createdAt is index 4
            
            for d in reversed(dates):
                # Only include products that were already created by this date AND have non-zero price
                valid_prices = [p for hid, p in temp_prices.items() if hw_created.get(hid, "9999") <= d and p and p > 0]
                if valid_prices:
                    avg = sum(valid_prices) / len(valid_prices)
                    category_total_avg_trend.append({
                        "date": d,
                        "avgPrice": round(avg, 2)
                    })
                
                # Reverse changes that happened on this day to get previous day's price
                for c in changes_by_date.get(d, []):
                    if c.hardwareId in temp_prices:
                        temp_prices[c.hardwareId] = c.oldPrice
            
            category_total_avg_trend.reverse()

    # --- Product list for this category ---
    # Exclude price=0 products (unpriced/discontinued) to avoid corrupting frontend averages
    products_query = select(
        Hardware.id, Hardware.brand, Hardware.model, Hardware.price,
        Hardware.category, Hardware.specs, Hardware.createdAt
    )
    if category and category != "all":
        products_query = products_query.where(Hardware.category == category)
    products_query = products_query.where(Hardware.status == "active", Hardware.price > 0).order_by(Hardware.brand, Hardware.model)
    product_rows = session.exec(products_query).all()
    product_rows = [row for row in product_rows if not row[6] or row[6][:10] <= end_key]

    # Apply subcategory filter to the products dropdown list so it matches the chart content
    products_list = []
    for row in product_rows:
        hw_name = f"{row[1]} {row[2]}"
        
        # Subcategory match check
        if subcategory and category in ['ram', 'disk']:
            lbl = _parse_ram_specs(hw_name) if category == 'ram' else _parse_disk_specs(hw_name)
            if subcategory not in lbl: 
                continue

        products_list.append({
            "id": row[0],
            "name": hw_name,
            "brand": row[1],
            "model": row[2],
            "price": display_price(row[3], policy),
            "category": row[4],
            "specs": row[5] or {},
            "createdAt": row[6],
        })

    # Available categories
    categories = session.exec(select(Hardware.category).distinct()).all()

    # --- 30-Day Historical Highs & Lows ---
    historical_lows = []
    historical_highs = []
    
    # We analyze the generated daily price array to find extremes
    for trend in product_trends:
        points = trend["points"]
        if len(points) < 2:
            continue
            
        prices = [p["price"] for p in points]
        today_price = prices[-1]
        
        # Need product category for UI labels
        product_detail = next((p for p in products_list if p["id"] == trend["hardwareId"]), None)
        if not product_detail:
            continue
            
        # Find the last time the price was different from today's price
        previous_price = None
        for p in reversed(prices[:-1]):
            if p != today_price:
                previous_price = p
                break
                
        # If there hasn't been any price change in the window, skip it
        if previous_price is None:
            continue
            
        change_amount = today_price - previous_price
        
        # If the price is the absolute lowest in the window
        if today_price <= min(prices) and today_price < max(prices):
            historical_lows.append({
                "hardwareId": trend["hardwareId"],
                "name": trend["name"],
                "category": product_detail["category"],
                "currentPrice": today_price,
                "changeAmount": change_amount,
                "changePercent": round(change_amount / previous_price * 100, 2) if previous_price else 0,
            })
            
        # If the price is the absolute highest in the window
        elif today_price >= max(prices) and today_price > min(prices):
            historical_highs.append({
                "hardwareId": trend["hardwareId"],
                "name": trend["name"],
                "category": product_detail["category"],
                "currentPrice": today_price,
                "changeAmount": change_amount,
                "changePercent": round(change_amount / previous_price * 100, 2) if previous_price else 0,
            })
            
    # Sort them by most impactful change
    historical_lows.sort(key=lambda x: x["changeAmount"]) # Most negative first
    historical_highs.sort(key=lambda x: x["changeAmount"], reverse=True) # Most positive first

    historical_extremes = {}
    if hardware_id:
        all_changes = session.exec(
            select(PriceHistory).where(PriceHistory.hardwareId == hardware_id)
            .order_by(PriceHistory.changedAt.asc(), PriceHistory.id.asc())
        ).all()
        valid_changes = [change for change in all_changes if _is_valid_trend_change(change)]
        prices = [price for change in valid_changes for price in (change.oldPrice, change.newPrice)]
        current_quote = session.exec(
            select(Hardware.price, Hardware.previousPrice)
            .where(Hardware.id == hardware_id, Hardware.status == "active")
        ).first()
        if current_quote and has_valid_previous_price(*current_quote):
            current_price = current_quote[0]
            if valid_changes and is_valid_price_history_change(valid_changes[-1].newPrice, current_price):
                prices.append(current_price)
            elif not all_changes and is_valid_price_history_change(current_price, current_price):
                # An unchanged product can have one known price and no history rows.
                prices.append(current_price)
        historical_extremes = {
            "historicalExtremes": {
                "minPrice": display_price(min(prices), policy) if prices else None,
                "maxPrice": display_price(max(prices), policy) if prices else None,
            }
        }

    return {
        "productTrends": product_trends,
        "categoryAvgTrend": category_avg_trend,
        "categoryTotalAvgTrend": category_total_avg_trend,
        "products": products_list,
        "categories": sorted([c for c in categories if c]),
        "historicalLows": historical_lows,
        "historicalHighs": historical_highs,
        # Explicit range metadata lets clients label the graph from the data
        # instead of assuming that a request for 90 days always returned 90
        # points (new products can legitimately shorten a cohort's series).
        "startDate": range_start.strftime("%Y-%m-%d"),
        "endDate": range_end.strftime("%Y-%m-%d"),
        "asOfDate": range_end.strftime("%Y-%m-%d"),
        "actualDays": days,
        **historical_extremes,
    }


@router.get("/market-overview")
async def get_market_overview(
    days: int = 30,
    start_date: Optional[str] = None,
    end_date: Optional[str] = None,
    session: Session = Depends(get_session)
):
    """全局市场概览：跨品类行情汇总（用于「全部品类」视图）"""
    from datetime import timedelta
    from collections import defaultdict

    range_start, range_end, days = _trend_date_range(days, start_date, end_date)
    cutoff = f"{range_start.isoformat()}T00:00:00"
    cutoff_end = f"{range_end.isoformat()}T23:59:59.999999"
    today = range_end.isoformat()

    # 1. Get ALL price changes in the window
    changes_query = select(PriceHistory).where(PriceHistory.changedAt >= cutoff)
    if cutoff_end:
        changes_query = changes_query.where(PriceHistory.changedAt <= cutoff_end)
    # An arbitrary cap makes a busy category's baseline depend on row order.
    # The endpoint is public but the selected window is bounded to 90 days, so
    # reading the complete window keeps all products in the aggregate.
    changes = session.exec(changes_query.order_by(PriceHistory.changedAt.desc())).all()
    policy = get_catalog_tax(session)
    changes = _trend_changes(changes, policy)

    range_end_prices = _range_end_prices(session, cutoff_end) if start_date and end_date else {}

    # 2. Today's summary
    today_changes = [c for c in changes if c.changedAt.startswith(today)]
    today_up = [c for c in today_changes if c.changeAmount > 0]
    today_down = [c for c in today_changes if c.changeAmount < 0]

    today_summary = {
        "totalChanges": len(today_changes),
        "upCount": len(today_up),
        "downCount": len(today_down),
        "avgUpAmount": round(sum(c.changeAmount for c in today_up) / len(today_up), 2) if today_up else 0,
        "avgDownAmount": round(sum(c.changeAmount for c in today_down) / len(today_down), 2) if today_down else 0,
    }

    # 3. Per-category aggregation
    CORE_CATEGORIES = ['cpu', 'gpu', 'ram', 'disk', 'mainboard']
    
    # Get current avg price per category
    cat_stats = []
    for cat in CORE_CATEGORIES:
        # Current avg price
        hw_rows = session.exec(
            select(Hardware.id, Hardware.price, Hardware.createdAt)
            .where(Hardware.category == cat, Hardware.status == "active", Hardware.price > 0)
        ).all()

        # A product must exist on the selected end date before it contributes
        # to that historical cohort. This prevents newly added products from
        # changing the 7/30/90-day baseline retroactively.
        as_of_key = range_end.strftime("%Y-%m-%d")
        hw_rows = [row for row in hw_rows if not row[2] or row[2][:10] <= as_of_key]
        
        if not hw_rows:
            continue
            
        hw_ids = {r[0] for r in hw_rows}
        hw_current = {r[0]: display_price(range_end_prices.get(r[0], r[1]), policy) for r in hw_rows}
        hw_created = {r[0]: (r[2] or "2000-01-01")[:10] for r in hw_rows}
        current_avg = round(sum(hw_current.values()) / len(hw_current), 2)
        
        # Get category changes
        cat_changes = [c for c in changes if c.category == cat]
        cat_today = [c for c in cat_changes if c.changedAt.startswith(today)]
        
        # Reconstruct 7d-ago and 30d-ago avg prices via backward walk
        temp_prices = dict(hw_current)
        cat_changes_sorted = sorted([c for c in cat_changes if c.hardwareId in hw_ids], 
                                     key=lambda x: x.changedAt, reverse=True)
        
        changes_by_date = defaultdict(list)
        for c in cat_changes_sorted:
            changes_by_date[c.changedAt[:10]].append(c)
        
        dates = sorted([(range_end - timedelta(days=i)).strftime("%Y-%m-%d") for i in range(days + 1)])
        
        price_snapshots = {}
        temp = dict(hw_current)
        for d in reversed(dates):
            valid = [
                p for hid, p in temp.items()
                if hw_created.get(hid, "9999") <= d and p and p > 0
            ]
            if valid:
                price_snapshots[d] = round(sum(valid) / len(valid), 2)
            for c in changes_by_date.get(d, []):
                if c.hardwareId in temp:
                    temp[c.hardwareId] = c.oldPrice
        
        # Calculate period changes
        # Percentage changes compare against the same as-of date used by the
        # range. `today` is retained for the daily up/down event summary, which
        # intentionally uses yesterday before the 13:00 reporting cutoff.
        as_of_avg = price_snapshots.get(as_of_key, current_avg)
        d7_ago = (range_end - timedelta(days=7)).strftime("%Y-%m-%d")
        d30_ago = (range_end - timedelta(days=30)).strftime("%Y-%m-%d")
        d90_ago = (range_end - timedelta(days=90)).strftime("%Y-%m-%d")
        avg_7d_ago = price_snapshots.get(d7_ago)
        avg_30d_ago = price_snapshots.get(d30_ago)
        avg_90d_ago = price_snapshots.get(d90_ago)
        
        change_7d_pct = round(((as_of_avg - avg_7d_ago) / avg_7d_ago) * 100, 2) if avg_7d_ago and avg_7d_ago > 0 else None
        change_30d_pct = round(((as_of_avg - avg_30d_ago) / avg_30d_ago) * 100, 2) if avg_30d_ago and avg_30d_ago > 0 else None
        change_90d_pct = round(((as_of_avg - avg_90d_ago) / avg_90d_ago) * 100, 2) if avg_90d_ago and avg_90d_ago > 0 else None
        
        trend_points = [
            {"date": date_key, "avgPrice": price_snapshots[date_key]}
            for date_key in sorted(price_snapshots)
        ]
        cat_stats.append({
            "category": cat,
            "productCount": len(hw_rows),
            "currentAvg": current_avg,
            "todayUp": len([c for c in cat_today if c.changeAmount > 0]),
            "todayDown": len([c for c in cat_today if c.changeAmount < 0]),
            "change7dPct": change_7d_pct,
            "change30dPct": change_30d_pct,
            "change90dPct": change_90d_pct,
            "trend": trend_points,
            # Aliases keep older mini-program builds and the current home
            # sparkline reader on the same real daily series.
            "trendPoints": trend_points,
        })

    # 4. Recent events timeline (latest 20 changes across all categories)
    recent_events = []
    for c in changes[:20]:
        recent_events.append({
            "id": c.id,
            "name": c.hardwareName,
            "category": c.category,
            "changeAmount": c.changeAmount,
            "changePercent": c.changePercent,
            "oldPrice": c.oldPrice,
            "newPrice": c.newPrice,
            "changedAt": c.changedAt,
        })

    # 5. Market temperature: ratio of ups vs downs in recent window
    total_up = len([c for c in changes if c.changeAmount > 0])
    total_down = len([c for c in changes if c.changeAmount < 0])
    total_all = total_up + total_down
    temperature = round((total_up / total_all) * 100, 1) if total_all > 0 else 50.0

    return {
        "todaySummary": today_summary,
        "categoryStats": cat_stats,
        "recentEvents": recent_events,
        "temperature": temperature,  # 0-100, >50 = bullish, <50 = bearish
        "totalUp": total_up,
        "totalDown": total_down,
        "totalUpDown": {"up": total_up, "down": total_down},
        "startDate": range_start.strftime("%Y-%m-%d"),
        "endDate": range_end.strftime("%Y-%m-%d"),
        "asOfDate": range_end.strftime("%Y-%m-%d"),
        "actualDays": days,
    }
