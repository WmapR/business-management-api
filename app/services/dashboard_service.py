
from decimal import Decimal

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.models.customer import Customer
from app.models.product import Product
from app.models.user import User
from app.models.order import Order
from app.models.order_item import OrderItem


def get_summary(db: Session):

    active_customers = db.scalar(
        select(func.count())
        .select_from(Customer)
        .where(Customer.is_active.is_(True))
    ) or 0

    active_products = db.scalar(
        select(func.count())
        .select_from(Product)
        .where(Product.is_active.is_(True))
    ) or 0

    active_users = db.scalar(
        select(func.count())
        .select_from(User)
        .where(User.is_active.is_(True))
    ) or 0

    total_sales = db.scalar(
        select(func.sum(Order.total))
        .where(Order.status == "confirmed")
    ) or Decimal("0.00")

    confirmed_orders = db.scalar(
        select(func.count())
        .select_from(Order)
        .where(Order.status == "confirmed")
    ) or 0

    pending_orders = db.scalar(
        select(func.count())
        .select_from(Order)
        .where(Order.status == "pending")
    ) or 0

    cancelled_orders = db.scalar(
        select(func.count())
        .select_from(Order)
        .where(Order.status == "cancelled")
    ) or 0

    inventory_value = db.scalar(
        select(func.sum(Product.price * Product.stock))
        .where(Product.is_active.is_(True))
    ) or Decimal("0.00")

    total_stock = db.scalar(
        select(func.sum(Product.stock))
        .where(Product.is_active.is_(True))
    ) or 0

    return {
        "active_customers": active_customers,
        "active_products": active_products,
        "active_users": active_users,
        "total_sales": total_sales,
        "confirmed_orders": confirmed_orders,
        "pending_orders": pending_orders,
        "cancelled_orders": cancelled_orders,
        "inventory_value": inventory_value,
        "total_stock": total_stock,
    }


def get_low_stock(
    db: Session,
    threshold: int = 5,
    limit: int = 100,
):

    products = db.scalars(
        select(Product)
        .where(
            Product.is_active.is_(True),
            Product.stock <= threshold,
        )
        .order_by(Product.stock, Product.id)
        .limit(limit)
    ).all()

    return [
        {
            "id": product.id,
            "name": product.name,
            "stock": product.stock,
            "price": product.price,
        }
        for product in products
    ]


def get_top_products(
    db: Session,
    limit: int = 10,
):

    quantity = func.sum(
        OrderItem.quantity
    ).label("quantity_sold")

    revenue = func.sum(
        OrderItem.subtotal
    ).label("revenue")

    query = (
        select(
            Product.id,
            Product.name,
            quantity,
            revenue,
        )
        .join(
            OrderItem,
            OrderItem.product_id == Product.id,
        )
        .join(
            Order,
            Order.id == OrderItem.order_id,
        )
        .where(Order.status == "confirmed")
        .group_by(Product.id, Product.name)
        .order_by(quantity.desc(), Product.id)
        .limit(limit)
    )

    rows = db.execute(query).all()

    return [
        {
            "product_id": row.id,
            "name": row.name,
            "quantity_sold": row.quantity_sold,
            "revenue": row.revenue,
        }
        for row in rows
    ]
