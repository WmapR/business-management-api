from typing import Annotated, Literal

from fastapi import APIRouter, Depends, Query, status
from sqlalchemy.orm import Session

from app.database import get_db
from app.core.dependencies import require_admin
from app.models.user import User

from app.schemas.inventory import (
    StockAdjustment,
    StockMovementResponse,
    StockMovementList,
)

from app.services import inventory_service


router = APIRouter(
    prefix="/inventory",
    tags=["Inventory"],
)


@router.get(
    "/movements",
    response_model=StockMovementList,
)
def list_movements(
    db: Annotated[Session, Depends(get_db)],
    admin: Annotated[User, Depends(require_admin)],
    offset: int = Query(default=0, ge=0),
    limit: int = Query(default=20, ge=1, le=100),
    product_id: int | None = Query(default=None, gt=0),
    movement_type: Literal["in", "out"] | None = None,
):
    return inventory_service.list_movements(
        db=db,
        offset=offset,
        limit=limit,
        product_id=product_id,
        movement_type=movement_type,
    )


@router.get(
    "/products/{product_id}",
    response_model=StockMovementList,
)
def get_product_movements(
    product_id: int,
    db: Annotated[Session, Depends(get_db)],
    admin: Annotated[User, Depends(require_admin)],
    offset: int = Query(default=0, ge=0),
    limit: int = Query(default=20, ge=1, le=100),
):
    return inventory_service.get_product_movements(
        db=db,
        product_id=product_id,
        offset=offset,
        limit=limit,
    )


@router.post(
    "/entry",
    response_model=StockMovementResponse,
    status_code=status.HTTP_201_CREATED,
)
def stock_entry(
    data: StockAdjustment,
    db: Annotated[Session, Depends(get_db)],
    admin: Annotated[User, Depends(require_admin)],
):
    return inventory_service.adjust_stock(
        db=db,
        data=data,
        user_id=admin.id,
        movement_type="in",
    )


@router.post(
    "/exit",
    response_model=StockMovementResponse,
    status_code=status.HTTP_201_CREATED,
)
def stock_exit(
    data: StockAdjustment,
    db: Annotated[Session, Depends(get_db)],
    admin: Annotated[User, Depends(require_admin)],
):
    return inventory_service.adjust_stock(
        db=db,
        data=data,
        user_id=admin.id,
        movement_type="out",
    )