from fastapi import APIRouter, Depends, HTTPException
from sqlmodel import Session, select
from typing import List, Optional
from ..db import get_session
from ..models import Config, User
from .auth import get_current_user, get_current_user_optional, get_current_user_optional_strict, get_current_admin
import uuid
import re
import json
from datetime import datetime

router = APIRouter()

def _parse_config(config: Config, current_user: Optional[User] = None, session: Session = None):
    c_dict = config.model_dump()
    # Parse JSON strings if they are not already dicts/lists
    for key in ["items", "tags", "evaluation", "showcaseImages", "buildMeta"]:
        if isinstance(c_dict.get(key), str):
            try: c_dict[key] = json.loads(c_dict[key])
            except: c_dict[key] = [] if key in ["tags", "showcaseImages"] else {}

    # Filter showcase if not approved and not owner/admin
    is_owner = current_user and current_user.id == config.userId
    is_admin = current_user and current_user.role == "admin"
    if c_dict.get("showcaseStatus") not in ["approved", "none"] and not is_owner and not is_admin:
        c_dict["showcaseImages"] = []
        c_dict["showcaseMessage"] = None

    # Attach author role for frontend type mapping
    c_dict["authorRole"] = config.authorRole if hasattr(config, "authorRole") and config.authorRole else "user"
    if session and config.userId and c_dict.get("authorRole") == "user":
        author = session.get(User, config.userId)
        if author:
            c_dict["authorRole"] = author.role
        
    return c_dict

def _json_value(value, fallback):
    if isinstance(value, str):
        try:
            return json.loads(value)
        except Exception:
            return fallback
    return value if value is not None else fallback

def _stable_json(value):
    return json.dumps(value, ensure_ascii=False, sort_keys=True, separators=(",", ":"))

def _dedupe_key(config: Config):
    items = _json_value(config.items, {})
    images = _json_value(config.showcaseImages, [])
    title = (config.title or "").strip()
    items_key = _stable_json(items)

    build_meta_key = _stable_json(_json_value(config.buildMeta, {}))
    base = (title, items_key, build_meta_key, config.totalPrice, config.status)

    if config.showcaseStatus == "approved" and images:
        return ("showcase",) + base + (_stable_json(images),)

    author_key = config.userId or config.userName or ""
    return ("config", author_key) + base

def _dedupe_configs(configs: List[Config]):
    seen = set()
    deduped = []
    for config in configs:
        key = _dedupe_key(config)
        if key in seen:
            continue
        seen.add(key)
        deduped.append(config)
    return deduped

