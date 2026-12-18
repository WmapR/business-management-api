
from decimal import Decimal

import pytest
from sqlalchemy import select

from app.models.order import Order
from app.models.order_item import OrderItem
from app.models.product import Product
from app.models.stock_movement import StockMovement
from app.models.user import User


pytestmark = pytest.mark.integration


# ==================================================
# FIXTURES
# ==================================================


@pytest.fixture
def user_factory(client, db, create_test_user):
    def create_user(role="user"):
        data = {
            "username": f"order_{role}",
            "email": f"order_{role}@example.com",
            "password": "TestPassword2026!",
        }

        test_user = create_test_user(**data)

        user_id = test_user.id

        if role == "admin":
            user = db.get(User, user_id)
            user.role = "admin"
            db.commit()

        login = client.post(
            "/auth/login",
            data={
                "username": data["username"],
                "password": data["password"],
            },
        )

        assert login.status_code == 200

        return {
            "Authorization": (
                f"Bearer {login.json()['access_token']}"
            )
        }

    return create_user


@pytest.fixture
def auth_headers(user_factory):
    return user_factory("user")


@pytest.fixture
def admin_headers(user_factory):
    return user_factory("admin")


@pytest.fixture
def customer(client, auth_headers):
    response = client.post(
        "/customers",
        json={
            "name": "Industrial Customer",
            "email": "customer@example.com",
        },
        headers=auth_headers,
    )

    assert response.status_code == 201

    return response.json()


@pytest.fixture
def product_factory(client, admin_headers):
    def create_product(
        name="Electric Motor",
        price="100000.00",
        stock=10,
    ):
        response = client.post(
            "/products",
            json={
                "name": name,
                "price": price,
                "stock": stock,
            },
            headers=admin_headers,
        )

        assert response.status_code == 201

        return response.json()

    return create_product


@pytest.fixture
def product(product_factory):
    return product_factory()


@pytest.fixture
def order_data(customer, product):
    return {
        "customer_id": customer["id"],
        "items": [
            {
                "product_id": product["id"],
                "quantity": 2,
            }
        ],
    }


@pytest.fixture
def created_order(
    client,
    auth_headers,
    order_data,
):
    response = client.post(
        "/orders",
        json=order_data,
        headers=auth_headers,
    )

    assert response.status_code == 201

    return response.json()


@pytest.fixture
def confirmed_order(
    client,
    auth_headers,
    created_order,
):
    response = client.post(
        f"/orders/{created_order['id']}/confirm",
        headers=auth_headers,
    )

    assert response.status_code == 200

    return response.json()


def get_order_movements(db, order_id):
    return db.scalars(
        select(StockMovement)
        .where(StockMovement.order_id == order_id)
        .order_by(StockMovement.id)
    ).all()


# ==================================================
# ORDER CREATION
# ==================================================


def test_create_order(
    client,
    auth_headers,
    order_data,
):
    response = client.post(
        "/orders",
        json=order_data,
        headers=auth_headers,
    )

    assert response.status_code == 201

    data = response.json()

    assert data["status"] == "pending"
    assert data["customer_id"] == order_data["customer_id"]
    assert Decimal(data["total"]) == Decimal("200000.00")
    assert len(data["items"]) == 1
    assert data["confirmed_at"] is None
    assert data["cancelled_at"] is None


def test_order_persisted(db, created_order):
    order = db.get(Order, created_order["id"])

    assert order is not None
    assert order.status == "pending"
    assert order.total == Decimal("200000.00")

    items = db.scalars(
        select(OrderItem).where(
            OrderItem.order_id == order.id
        )
    ).all()

    assert len(items) == 1
    assert items[0].quantity == 2
    assert items[0].unit_price == Decimal("100000.00")
    assert items[0].subtotal == Decimal("200000.00")


def test_pending_order_does_not_change_stock(
    db,
    product,
    created_order,
):
    stored_product = db.get(
        Product,
        product["id"],
    )

    assert stored_product.stock == 10

    assert get_order_movements(
        db, created_order["id"]
    ) == []


