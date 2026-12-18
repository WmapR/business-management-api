
from concurrent.futures import ThreadPoolExecutor
from threading import Barrier
from decimal import Decimal

import pytest

from fastapi import HTTPException
from sqlalchemy import select, text

from app.database import SessionLocal

from app.models.customer import Customer
from app.models.product import Product
from app.models.order import Order
from app.models.stock_movement import StockMovement
from app.models.user import User

from app.schemas.order import OrderCreate
from app.schemas.inventory import StockAdjustment

from app.core.security import hash_password

from app.services.order_service import (
    create_order,
    confirm_order,
    cancel_order,
)

from app.services.inventory_service import adjust_stock
from app.services.product_service import deactivate_product
from app.services.customer_service import deactivate_customer
from app.services.user_service import update_status


pytestmark = pytest.mark.integration


# ==================================================
# FIXTURES
# ==================================================


@pytest.fixture
def scenario(db):

    admin = User(
        username="concurrent_admin",
        email="concurrent_admin@example.com",
        hashed_password=hash_password("TestPassword123!"),
        role="admin",
        is_active=True,
    )

    second_admin = User(
        username="second_admin",
        email="second_admin@example.com",
        hashed_password=hash_password("TestPassword123!"),
        role="admin",
        is_active=True,
    )

    customer = Customer(
        name="Concurrency Customer",
        email="concurrency@example.com",
        is_active=True,
    )

    product = Product(
        name="Concurrency Product",
        price=Decimal("100000.00"),
        stock=10,
        is_active=True,
    )

    db.add_all([
        admin,
        second_admin,
        customer,
        product,
    ])

    db.flush()

    db.add(
        StockMovement(
            product_id=product.id,
            user_id=admin.id,
            movement_type="in",
            quantity=10,
            previous_stock=0,
            new_stock=10,
            reason="Initial test stock",
        )
    )

    db.commit()

    return {
        "user_id": admin.id,
        "second_user_id": second_admin.id,
        "customer_id": customer.id,
        "product_id": product.id,
    }


# ==================================================
# HELPERS
# ==================================================


def run_parallel(*operations):

    barrier = Barrier(len(operations))

    def worker(operation):

        with SessionLocal() as session:

            session.execute(
                text("SET LOCAL lock_timeout = '10s'")
            )

            session.execute(
                text("SET LOCAL statement_timeout = '15s'")
            )

            try:
                barrier.wait(timeout=15)

                operation(session)

                return 200

            except HTTPException as exc:
                session.rollback()
                return exc.status_code

            except Exception:
                session.rollback()
                raise

    with ThreadPoolExecutor(
        max_workers=len(operations)
    ) as executor:

        futures = [
            executor.submit(worker, operation)
            for operation in operations
        ]

        return [
            future.result(timeout=30)
            for future in futures
        ]


def make_order(db, scenario, quantity):

    data = OrderCreate(
        customer_id=scenario["customer_id"],
        items=[
            {
                "product_id": scenario["product_id"],
                "quantity": quantity,
            }
        ],
    )

    result = create_order(
        db,
        data,
        scenario["user_id"],
    )

    return result["id"]


def get_stock(db, product_id):

    db.expire_all()

    return db.get(
        Product, product_id
    ).stock


def get_order_movements(db, order_id):

    db.expire_all()

    return db.scalars(
        select(StockMovement)
        .where(
            StockMovement.order_id == order_id
        )
        .order_by(StockMovement.id)
    ).all()


def assert_stock_chain(db, product_id, final_stock):

    db.expire_all()

    movements = db.scalars(
        select(StockMovement)
        .where(
            StockMovement.product_id == product_id
        )
        .order_by(StockMovement.id)
    ).all()

    assert movements

    stock = 0

    for movement in movements:

        assert movement.previous_stock == stock

        if movement.movement_type == "in":
            stock += movement.quantity

        else:
            assert movement.movement_type == "out"
            stock -= movement.quantity

        assert stock >= 0
        assert movement.new_stock == stock

    assert stock == final_stock
    assert get_stock(db, product_id) == final_stock


# ==================================================
# CONCURRENT ORDERS
# ==================================================


