from datetime import datetime

from sqlalchemy import (
    CheckConstraint, DateTime, ForeignKey,
    Integer, String, func,
)
from sqlalchemy.orm import Mapped, mapped_column

from app.database import Base


class StockMovement(Base):
    __tablename__ = "stock_movements"

    __table_args__ = (
        CheckConstraint(
            "quantity > 0",
            name="ck_stock_movement_quantity",
        ),
        CheckConstraint(
            "movement_type IN ('in', 'out')",
            name="ck_stock_movement_type",
        ),
        CheckConstraint(
            "previous_stock >= 0 AND new_stock >= 0",
            name="ck_stock_movement_balance",
        ),
        CheckConstraint(
            "(movement_type = 'in' AND "
            "new_stock = previous_stock + quantity) OR "
            "(movement_type = 'out' AND "
            "new_stock = previous_stock - quantity)",
            name="ck_stock_movement_consistency",
        ),
    )

    id: Mapped[int] = mapped_column(primary_key=True)

    product_id: Mapped[int] = mapped_column(
        ForeignKey("products.id"), index=True
    )

    user_id: Mapped[int] = mapped_column(
        ForeignKey("users.id"), index=True
    )

    order_id: Mapped[int | None] = mapped_column(
        ForeignKey("orders.id"),
        nullable=True,
        index=True,
    )

    movement_type: Mapped[str] = mapped_column(
        String(20)
    )

    quantity: Mapped[int] = mapped_column(
        Integer
    )

    previous_stock: Mapped[int] = mapped_column(
        Integer
    )

    new_stock: Mapped[int] = mapped_column(
        Integer
    )

    reason: Mapped[str] = mapped_column(
        String(255)
    )

    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        server_default=func.now(),
    )