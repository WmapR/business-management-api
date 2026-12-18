
from datetime import datetime

from sqlalchemy import Boolean, DateTime, String, func
from sqlalchemy.orm import Mapped, mapped_column

from app.database import Base


class Customer(Base):
    __tablename__ = "customers"

    id: Mapped[int] = mapped_column(primary_key=True)

    name: Mapped[str] = mapped_column(
        String(200), index=True
    )

    email: Mapped[str | None] = mapped_column(
        String(255), nullable=True
    )

    phone: Mapped[str | None] = mapped_column(
        String(50), nullable=True
    )

    address: Mapped[str | None] = mapped_column(
        String(300), nullable=True
    )

    is_active: Mapped[bool] = mapped_column(
        Boolean, default=True
    )

    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        server_default=func.now()
    )
