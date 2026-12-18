
from datetime import datetime, timezone
from decimal import Decimal

from fastapi import HTTPException
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.models.customer import Customer
from app.models.product import Product
from app.models.order import Order
from app.models.order_item import OrderItem
from app.models.stock_movement import StockMovement
from app.schemas.order import OrderCreate


MAX_STOCK = 2147483647


def get_order(db: Session, order_id: int):
    order = db.get(Order, order_id)

    if order is None:
        raise HTTPException(
            status_code=404,
            detail="Order not found",
        )

    return order


def get_order_items(db: Session, order_id: int):
    return db.scalars(
        select(OrderItem)
        .where(OrderItem.order_id == order_id)
        .order_by(OrderItem.id)
    ).all()


def serialize_order(db: Session, order: Order):
    return {
        "id": order.id,
        "customer_id": order.customer_id,
        "user_id": order.user_id,
        "status": order.status,
        "total": order.total,
        "created_at": order.created_at,
        "confirmed_at": order.confirmed_at,
        "cancelled_at": order.cancelled_at,
        "items": get_order_items(db, order.id),
    }


def lock_customer(
    db: Session,
    customer_id: int,
):
    return db.scalar(
        select(Customer)
        .where(Customer.id == customer_id)
        .with_for_update()
        .execution_options(populate_existing=True)
    )


def lock_order(db: Session, order_id: int):
    order = db.scalar(
        select(Order)
        .where(Order.id == order_id)
        .with_for_update()
        .execution_options(populate_existing=True)
    )

    if order is None:
        raise HTTPException(
            status_code=404,
            detail="Order not found",
        )

    return order


def lock_products(db: Session, items):
    product_ids = sorted({
        item.product_id for item in items
    })

    products = db.scalars(
        select(Product)
        .where(Product.id.in_(product_ids))
        .order_by(Product.id)
        .with_for_update()
        .execution_options(populate_existing=True)
    ).all()

    return {
        product.id: product
        for product in products
    }


def create_order(
    db: Session,
    data: OrderCreate,
    user_id: int,
):
    try:
        customer = lock_customer(
            db, data.customer_id
        )

        if customer is None or not customer.is_active:
            raise HTTPException(
                status_code=404,
                detail="Active customer not found",
            )

        product_ids = [
            item.product_id for item in data.items
        ]

        if len(product_ids) != len(set(product_ids)):
            raise HTTPException(
                status_code=422,
                detail="Duplicate products in order",
            )

        products = lock_products(db, data.items)

        for item in data.items:
            product = products.get(item.product_id)

            if product is None or not product.is_active:
                raise HTTPException(
                    status_code=404,
                    detail=(
                        f"Active product "
                        f"{item.product_id} not found"
                    ),
                )

        order = Order(
            customer_id=data.customer_id,
            user_id=user_id,
            status="pending",
            total=Decimal("0.00"),
        )

        db.add(order)
        db.flush()

        total = Decimal("0.00")

        for item in data.items:
            product = products[item.product_id]

            unit_price = Decimal(str(product.price))
            subtotal = unit_price * item.quantity

            db.add(
                OrderItem(
                    order_id=order.id,
                    product_id=product.id,
                    quantity=item.quantity,
                    unit_price=unit_price,
                    subtotal=subtotal,
                )
            )

            total += subtotal

        order.total = total

        db.commit()
        db.refresh(order)

        return serialize_order(db, order)

    except Exception:
        db.rollback()
        raise


def list_orders(
    db: Session,
    offset: int = 0,
    limit: int = 20,
    order_status: str | None = None,
):
    query = select(Order)

    if order_status:
        query = query.where(
            Order.status == order_status
        )

    total = db.scalar(
        select(func.count()).select_from(
            query.subquery()
        )
    )

    orders = db.scalars(
        query.order_by(Order.id.desc())
        .offset(offset)
        .limit(limit)
    ).all()

    return {
        "total": total,
        "offset": offset,
        "limit": limit,
        "items": [
            serialize_order(db, order)
            for order in orders
        ],
    }


def confirm_order(
    db: Session,
    order_id: int,
    user_id: int,
):
    try:
        order = lock_order(db, order_id)

        if order.status != "pending":
            raise HTTPException(
                status_code=409,
                detail="Only pending orders can be confirmed",
            )

        customer = lock_customer(
            db, order.customer_id
        )

        if customer is None or not customer.is_active:
            raise HTTPException(
                status_code=409,
                detail="Customer unavailable",
            )

        items = get_order_items(db, order.id)

        if not items:
            raise HTTPException(
                status_code=409,
                detail="Order has no items",
            )

        products = lock_products(db, items)

        # Validate all products before changing stock.
        for item in items:
            product = products.get(item.product_id)

            if product is None or not product.is_active:
                raise HTTPException(
                    status_code=409,
                    detail="Product unavailable",
                )

            if product.stock < item.quantity:
                raise HTTPException(
                    status_code=409,
                    detail=(
                        f"Insufficient stock for "
                        f"{product.name}"
                    ),
                )

        for item in items:
            product = products[item.product_id]

            previous_stock = product.stock
            product.stock -= item.quantity

            db.add(
                StockMovement(
                    product_id=product.id,
                    user_id=user_id,
                    order_id=order.id,
                    movement_type="out",
                    quantity=item.quantity,
                    previous_stock=previous_stock,
                    new_stock=product.stock,
                    reason="Order confirmed",
                )
            )

        order.status = "confirmed"
        order.confirmed_at = datetime.now(timezone.utc)

        db.commit()
        db.refresh(order)

        return serialize_order(db, order)

    except Exception:
        db.rollback()
        raise


def cancel_order(
    db: Session,
    order_id: int,
    user_id: int,
):
    try:
        order = lock_order(db, order_id)

        if order.status == "cancelled":
            raise HTTPException(
                status_code=409,
                detail="Order already cancelled",
            )

        if order.status == "confirmed":
            items = get_order_items(db, order.id)

            if not items:
                raise HTTPException(
                    status_code=409,
                    detail="Order has no items",
                )

            products = lock_products(db, items)

            # Validate all products before restoring stock.
            for item in items:
                product = products.get(item.product_id)

                if product is None or not product.is_active:
                    raise HTTPException(
                        status_code=409,
                        detail="Product unavailable",
                    )

                if product.stock + item.quantity > MAX_STOCK:
                    raise HTTPException(
                        status_code=409,
                        detail="Stock limit exceeded",
                    )

            for item in items:
                product = products[item.product_id]

                previous_stock = product.stock
                product.stock += item.quantity

                db.add(
                    StockMovement(
                        product_id=product.id,
                        user_id=user_id,
                        order_id=order.id,
                        movement_type="in",
                        quantity=item.quantity,
                        previous_stock=previous_stock,
                        new_stock=product.stock,
                        reason="Order cancelled",
                    )
                )

        order.status = "cancelled"
        order.cancelled_at = datetime.now(timezone.utc)

        db.commit()
        db.refresh(order)

        return serialize_order(db, order)

    except Exception:
        db.rollback()
        raise