@router.get("/", response_model=dict)
@router.get("", response_model=dict)
async def get_configs(
    cpu_id: Optional[str] = None,
    gpu_id: Optional[str] = None,
    min_price: Optional[float] = None,
    max_price: Optional[float] = None,
    tag: Optional[str] = None,
    search: Optional[str] = None,
    status: Optional[str] = "published", # Default to published for client
    sort_by: str = "recommend", # recommend, hot, new
    is_recommended: Optional[bool] = None,
    mine: bool = False,  # 仅返回当前登录用户自己的方案（修复越权）
    page: int = 1,
    page_size: int = 20,
    session: Session = Depends(get_session),
    current_user: Optional[User] = Depends(get_current_user_optional)
):
    page = max(1, page)
    page_size = min(100, max(1, page_size))
    query = select(Config)

    # 我的方案：仅返回当前登录用户自己的配置（含草稿），修复隐私越权
    if mine:
        if not current_user:
            raise HTTPException(status_code=401, detail="请先登录")
        query = query.where(Config.userId == current_user.id)
        status = "all"

    # 非管理员不能通过 status=all 读取全站草稿/隐藏配置。
    if status == "all" and not (current_user and current_user.role == "admin") and not mine:
        status = "published"

    if status != "all":
        query = query.where(Config.status == status)
    
    if cpu_id: query = query.where(Config.cpuId == cpu_id)
    if gpu_id: query = query.where(Config.gpuId == gpu_id)
    if min_price is not None: query = query.where(Config.totalPrice >= min_price)
    if max_price is not None: query = query.where(Config.totalPrice <= max_price)
    if is_recommended is not None: query = query.where(Config.isRecommended == is_recommended)
    if tag:
        if tag == "showcase":
            query = query.where(Config.showcaseStatus == "approved")
        else:
            escaped_tag = json.dumps(tag, ensure_ascii=True).strip('"')
            query = query.where(
                (Config.tags.like(f'%"{tag}"%')) |
                (Config.tags.like(f'%"{escaped_tag}"%'))
            )
    search_condition = None
    serial = (search or "").strip().upper()
    if re.fullmatch(r"(?:CFG-[0-9]{8}-)?[0-9A-F]{8}", serial):
        # Search within the existing visibility and owner filters. Match only
        # an exact public serial or the complete eight-character suffix.
        if not mine and not (current_user and current_user.role == "admin"):
            query = query.where(Config.status == "published")
        search_condition = (Config.serialNumber == serial if serial.startswith("CFG-")
                            else Config.serialNumber.endswith("-" + serial))
    elif search:
        from ..models import Hardware
        from sqlalchemy import or_
        hw_query = select(Hardware.id).where(
            or_(
                Hardware.model.like(f"%{search}%"),
                Hardware.brand.like(f"%{search}%")
            )
        )
        hw_ids = session.exec(hw_query).all()
        
        conditions = [
            Config.title.like(f"%{search}%"),
            Config.userName.like(f"%{search}%")
        ]
        if hw_ids:
            conditions.append(Config.cpuId.in_(hw_ids))
            conditions.append(Config.gpuId.in_(hw_ids))
        
        search_condition = or_(*conditions)

    if search_condition is not None:
        query = query.where(search_condition)

    # Sorting
    if sort_by == "new":
        query = query.order_by(Config.createdAt.desc())
    elif sort_by == "hot":
        # Hot = likes*2 + views
        query = query.order_by((Config.likes * 2 + Config.views).desc())
    else: # recommend
        # Recommended first, then by date, with sortOrder taking highest precedence
        query = query.order_by(Config.sortOrder.desc(), Config.isRecommended.desc(), Config.createdAt.desc())

    query = query.order_by(Config.id)  # stable pagination for identical dates/scores
    offset = (page - 1) * page_size
    if mine:
        # Mine is a private library: preserve every row and paginate in SQL.
        from sqlalchemy import func
        total = session.scalar(select(func.count()).select_from(query.order_by(None).subquery())) or 0
        page_configs = session.exec(query.offset(offset).limit(page_size)).all()
    else:
        configs = _dedupe_configs(session.exec(query).all())
        total = len(configs)
        page_configs = configs[offset:offset + page_size]
    
    return {
        "items": [_parse_config(c, current_user, session) for c in page_configs],
        "total": total,
        "page": page,
        "page_size": page_size
    }

@router.post("/{config_id}/share", response_model=dict)
async def share_config(
    config_id: str,
    session: Session = Depends(get_session),
    user: User = Depends(get_current_user)
):
    config = session.get(Config, config_id)
    if not config:
        raise HTTPException(status_code=404, detail="配置未找到")
    
    if config.userId != user.id and user.role != "admin":
        raise HTTPException(status_code=403, detail="无权操作")

    config.status = "published"
    config.updatedAt = datetime.utcnow().isoformat()
    session.add(config)
    session.commit()
    session.refresh(config)
    return _parse_config(config, user, session)

@router.get("/admin", response_model=List[dict])
async def get_admin_configs(session: Session = Depends(get_session), admin: User = Depends(get_current_admin)):
    """Admin only: Get all configs"""
    configs = session.exec(select(Config).order_by(Config.createdAt.desc())).all()
    return [_parse_config(c, admin, session) for c in configs]

