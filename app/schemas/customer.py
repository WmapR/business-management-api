
from datetime import datetime

from pydantic import (
    BaseModel,
    ConfigDict,
    EmailStr,
    Field,
)


class CustomerBase(BaseModel):
    name: str = Field(min_length=2, max_length=200)
    email: EmailStr | None = Field(
        default=None, max_length=255
    )
    phone: str | None = Field(
        default=None, max_length=50
    )
    address: str | None = Field(
        default=None, max_length=300
    )

    model_config = ConfigDict(
        str_strip_whitespace=True
    )


class CustomerCreate(CustomerBase):
    pass


class CustomerUpdate(CustomerBase):
    pass


class CustomerResponse(CustomerBase):
    id: int
    is_active: bool
    created_at: datetime

    model_config = ConfigDict(
        from_attributes=True
    )


class CustomerList(BaseModel):
    total: int
    offset: int
    limit: int
    items: list[CustomerResponse]
