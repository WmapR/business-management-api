from datetime import datetime
from decimal import Decimal

from pydantic import BaseModel, ConfigDict, Field


class ProductBase(BaseModel):
    name: str = Field(
        min_length=2,
        max_length=200,
    )

    description: str | None = Field(
        default=None,
        max_length=2000,
    )

    price: Decimal = Field(
        ge=0,
        max_digits=12,
        decimal_places=2,
    )

    model_config = ConfigDict(
        str_strip_whitespace=True,
        extra="forbid",
    )


class ProductCreate(ProductBase):
    stock: int = Field(
        default=0,
        ge=0,
        le=2147483647,
    )


class ProductUpdate(ProductBase):
    pass


class ProductResponse(ProductBase):
    id: int
    stock: int
    is_active: bool
    created_at: datetime

    model_config = ConfigDict(
        from_attributes=True
    )


class ProductList(BaseModel):
    total: int
    offset: int
    limit: int
    items: list[ProductResponse]