@router.get("/user/{user_id}", response_model=dict)
async def get_user_configs(
    user_id: str, 
    page: int = 1,
    page_size: int = 20,
    session: Session = Depends(get_session),
    current_user: Optional[User] = Depends(get_current_user_optional)
):
    """Get configs for a specific user with pagination"""
    from sqlalchemy import func
    can_view_private = current_user and (current_user.id == user_id or current_user.role == "admin")
    visibility = Config.userId == user_id
    if not can_view_private:
        visibility = visibility & (Config.status == "published")
    page = max(1, page)
    page_size = min(100, max(1, page_size))
    total = session.scalar(select(func.count()).select_from(Config).where(visibility))
    
    offset = (page - 1) * page_size
    configs = session.exec(select(Config).where(visibility).order_by(Config.createdAt.desc()).offset(offset).limit(page_size)).all()
    
    return {
        "items": [_parse_config(c, current_user, session) for c in configs],
        "total": total,
        "page": page,
        "page_size": page_size
    }

@router.post("/")
@router.post("", response_model=dict)
async def create_config(
    config_data: dict, 
    session: Session = Depends(get_session),
    user: Optional[User] = Depends(get_current_user_optional_strict)
):
    user_id = user.id if user else "guest"
    user_name = user.username if user else (config_data.get("userName") or "游客")
    title = config_data.get("title", "未命名配置")
    requested_status = config_data.get("status", "draft")
    if not user:
        saved_status = "draft"
    elif requested_status in {"draft", "published"}:
        saved_status = requested_status
    elif user.role == "admin" and requested_status == "hidden":
        saved_status = "hidden"
    else:
        saved_status = "draft"

    # --- Dedup Guard: prevent identical configs within 5 minutes ---
    items_raw = config_data.get("items", {})
    build_meta_raw = config_data.get("buildMeta", {})
    items_str = json.dumps(items_raw, sort_keys=True) if isinstance(items_raw, dict) else str(items_raw)
    build_meta_str = json.dumps(build_meta_raw, sort_keys=True) if isinstance(build_meta_raw, dict) else str(build_meta_raw)
    from datetime import timedelta
    dedup_window = datetime.utcnow() - timedelta(minutes=5)
    existing = session.exec(
        select(Config).where(
            Config.userId == user_id,
            Config.title == title,
            Config.createdAt >= dedup_window.isoformat()
        )
    ).all()
    for ex in existing:
        # Compare items JSON to catch true duplicates
        ex_items = ex.items
        if isinstance(ex_items, str):
            try: ex_items = json.loads(ex_items)
            except: pass
        ex_items_str = json.dumps(ex_items, sort_keys=True) if isinstance(ex_items, dict) else str(ex_items)
        ex_build_meta = ex.buildMeta
        if isinstance(ex_build_meta, str):
            try: ex_build_meta = json.loads(ex_build_meta)
            except Exception: pass
        ex_build_meta_str = json.dumps(ex_build_meta, sort_keys=True) if isinstance(ex_build_meta, dict) else str(ex_build_meta)
        if (
            ex_items_str == items_str
            and ex_build_meta_str == build_meta_str
            and ex.totalPrice == config_data.get("totalPrice")
            and ex.status == saved_status
            and ex.title == title
        ):
            result = _parse_config(ex, user, session)
            result["deduplicated"] = True
            return result
    # --- End Dedup Guard ---

    # Generate serial number if not provided
    serial_number = config_data.get("serial_number")
    if not serial_number:
        serial_number = f"CFG-{datetime.utcnow().strftime('%Y%m%d')}-{str(uuid.uuid4())[:8].upper()}"

    # Handle showcaseImages: convert list to JSON string for storage
    showcase_images_raw = config_data.get("showcaseImages", [])
    showcase_images_str = json.dumps(showcase_images_raw) if isinstance(showcase_images_raw, list) else "[]"
    showcase_status = config_data.get("showcaseStatus", "none")

    new_config = Config(
        id=str(uuid.uuid4()),
        userId=user_id,
        userName=user_name,
        serialNumber=serial_number,
        cpuId=config_data.get("cpuId"),
        gpuId=config_data.get("gpuId"),
        mbId=config_data.get("mbId"),
        ramId=config_data.get("ramId"),
        diskId=config_data.get("diskId"),
        psuId=config_data.get("psuId"),
        caseId=config_data.get("caseId"),
        coolId=config_data.get("coolId"),
        monId=config_data.get("monId"),
        totalPrice=config_data.get("totalPrice"),
        title=title,
        description=config_data.get("description", ""),
        status=saved_status,
        evaluation=config_data.get("evaluation", {}) if isinstance(config_data.get("evaluation"), dict) else {},
        items=config_data.get("items", {}),
        tags=config_data.get("tags", []),
        isRecommended=config_data.get("isRecommended", False),
        showcaseImages=showcase_images_str,
        showcaseStatus=showcase_status if showcase_status in ("none", "pending") else "none",
        buildMeta=config_data.get("buildMeta", {}) if isinstance(config_data.get("buildMeta"), dict) else {}
    )
    session.add(new_config)
    session.commit()
    session.refresh(new_config)
    return _parse_config(new_config, user, session)