def test_order_multiple_products(
    client,
    auth_headers,
    customer,
    product_factory,
):
    motor = product_factory(
        name="Electric Motor",
        price="100000.00",
        stock=10,
    )

    bearing = product_factory(
        name="Industrial Bearing",
        price="25000.00",
        stock=20,
    )

    response = client.post(
        "/orders",
        json={
            "customer_id": customer["id"],
            "items": [
                {
                    "product_id": motor["id"],
                    "quantity": 2,
                },
                {
                    "product_id": bearing["id"],
                    "quantity": 4,
                },
            ],
        },
        headers=auth_headers,
    )

    assert response.status_code == 201

    data = response.json()

    assert len(data["items"]) == 2
    assert Decimal(data["total"]) == Decimal("300000.00")


def test_order_preserves_historical_price(
    client,
    auth_headers,
    product,
    created_order,
):
    response = client.put(
        f"/products/{product['id']}",
        json={
            "name": product["name"],
            "price": "150000.00",
        },
        headers=auth_headers,
    )

    assert response.status_code == 200

    response = client.post(
        f"/orders/{created_order['id']}/confirm",
        headers=auth_headers,
    )

    assert response.status_code == 200

    data = response.json()

    assert Decimal(data["total"]) == Decimal("200000.00")

    assert Decimal(
        data["items"][0]["unit_price"]
    ) == Decimal("100000.00")


# ==================================================
# VALIDATION
# ==================================================


def test_order_customer_not_found(
    client,
    auth_headers,
    order_data,
):
    response = client.post(
        "/orders",
        json={
            **order_data,
            "customer_id": 999999,
        },
        headers=auth_headers,
    )

    assert response.status_code == 404


def test_order_inactive_customer(
    client,
    auth_headers,
    admin_headers,
    customer,
    order_data,
):
    response = client.delete(
        f"/customers/{customer['id']}",
        headers=admin_headers,
    )

    assert response.status_code == 204

    response = client.post(
        "/orders",
        json=order_data,
        headers=auth_headers,
    )

    assert response.status_code == 404


def test_order_product_not_found_rollback(
    client,
    db,
    auth_headers,
    order_data,
):
    response = client.post(
        "/orders",
        json={
            **order_data,
            "items": [
                *order_data["items"],
                {
                    "product_id": 999999,
                    "quantity": 1,
                },
            ],
        },
        headers=auth_headers,
    )

    assert response.status_code == 404

    assert db.scalars(select(Order)).all() == []
    assert db.scalars(select(OrderItem)).all() == []


def test_order_inactive_product(
    client,
    auth_headers,
    admin_headers,
    customer,
    product_factory,
):
    inactive = product_factory(
        name="Inactive Product",
        stock=0,
    )

    response = client.delete(
        f"/products/{inactive['id']}",
        headers=admin_headers,
    )

    assert response.status_code == 204

    response = client.post(
        "/orders",
        json={
            "customer_id": customer["id"],
            "items": [
                {
                    "product_id": inactive["id"],
                    "quantity": 1,
                }
            ],
        },
        headers=auth_headers,
    )

    assert response.status_code == 404


def test_order_duplicate_products(
    client,
    db,
    auth_headers,
    order_data,
):
    item = order_data["items"][0]

    response = client.post(
        "/orders",
        json={
            **order_data,
            "items": [item, item],
        },
        headers=auth_headers,
    )

    assert response.status_code == 422
    assert db.scalars(select(Order)).all() == []


@pytest.mark.parametrize(
    "quantity",
    [0, -1, 100001],
)
def test_invalid_order_quantity(
    client,
    auth_headers,
    order_data,
    quantity,
):
    response = client.post(
        "/orders",
        json={
            **order_data,
            "items": [
                {
                    **order_data["items"][0],
                    "quantity": quantity,
                }
            ],
        },
        headers=auth_headers,
    )

    assert response.status_code == 422


def test_order_empty_items(
    client,
    auth_headers,
    order_data,
):
    response = client.post(
        "/orders",
        json={
            **order_data,
            "items": [],
        },
        headers=auth_headers,
    )

    assert response.status_code == 422


