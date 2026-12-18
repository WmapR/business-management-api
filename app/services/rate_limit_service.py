
import hashlib
import json
import math

from datetime import timedelta

from fastapi import HTTPException
from sqlalchemy import case, delete, func, select
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.orm import Session

from app.config import settings
from app.models.login_attempt import LoginAttempt


def build_key(*parts: str) -> str:

    value = json.dumps(
        parts,
        ensure_ascii=True,
        separators=(",", ":"),
    )

    return hashlib.sha256(
        value.encode("utf-8")
    ).hexdigest()


def increment_attempt(
    db: Session,
    key: str,
    limit: int,
) -> int:

    now = db.scalar(
        select(func.clock_timestamp())
    )

    expires_at = now + timedelta(
        seconds=settings.login_window_seconds
    )

    expired = LoginAttempt.expires_at <= now

    statement = insert(LoginAttempt).values(
        key=key,
        attempts=1,
        expires_at=expires_at,
    )

    statement = statement.on_conflict_do_update(
        index_elements=[LoginAttempt.key],
        set_={
            "attempts": case(
                (expired, 1),
                else_=func.least(
                    LoginAttempt.attempts + 1,
                    limit + 1,
                ),
            ),
            "expires_at": case(
                (expired, expires_at),
                else_=LoginAttempt.expires_at,
            ),
        },
    ).returning(
        LoginAttempt.attempts,
        LoginAttempt.expires_at,
    )

    attempts, expiration = db.execute(
        statement
    ).one()

    if attempts > limit:

        return max(
            1,
            math.ceil(
                (expiration - now).total_seconds()
            ),
        )

    return 0


def check_login_rate_limit(
    db: Session,
    username: str,
    ip_address: str,
) -> None:

    try:

        retry_after = increment_attempt(
            db=db,
            key=build_key("ip", ip_address),
            limit=settings.login_ip_limit,
        )

        if not retry_after:

            retry_after = increment_attempt(
                db=db,
                key=build_key(
                    "user-ip",
                    username.lower(),
                    ip_address,
                ),
                limit=settings.login_user_ip_limit,
            )

        db.commit()

    except Exception:

        db.rollback()
        raise

    if retry_after:

        raise HTTPException(
            status_code=429,
            detail=(
                "Too many login attempts. "
                "Try again later."
            ),
            headers={
                "Retry-After": str(retry_after)
            },
        )


def cleanup_expired_attempts(
    db: Session,
    batch_size: int = 1000,
) -> int:

    if not 1 <= batch_size <= 10000:

        raise ValueError("Invalid batch size")

    try:

        expired_keys = (
            select(LoginAttempt.key)
            .where(
                LoginAttempt.expires_at
                <= func.clock_timestamp()
            )
            .order_by(
                LoginAttempt.expires_at,
                LoginAttempt.key,
            )
            .limit(batch_size)
            .with_for_update(skip_locked=True)
        )

        statement = delete(LoginAttempt).where(
            LoginAttempt.key.in_(expired_keys)
        ).returning(LoginAttempt.key)

        deleted = len(
            db.execute(statement).all()
        )

        db.commit()

        return deleted

    except Exception:

        db.rollback()
        raise
