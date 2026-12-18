
from datetime import datetime

from sqlalchemy import (
    CheckConstraint,
    DateTime,
    Integer,
    String,
)
from sqlalchemy.orm import Mapped, mapped_column

from app.database import Base


class LoginAttempt(Base):

    __tablename__ = "login_attempts"

    __table_args__ = (
        CheckConstraint(
            "attempts >= 1",
            name="ck_login_attempts_positive",
        ),
    )

    key: Mapped[str] = mapped_column(
        String(64),
        primary_key=True,
    )

    attempts: Mapped[int] = mapped_column(
        Integer,
        nullable=False,
    )

    expires_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
        index=True,
    )