# ==================================================
# ORDER LIST AND DETAILS
# ==================================================


def test_list_orders_empty(
    client,
    auth_headers,
):
    response = client.get(
        "/orders",
        headers=auth_headers,
    )

    assert response.status_code == 200
    assert response.json()["total"] == 0
    assert response.json()["items"] == []


def test_get_order_by_id(
    client,
    auth_headers,
    created_order,
):
    response = client.get(
        f"/orders/{created_order['id']}",
        headers=auth_headers,
    )

    assert response.status_code == 200
    assert response.json()["id"] == created_order["id"]


def test_order_not_found(
    client,
    auth_headers,
):
    response = client.get(
        "/orders/999999",
        headers=auth_headers,
    )

    assert response.status_code == 404


def test_order_status_filter(
    client,
    auth_headers,
    confirmed_order,
    order_data,
):
    response = client.post(
        "/orders",
        json=order_data,
        headers=auth_headers,
    )

    assert response.status_code == 201

    response = client.get(
        "/orders",
        params={"order_status": "confirmed"},
        headers=auth_headers,
    )

    assert response.status_code == 200

    data = response.json()

    assert data["total"] == 1
    assert data["items"][0]["status"] == "confirmed"


def test_order_pagination(
    client,
    auth_headers,
    order_data,
):
    ids = []

    for _ in range(5):
        response = client.post(
            "/orders",
            json=order_data,
            headers=auth_headers,
        )

        assert response.status_code == 201

        ids.append(response.json()["id"])

    response = client.get(
        "/orders",
        params={
            "offset": 1,
            "limit": 2,
        },
        headers=auth_headers,
    )

    assert response.status_code == 200

    data = response.json()

    assert data["total"] == 5
    assert data["offset"] == 1
    assert data["limit"] == 2

    assert [
        item["id"] for item in data["items"]
    ] == [ids[3], ids[2]]


# ==================================================
# ORDER CONFIRMATION
# ==================================================


def test_confirm_order(
    db,
    product,
    confirmed_order,
):
    assert confirmed_order["status"] == "confirmed"
    assert confirmed_order["confirmed_at"] is not None

    stored_product = db.get(
        Product,
        product["id"],
    )

    assert stored_product.stock == 8

    movements = get_order_movements(
        db, confirmed_order["id"]
    )

    assert len(movements) == 1

    movement = movements[0]

    assert movement.movement_type == "out"
    assert movement.quantity == 2
    assert movement.previous_stock == 10
    assert movement.new_stock == 8
    assert movement.reason == "Order confirmed"


def test_confirm_order_twice(
    client,
    db,
    auth_headers,
    product,
    confirmed_order,
):
    response = client.post(
        f"/orders/{confirmed_order['id']}/confirm",
        headers=auth_headers,
    )

    assert response.status_code == 409

    stored_product = db.get(
        Product,
        product["id"],
    )

    assert stored_product.stock == 8

    assert len(
        get_order_movements(
            db, confirmed_order["id"]
        )
    ) == 1


def test_confirm_insufficient_stock(
    client,
    db,
    auth_headers,
    product,
    order_data,
):
    response = client.post(
        "/orders",
        json={
            **order_data,
            "items": [
                {
                    "product_id": product["id"],
                    "quantity": 20,
                }
            ],
        },
        headers=auth_headers,
    )

    assert response.status_code == 201

    order_id = response.json()["id"]

    response = client.post(
        f"/orders/{order_id}/confirm",
        headers=auth_headers,
    )

    assert response.status_code == 409

    stored_product = db.get(
        Product,
        product["id"],
    )

    assert stored_product.stock == 10

    order = db.get(Order, order_id)

    assert order.status == "pending"
    assert order.confirmed_at is None
    assert get_order_movements(db, order_id) == []