@router.get("/{config_id}", response_model=dict)
async def get_config(
    config_id: str, 
    session: Session = Depends(get_session),
    current_user: Optional[User] = Depends(get_current_user_optional)
):
    config = session.get(Config, config_id)
    if not config:
        raise HTTPException(status_code=404, detail="配置未找到")
    if config.status != "published" and not (
        current_user and (current_user.id == config.userId or current_user.role == "admin")
    ):
        raise HTTPException(status_code=404, detail="配置未找到")
    return _parse_config(config, current_user, session)

@router.put("/{config_id}", response_model=dict)
async def update_config(
    config_id: str,
    config_data: dict,
    session: Session = Depends(get_session),
    user: User = Depends(get_current_user)
):
    config = session.get(Config, config_id)
    if not config:
        raise HTTPException(status_code=404, detail="配置未找到")

    if config.userId != user.id and user.role != "admin":
        raise HTTPException(status_code=403, detail="无权操作")

    editable_fields = {
        "cpuId", "gpuId", "mbId", "ramId", "diskId", "psuId", "caseId", "coolId", "monId",
        "totalPrice", "title", "description", "evaluation", "items", "tags", "buildMeta", "status",
    }
    if user.role == "admin":
        editable_fields.update({"isRecommended", "sortOrder"})
    for key, value in config_data.items():
        if key not in editable_fields:
            continue
        if key in {"evaluation", "items", "buildMeta"} and not isinstance(value, dict):
            raise HTTPException(status_code=422, detail=f"{key} 必须是对象")
        if key == "tags" and not isinstance(value, list):
            raise HTTPException(status_code=422, detail="tags 必须是数组")
        if key == "status":
            allowed_statuses = {"draft", "published", "hidden"} if user.role == "admin" else {"draft", "published"}
            if value not in allowed_statuses:
                raise HTTPException(status_code=422, detail="无效的配置状态")
        setattr(config, key, value)

    config.updatedAt = datetime.utcnow().isoformat()
    session.add(config)
    session.commit()
    session.refresh(config)
    return _parse_config(config, user, session)

@router.delete("/{config_id}")
async def delete_config(
    config_id: str,
    session: Session = Depends(get_session),
    user: User = Depends(get_current_user)
):
    config = session.get(Config, config_id)
    if not config:
        raise HTTPException(status_code=404, detail="配置未找到")

    # Check ownership or admin
    if config.userId != user.id and user.role != "admin":
        raise HTTPException(status_code=403, detail="无权删除该配置")

    session.delete(config)
    session.commit()
    return {"message": "配置已删除"}

from pydantic import BaseModel

class ShowcaseSubmitRequest(BaseModel):
    images: List[str]
    message: Optional[str] = None

@router.put("/{config_id}/showcase", response_model=dict)
async def submit_showcase(
    config_id: str,
    data: ShowcaseSubmitRequest,
    session: Session = Depends(get_session),
    user: User = Depends(get_current_user)
):
    """用户提交或更新晒单"""
    config = session.get(Config, config_id)
    if not config:
        raise HTTPException(status_code=404, detail="配置未找到")
        
    if config.userId != user.id and user.role != "admin":
        raise HTTPException(status_code=403, detail="只能为自己的配置提交晒单")

    if not data.images or len(data.images) > 9 or any(not isinstance(image, str) or len(image) > 1000 for image in data.images):
        raise HTTPException(status_code=422, detail="晒单至少需要一张图片，最多九张")
    if data.message is not None and len(data.message) > 1000:
        raise HTTPException(status_code=422, detail="晒单内容过长")

    config.showcaseImages = json.dumps(data.images, ensure_ascii=False)
    config.showcaseMessage = data.message
    config.showcaseStatus = "pending" # 重置为待审核
    config.updatedAt = datetime.utcnow().isoformat()
    
    session.add(config)
    session.commit()
    session.refresh(config)
    return _parse_config(config, user, session)

