
from fastapi import HTTPException
from sqlalchemy import func, or_, select, text
from sqlalchemy.orm import Session

from app.core.security import (
    hash_password,
    verify_password,
)
from app.models.user import User


def get_user(db: Session, user_id: int):
    user = db.get(User, user_id)

    if user is None:
        raise HTTPException(
            status_code=404,
            detail="User not found",
        )

    return user


def list_users(
    db: Session,
    offset: int = 0,
    limit: int = 20,
    search: str | None = None,
):
    query = select(User)

    if search:
        term = f"%{search}%"

        query = query.where(
            or_(
                User.username.ilike(term),
                User.email.ilike(term),
            )
        )

    total = db.scalar(
        select(func.count()).select_from(
            query.subquery()
        )
    )

    users = db.scalars(
        query.order_by(User.id.desc())
        .offset(offset)
        .limit(limit)
    ).all()

    return {
        "total": total,
        "offset": offset,
        "limit": limit,
        "items": users,
    }


def count_active_admins(db: Session) -> int:
    return db.scalar(
        select(func.count())
        .select_from(User)
        .where(
            User.role == "admin",
            User.is_active.is_(True),
        )
    ) or 0


def lock_user_administration(
    db: Session,
    actor_id: int,
):
    db.execute(
        text("SELECT pg_advisory_xact_lock(81001)")
    )

    actor = db.get(
        User,
        actor_id,
        populate_existing=True,
    )

    if (
        actor is None
        or not actor.is_active
        or actor.role != "admin"
    ):
        raise HTTPException(
            status_code=403,
            detail="Administrator access required",
        )


def lock_user(db: Session, user_id: int):
    user = db.scalar(
        select(User)
        .where(User.id == user_id)
        .with_for_update()
        .execution_options(populate_existing=True)
    )

    if user is None:
        raise HTTPException(
            status_code=404,
            detail="User not found",
        )

    return user


def update_role(
    db: Session,
    user_id: int,
    role: str,
    actor_id: int,
):
    try:
        lock_user_administration(db, actor_id)

        user = lock_user(db, user_id)

        if (
            user.role == "admin"
            and user.is_active
            and role != "admin"
            and count_active_admins(db) <= 1
        ):
            raise HTTPException(
                status_code=409,
                detail="Cannot remove the last active administrator",
            )

        if user.role != role:
            user.role = role
            user.token_version += 1

        db.commit()
        db.refresh(user)

        return user

    except Exception:
        db.rollback()
        raise


def update_status(
    db: Session,
    user_id: int,
    is_active: bool,
    actor_id: int,
):
    try:
        lock_user_administration(db, actor_id)

        user = lock_user(db, user_id)

        if (
            user.role == "admin"
            and user.is_active
            and not is_active
            and count_active_admins(db) <= 1
        ):
            raise HTTPException(
                status_code=409,
                detail="Cannot deactivate the last active administrator",
            )

        if user.is_active != is_active:
            user.is_active = is_active
            user.token_version += 1

        db.commit()
        db.refresh(user)

        return user

    except Exception:
        db.rollback()
        raise


def change_password(
    db: Session,
    user: User,
    current_password: str,
    new_password: str,
):
    try:
        user = db.scalar(
            select(User)
            .where(User.id == user.id)
            .with_for_update()
            .execution_options(populate_existing=True)
        )

        if user is None or not user.is_active:
            raise HTTPException(
                status_code=401,
                detail="Invalid credentials",
            )

        if not verify_password(
            current_password,
            user.hashed_password,
        ):
            raise HTTPException(
                status_code=400,
                detail="Incorrect current password",
            )

        if verify_password(
            new_password,
            user.hashed_password,
        ):
            raise HTTPException(
                status_code=400,
                detail="New password must be different",
            )

        user.hashed_password = hash_password(
            new_password
        )

        user.token_version += 1

        db.commit()

        return {
            "message": "Password updated successfully"
        }

    except Exception:
        db.rollback()
        raise