def test_confirm_multiple_products_atomicity(
    client,
    db,
    auth_headers,
    customer,
    product_factory,
):
    first = product_factory(
        name="First Product",
        stock=10,
    )

    second = product_factory(
        name="Second Product",
        stock=1,
    )

    response = client.post(
        "/orders",
        json={
            "customer_id": customer["id"],
            "items": [
                {
                    "product_id": first["id"],
                    "quantity": 2,
                },
                {
                    "product_id": second["id"],
                    "quantity": 5,
                },
            ],
        },
        headers=auth_headers,
    )

    assert response.status_code == 201

    order_id = response.json()["id"]

    response = client.post(
        f"/orders/{order_id}/confirm",
        headers=auth_headers,
    )

    assert response.status_code == 409

    assert db.get(Product, first["id"]).stock == 10
    assert db.get(Product, second["id"]).stock == 1

    assert db.get(Order, order_id).status == "pending"

    assert get_order_movements(db, order_id) == []


def test_confirm_order_not_found(
    client,
    auth_headers,
):
    response = client.post(
        "/orders/999999/confirm",
        headers=auth_headers,
    )

    assert response.status_code == 404


# ==================================================
# ORDER CANCELLATION
# ==================================================


def test_cancel_pending_order(
    client,
    db,
    admin_headers,
    product,
    created_order,
):
    order_id = created_order["id"]

    response = client.post(
        f"/orders/{order_id}/cancel",
        headers=admin_headers,
    )

    assert response.status_code == 200

    data = response.json()

    assert data["status"] == "cancelled"
    assert data["cancelled_at"] is not None
    assert data["confirmed_at"] is None

    assert db.get(Product, product["id"]).stock == 10

    assert get_order_movements(db, order_id) == []


def test_cancel_confirmed_order_restores_stock(
    client,
    db,
    admin_headers,
    product,
    confirmed_order,
):
    order_id = confirmed_order["id"]

    response = client.post(
        f"/orders/{order_id}/cancel",
        headers=admin_headers,
    )

    assert response.status_code == 200

    data = response.json()

    assert data["status"] == "cancelled"
    assert data["confirmed_at"] is not None
    assert data["cancelled_at"] is not None

    assert db.get(Product, product["id"]).stock == 10

    movements = get_order_movements(db, order_id)

    assert len(movements) == 2

    assert movements[0].movement_type == "out"
    assert movements[1].movement_type == "in"

    restored = movements[1]

    assert restored.quantity == 2
    assert restored.previous_stock == 8
    assert restored.new_stock == 10
    assert restored.reason == "Order cancelled"


def test_cancel_order_twice(
    client,
    db,
    admin_headers,
    product,
    confirmed_order,
):
    order_id = confirmed_order["id"]

    first = client.post(
        f"/orders/{order_id}/cancel",
        headers=admin_headers,
    )

    assert first.status_code == 200

    second = client.post(
        f"/orders/{order_id}/cancel",
        headers=admin_headers,
    )

    assert second.status_code == 409

    assert db.get(Product, product["id"]).stock == 10

    assert len(
        get_order_movements(db, order_id)
    ) == 2


def test_cancelled_order_cannot_be_confirmed(
    client,
    db,
    auth_headers,
    admin_headers,
    product,
    created_order,
):
    order_id = created_order["id"]

    cancelled = client.post(
        f"/orders/{order_id}/cancel",
        headers=admin_headers,
    )

    assert cancelled.status_code == 200

    response = client.post(
        f"/orders/{order_id}/confirm",
        headers=auth_headers,
    )

    assert response.status_code == 409

    assert db.get(Product, product["id"]).stock == 10

    assert get_order_movements(db, order_id) == []


# ==================================================
# SECURITY
# ==================================================


@pytest.mark.security
def test_regular_user_cannot_cancel_order(
    client,
    db,
    auth_headers,
    product,
    confirmed_order,
):
    order_id = confirmed_order["id"]

    response = client.post(
        f"/orders/{order_id}/cancel",
        headers=auth_headers,
    )

    assert response.status_code == 403

    assert db.get(Order, order_id).status == "confirmed"

    assert db.get(Product, product["id"]).stock == 8


@pytest.mark.security
def test_orders_without_authentication(client):
    response = client.get("/orders")

    assert response.status_code == 401
