from decimal import Decimal

from sqlalchemy import (
    CheckConstraint, ForeignKey,
    Integer, Numeric, UniqueConstraint,
)
from sqlalchemy.orm import Mapped, mapped_column

from app.database import Base


class OrderItem(Base):
    __tablename__ = "order_items"

    __table_args__ = (
        CheckConstraint(
            "quantity > 0",
            name="ck_order_item_quantity",
        ),
        CheckConstraint(
            "unit_price >= 0",
            name="ck_order_item_price",
        ),
        CheckConstraint(
            "subtotal = quantity * unit_price",
            name="ck_order_item_subtotal",
        ),
        UniqueConstraint(
            "order_id", "product_id",
            name="uq_order_product",
        ),
    )

    id: Mapped[int] = mapped_column(primary_key=True)

    order_id: Mapped[int] = mapped_column(
        ForeignKey("orders.id"), index=True
    )

    product_id: Mapped[int] = mapped_column(
        ForeignKey("products.id"), index=True
    )

    quantity: Mapped[int] = mapped_column(
        Integer
    )

    unit_price: Mapped[Decimal] = mapped_column(
        Numeric(12, 2)
    )

    subtotal: Mapped[Decimal] = mapped_column(
        Numeric(18, 2)
    )