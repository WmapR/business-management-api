
from typing import Annotated, Literal

from fastapi import APIRouter, Depends, Query, status
from sqlalchemy.orm import Session

from app.core.dependencies import (
    get_current_user,
    require_admin,
)
from app.database import get_db
from app.models.user import User
from app.schemas.order import (
    OrderCreate,
    OrderResponse,
    OrderList,
)
from app.services import order_service


router = APIRouter(
    prefix="/orders",
    tags=["Orders"],
)


@router.post(
    "",
    response_model=OrderResponse,
    status_code=status.HTTP_201_CREATED,
)
def create_order(
    data: OrderCreate,
    db: Annotated[Session, Depends(get_db)],
    current_user: Annotated[
        User, Depends(get_current_user)
    ],
):
    return order_service.create_order(
        db, data, current_user.id
    )


@router.get(
    "",
    response_model=OrderList,
)
def list_orders(
    db: Annotated[Session, Depends(get_db)],
    current_user: Annotated[
        User, Depends(get_current_user)
    ],
    offset: int = Query(default=0, ge=0),
    limit: int = Query(default=20, ge=1, le=100),
    order_status: Literal[
        "pending", "confirmed", "cancelled"
    ] | None = None,
):
    return order_service.list_orders(
        db, offset, limit, order_status
    )


@router.get(
    "/{order_id}",
    response_model=OrderResponse,
)
def get_order(
    order_id: int,
    db: Annotated[Session, Depends(get_db)],
    current_user: Annotated[
        User, Depends(get_current_user)
    ],
):
    order = order_service.get_order(
        db, order_id
    )

    return order_service.serialize_order(
        db, order
    )


@router.post(
    "/{order_id}/confirm",
    response_model=OrderResponse,
)
def confirm_order(
    order_id: int,
    db: Annotated[Session, Depends(get_db)],
    current_user: Annotated[
        User, Depends(get_current_user)
    ],
):
    return order_service.confirm_order(
        db, order_id, current_user.id
    )


@router.post(
    "/{order_id}/cancel",
    response_model=OrderResponse,
)
def cancel_order(
    order_id: int,
    db: Annotated[Session, Depends(get_db)],
    admin: Annotated[
        User, Depends(require_admin)
    ],
):
    return order_service.cancel_order(
        db, order_id, admin.id
    )
