from fastapi import HTTPException
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.models.product import Product
from app.models.stock_movement import StockMovement
from app.schemas.inventory import StockAdjustment


def adjust_stock(
    db: Session,
    data: StockAdjustment,
    user_id: int,
    movement_type: str,
):
    try:
        product = db.scalar(
            select(Product)
            .where(Product.id == data.product_id)
            .with_for_update()
            .execution_options(populate_existing=True)
        )

        if product is None or not product.is_active:
            raise HTTPException(
                status_code=404,
                detail="Active product not found",
            )

        previous_stock = product.stock

        if movement_type == "in":
            new_stock = previous_stock + data.quantity

        elif movement_type == "out":
            new_stock = previous_stock - data.quantity

        else:
            raise HTTPException(
                status_code=422,
                detail="Invalid movement type",
            )

        if new_stock < 0:
            raise HTTPException(
                status_code=409,
                detail="Insufficient stock",
            )

        if new_stock > 2147483647:
            raise HTTPException(
                status_code=409,
                detail="Stock limit exceeded",
            )

        reason = data.reason.strip()

        if len(reason) < 3:
            raise HTTPException(
                status_code=422,
                detail="Invalid movement reason",
            )

        product.stock = new_stock

        movement = StockMovement(
            product_id=product.id,
            user_id=user_id,
            order_id=None,
            movement_type=movement_type,
            quantity=data.quantity,
            previous_stock=previous_stock,
            new_stock=new_stock,
            reason=reason,
        )

        db.add(movement)
        db.commit()
        db.refresh(movement)

        return movement

    except Exception:
        db.rollback()
        raise


def list_movements(
    db: Session,
    offset: int = 0,
    limit: int = 20,
    product_id: int | None = None,
    movement_type: str | None = None,
):
    query = select(StockMovement)

    if product_id is not None:
        query = query.where(
            StockMovement.product_id == product_id
        )

    if movement_type is not None:
        query = query.where(
            StockMovement.movement_type == movement_type
        )

    total = db.scalar(
        select(func.count()).select_from(
            query.subquery()
        )
    ) or 0

    movements = db.scalars(
        query
        .order_by(StockMovement.id.desc())
        .offset(offset)
        .limit(limit)
    ).all()

    return {
        "total": total,
        "offset": offset,
        "limit": limit,
        "items": movements,
    }


def get_product_movements(
    db: Session,
    product_id: int,
    offset: int = 0,
    limit: int = 20,
):
    product = db.get(Product, product_id)

    if product is None:
        raise HTTPException(
            status_code=404,
            detail="Product not found",
        )

    return list_movements(
        db=db,
        offset=offset,
        limit=limit,
        product_id=product_id,
    )