class ShowcaseAuditRequest(BaseModel):
    status: str # 'approved', 'rejected'

@router.put("/admin/{config_id}/showcase/audit", response_model=dict)
async def audit_showcase(
    config_id: str,
    data: ShowcaseAuditRequest,
    session: Session = Depends(get_session),
    admin: User = Depends(get_current_admin)
):
    """管理员审核晒单"""
    config = session.get(Config, config_id)
    if not config:
        raise HTTPException(status_code=404, detail="配置未找到")
        
    if data.status not in ["approved", "rejected"]:
        raise HTTPException(status_code=400, detail="无效的审核状态")

    config.showcaseStatus = data.status
    config.updatedAt = datetime.utcnow().isoformat()
    
    session.add(config)
    session.commit()
    session.refresh(config)
    return _parse_config(config, admin, session)

from ..models import Comment, ConfigLike

@router.get("/{config_id}/comments", response_model=List[dict])
async def get_comments(
    config_id: str,
    session: Session = Depends(get_session)
):
    """获取配置的评论列表"""
    comments = session.exec(
        select(Comment).where(Comment.configId == config_id).order_by(Comment.createdAt.desc())
    ).all()
    return [c.model_dump() for c in comments]

@router.post("/{config_id}/comments", response_model=dict)
async def add_comment(
    config_id: str,
    data: dict,
    session: Session = Depends(get_session),
    user: User = Depends(get_current_user) # Require login
):
    """添加评论 (需要登录)"""
    config = session.get(Config, config_id)
    if not config:
        raise HTTPException(status_code=404, detail="配置未找到")
        
    content = data.get("content", "").strip()
    if not content:
        raise HTTPException(status_code=400, detail="评论内容不能为空")

    new_comment = Comment(
        id=str(uuid.uuid4()),
        configId=config_id,
        userId=user.id,
        userName=user.username,
        content=content
    )
    
    session.add(new_comment)
    session.commit()
    session.refresh(new_comment)
    return new_comment.model_dump()

@router.post("/{config_id}/like", response_model=dict)
async def toggle_like(
    config_id: str,
    session: Session = Depends(get_session),
    user: Optional[User] = Depends(get_current_user_optional) # Optional login
):
    """切换点赞 (兼容游客与登录用户)"""
    config = session.get(Config, config_id)
    if not config:
        raise HTTPException(status_code=404, detail="配置未找到")

    liked = False
    
    if user:
        # Check if already liked by this user
        existing_like = session.exec(
            select(ConfigLike).where(ConfigLike.configId == config_id, ConfigLike.userId == user.id)
        ).first()
        
        if existing_like:
            # Unlike
            session.delete(existing_like)
            config.likes = max(0, config.likes - 1)
            liked = False
        else:
            # Like
            new_like = ConfigLike(configId=config_id, userId=user.id)
            session.add(new_like)
            config.likes += 1
            liked = True
    else:
        # Guest logic: We just increment like.
        # Frontend handles the toggle locally, but backend will just blindly increment for guests 
        # (or you could implement a more complex guest like-tracking, but for now we just +1)
        config.likes += 1
        liked = True
        
    session.add(config)
    session.commit()
    
    return {
        "success": True,
        "likes": config.likes,
        "liked": liked
    }

@router.delete("/comments/{comment_id}")
async def delete_comment(
    comment_id: str,
    session: Session = Depends(get_session),
    user: User = Depends(get_current_user)
):
    """Delete a comment (author or admin only)"""
    comment = session.get(Comment, comment_id)
    if not comment:
        raise HTTPException(status_code=404, detail="评论未找到")
    
    if comment.userId != user.id and user.role != "admin":
        raise HTTPException(status_code=403, detail="无权删除该评论")
    
    session.delete(comment)
    session.commit()
    return {"message": "评论已删除"}