def test_two_orders_compete_for_stock(db, scenario):

    first = make_order(db, scenario, 7)
    second = make_order(db, scenario, 7)

    results = run_parallel(
        lambda session: confirm_order(
            session, first, scenario["user_id"]
        ),
        lambda session: confirm_order(
            session, second, scenario["second_user_id"]
        ),
    )

    assert sorted(results) == [200, 409]

    db.expire_all()

    statuses = [
        db.get(Order, first).status,
        db.get(Order, second).status,
    ]

    assert sorted(statuses) == [
        "confirmed",
        "pending",
    ]

    assert_stock_chain(
        db, scenario["product_id"], 3
    )

    movements = (
        get_order_movements(db, first)
        + get_order_movements(db, second)
    )

    assert len(movements) == 1
    assert movements[0].quantity == 7


def test_concurrent_confirmation_same_order(
    db, scenario
):

    order_id = make_order(db, scenario, 4)

    results = run_parallel(
        lambda session: confirm_order(
            session, order_id, scenario["user_id"]
        ),
        lambda session: confirm_order(
            session, order_id, scenario["second_user_id"]
        ),
    )

    assert sorted(results) == [200, 409]

    assert_stock_chain(
        db, scenario["product_id"], 6
    )

    assert len(
        get_order_movements(db, order_id)
    ) == 1

    assert db.get(Order, order_id).status == "confirmed"


def test_concurrent_cancellation_same_order(
    db, scenario
):

    order_id = make_order(db, scenario, 4)

    confirm_order(
        db, order_id, scenario["user_id"]
    )

    results = run_parallel(
        lambda session: cancel_order(
            session, order_id, scenario["user_id"]
        ),
        lambda session: cancel_order(
            session, order_id, scenario["second_user_id"]
        ),
    )

    assert sorted(results) == [200, 409]

    assert_stock_chain(
        db, scenario["product_id"], 10
    )

    movements = get_order_movements(
        db, order_id
    )

    assert len(movements) == 2

    assert [
        movement.movement_type
        for movement in movements
    ] == ["out", "in"]

    assert db.get(Order, order_id).status == "cancelled"


def test_two_orders_with_sufficient_stock(
    db, scenario
):

    first = make_order(db, scenario, 3)
    second = make_order(db, scenario, 4)

    results = run_parallel(
        lambda session: confirm_order(
            session, first, scenario["user_id"]
        ),
        lambda session: confirm_order(
            session, second, scenario["second_user_id"]
        ),
    )

    assert results == [200, 200]

    assert_stock_chain(
        db, scenario["product_id"], 3
    )

    assert db.get(Order, first).status == "confirmed"
    assert db.get(Order, second).status == "confirmed"


# ==================================================
# BUSINESS RULES
# ==================================================


def test_cannot_confirm_inactive_customer(
    db, scenario
):

    order_id = make_order(db, scenario, 2)

    customer = db.get(
        Customer, scenario["customer_id"]
    )

    deactivate_customer(db, customer)

    with pytest.raises(HTTPException) as error:

        confirm_order(
            db, order_id, scenario["user_id"]
        )

    assert error.value.status_code == 409
    assert error.value.detail == "Customer unavailable"

    assert get_stock(
        db, scenario["product_id"]
    ) == 10

    assert db.get(Order, order_id).status == "pending"

    assert get_order_movements(db, order_id) == []


def test_cannot_deactivate_product_with_confirmed_order(
    db, scenario
):

    order_id = make_order(db, scenario, 10)

    confirm_order(
        db, order_id, scenario["user_id"]
    )

    product = db.get(
        Product, scenario["product_id"]
    )

    assert product.stock == 0

    with pytest.raises(HTTPException) as error:

        deactivate_product(db, product)

    assert error.value.status_code == 409

    db.expire_all()

    product = db.get(
        Product, scenario["product_id"]
    )

    assert product.is_active is True
    assert product.stock == 0


