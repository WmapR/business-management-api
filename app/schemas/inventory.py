from datetime import datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field


class StockAdjustment(BaseModel):
    product_id: int = Field(gt=0)
    quantity: int = Field(gt=0, le=1000000)
    reason: str = Field(min_length=3, max_length=255)


class StockMovementResponse(BaseModel):
    id: int
    product_id: int
    user_id: int
    order_id: int | None

    movement_type: Literal["in", "out"]

    quantity: int
    previous_stock: int
    new_stock: int
    reason: str
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)


class StockMovementList(BaseModel):
    total: int
    offset: int
    limit: int
    items: list[StockMovementResponse]