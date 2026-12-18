
from datetime import datetime
from decimal import Decimal
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field


class OrderItemCreate(BaseModel):
    product_id: int = Field(gt=0)
    quantity: int = Field(gt=0, le=100000)


class OrderCreate(BaseModel):
    customer_id: int = Field(gt=0)
    items: list[OrderItemCreate] = Field(
        min_length=1,
        max_length=100,
    )


class OrderItemResponse(BaseModel):
    id: int
    product_id: int
    quantity: int
    unit_price: Decimal
    subtotal: Decimal

    model_config = ConfigDict(
        from_attributes=True
    )


class OrderResponse(BaseModel):
    id: int
    customer_id: int
    user_id: int
    status: Literal[
        "pending", "confirmed", "cancelled"
    ]
    total: Decimal
    created_at: datetime
    confirmed_at: datetime | None
    cancelled_at: datetime | None
    items: list[OrderItemResponse]

    model_config = ConfigDict(
        from_attributes=True
    )


class OrderList(BaseModel):
    total: int
    offset: int
    limit: int
    items: list[OrderResponse]