def test_cannot_cancel_with_inactive_product(
    db, scenario
):

    order_id = make_order(db, scenario, 10)

    confirm_order(
        db, order_id, scenario["user_id"]
    )

    # Simulate inconsistent historical data.
    product = db.get(
        Product, scenario["product_id"]
    )

    product.is_active = False

    db.commit()

    with pytest.raises(HTTPException) as error:

        cancel_order(
            db, order_id, scenario["user_id"]
        )

    assert error.value.status_code == 409
    assert error.value.detail == "Product unavailable"

    assert get_stock(
        db, scenario["product_id"]
    ) == 0

    assert db.get(Order, order_id).status == "confirmed"

    assert len(
        get_order_movements(db, order_id)
    ) == 1


def test_deactivation_after_order_cancellation(
    db, scenario
):

    order_id = make_order(db, scenario, 10)

    confirm_order(
        db, order_id, scenario["user_id"]
    )

    cancel_order(
        db, order_id, scenario["user_id"]
    )

    adjust_stock(
        db,
        StockAdjustment(
            product_id=scenario["product_id"],
            quantity=10,
            reason="Remove remaining inventory",
        ),
        scenario["user_id"],
        "out",
    )

    product = db.get(
        Product, scenario["product_id"]
    )

    deactivate_product(db, product)

    db.expire_all()

    product = db.get(
        Product, scenario["product_id"]
    )

    assert product.stock == 0
    assert product.is_active is False


# ==================================================
# CONCURRENT INVENTORY
# ==================================================


def test_concurrent_inventory_entries(
    db, scenario
):

    data = StockAdjustment(
        product_id=scenario["product_id"],
        quantity=5,
        reason="Concurrent inventory entry",
    )

    results = run_parallel(
        lambda session: adjust_stock(
            session, data, scenario["user_id"], "in"
        ),
        lambda session: adjust_stock(
            session, data, scenario["second_user_id"], "in"
        ),
    )

    assert results == [200, 200]

    assert_stock_chain(
        db, scenario["product_id"], 20
    )


def test_concurrent_inventory_exits(
    db, scenario
):

    data = StockAdjustment(
        product_id=scenario["product_id"],
        quantity=7,
        reason="Concurrent inventory exit",
    )

    results = run_parallel(
        lambda session: adjust_stock(
            session, data, scenario["user_id"], "out"
        ),
        lambda session: adjust_stock(
            session, data, scenario["second_user_id"], "out"
        ),
    )

    assert sorted(results) == [200, 409]

    assert_stock_chain(
        db, scenario["product_id"], 3
    )


def test_concurrent_entry_and_exit(
    db, scenario
):

    entry = StockAdjustment(
        product_id=scenario["product_id"],
        quantity=5,
        reason="Inventory entry",
    )

    exit_data = StockAdjustment(
        product_id=scenario["product_id"],
        quantity=4,
        reason="Inventory exit",
    )

    results = run_parallel(
        lambda session: adjust_stock(
            session, entry, scenario["user_id"], "in"
        ),
        lambda session: adjust_stock(
            session, exit_data, scenario["second_user_id"], "out"
        ),
    )

    assert results == [200, 200]

    assert_stock_chain(
        db, scenario["product_id"], 11
    )


def test_order_and_inventory_compete_for_stock(
    db, scenario
):

    order_id = make_order(db, scenario, 7)

    adjustment = StockAdjustment(
        product_id=scenario["product_id"],
        quantity=7,
        reason="Concurrent manual exit",
    )

    results = run_parallel(
        lambda session: confirm_order(
            session, order_id, scenario["user_id"]
        ),
        lambda session: adjust_stock(
            session,
            adjustment,
            scenario["second_user_id"],
            "out",
        ),
    )

    assert sorted(results) == [200, 409]

    assert_stock_chain(
        db, scenario["product_id"], 3
    )


# ==================================================
# CONCURRENT ADMINISTRATION
# ==================================================


def test_concurrent_admin_deactivation(
    db, scenario
):

    first = scenario["user_id"]
    second = scenario["second_user_id"]

    results = run_parallel(
        lambda session: update_status(
            session,
            user_id=first,
            is_active=False,
            actor_id=first,
        ),
        lambda session: update_status(
            session,
            user_id=second,
            is_active=False,
            actor_id=second,
        ),
    )

    assert sorted(results) == [200, 409]

    db.expire_all()

    active_admins = db.scalars(
        select(User).where(
            User.role == "admin",
            User.is_active.is_(True),
        )
    ).all()

    assert len(active_admins) == 1
