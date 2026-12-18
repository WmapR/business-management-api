
from typing import Annotated

from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from app.core.dependencies import require_admin
from app.database import get_db
from app.models.user import User

from app.schemas.dashboard import (
    DashboardSummary,
    LowStockProduct,
    TopProduct,
)

from app.services import dashboard_service


router = APIRouter(
    prefix="/dashboard",
    tags=["Dashboard"],
)


@router.get(
    "/summary",
    response_model=DashboardSummary,
)
def get_summary(
    db: Annotated[Session, Depends(get_db)],
    admin: Annotated[User, Depends(require_admin)],
):

    return dashboard_service.get_summary(db)


@router.get(
    "/low-stock",
    response_model=list[LowStockProduct],
)
def get_low_stock(
    db: Annotated[Session, Depends(get_db)],
    admin: Annotated[User, Depends(require_admin)],
    threshold: int = Query(default=5, ge=0),
    limit: int = Query(default=100, ge=1, le=100),
):

    return dashboard_service.get_low_stock(
        db,
        threshold,
        limit,
    )


@router.get(
    "/top-products",
    response_model=list[TopProduct],
)
def get_top_products(
    db: Annotated[Session, Depends(get_db)],
    admin: Annotated[User, Depends(require_admin)],
    limit: int = Query(default=10, ge=1, le=100),
):

    return dashboard_service.get_top_products(
        db,
        limit,
    )
