
from fastapi import HTTPException
from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session

from app.models.customer import Customer
from app.schemas.customer import (
    CustomerCreate,
    CustomerUpdate,
)


def create_customer(
    db: Session,
    data: CustomerCreate,
) -> Customer:

    try:
        customer = Customer(**data.model_dump())

        db.add(customer)
        db.commit()
        db.refresh(customer)

        return customer

    except Exception:
        db.rollback()
        raise


def get_customer(
    db: Session,
    customer_id: int,
) -> Customer | None:

    return db.get(Customer, customer_id)


def lock_customer(
    db: Session,
    customer_id: int,
) -> Customer:

    customer = db.scalar(
        select(Customer)
        .where(Customer.id == customer_id)
        .with_for_update()
        .execution_options(populate_existing=True)
    )

    if customer is None:
        raise HTTPException(
            status_code=404,
            detail="Customer not found",
        )

    return customer


def list_customers(
    db: Session,
    offset: int = 0,
    limit: int = 20,
    search: str | None = None,
    active_only: bool = True,
):

    query = select(Customer)

    if active_only:
        query = query.where(
            Customer.is_active.is_(True)
        )

    if search:
        term = f"%{search}%"

        query = query.where(
            or_(
                Customer.name.ilike(term),
                Customer.email.ilike(term),
                Customer.phone.ilike(term),
            )
        )

    total = db.scalar(
        select(func.count()).select_from(
            query.subquery()
        )
    )

    customers = db.scalars(
        query.order_by(Customer.id.desc())
        .offset(offset)
        .limit(limit)
    ).all()

    return {
        "total": total,
        "offset": offset,
        "limit": limit,
        "items": customers,
    }


def update_customer(
    db: Session,
    customer: Customer,
    data: CustomerUpdate,
) -> Customer:

    try:
        customer = lock_customer(
            db, customer.id
        )

        for field, value in data.model_dump().items():
            setattr(customer, field, value)

        db.commit()
        db.refresh(customer)

        return customer

    except Exception:
        db.rollback()
        raise


def deactivate_customer(
    db: Session,
    customer: Customer,
) -> None:

    try:
        customer = lock_customer(
            db, customer.id
        )

        customer.is_active = False

        db.commit()

    except Exception:
        db.rollback()
        raise
