
from decimal import Decimal

import pytest

from app.models.user import User


pytestmark = pytest.mark.integration


# ==================================================
# FIXTURES
# ==================================================


@pytest.fixture
def user_factory(client, db, create_test_user):
    def create_user(role="user", suffix="main"):
        username = f"dashboard_{role}_{suffix}"

        data = {
            "username": username,
            "email": f"{username}@example.com",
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
                "username": username,
                "password": data["password"],
            },
        )

        assert login.status_code == 200

        return {
            "id": user_id,
            "headers": {
                "Authorization": (
                    f"Bearer {login.json()['access_token']}"
                )
            },
        }

    return create_user


@pytest.fixture
def admin_headers(user_factory):
    return user_factory("admin")["headers"]


@pytest.fixture
def auth_headers(user_factory):
    return user_factory("user")["headers"]


@pytest.fixture
def customer_factory(client, admin_headers):
    def create_customer(name="Industrial Customer"):
        response = client.post(
            "/customers",
            json={"name": name},
            headers=admin_headers,
        )

        assert response.status_code == 201

        return response.json()

    return create_customer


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
def order_factory(
    client,
    admin_headers,
    customer_factory,
):
    customer = customer_factory()

    def create_order(items, order_status="pending"):
        response = client.post(
            "/orders",
            json={
                "customer_id": customer["id"],
                "items": items,
            },
            headers=admin_headers,
        )

        assert response.status_code == 201

        order = response.json()
        order_id = order["id"]

        if order_status in ("confirmed", "cancelled"):
            response = client.post(
                f"/orders/{order_id}/confirm",
                headers=admin_headers,
            )

            assert response.status_code == 200

            order = response.json()

        if order_status == "cancelled":
            response = client.post(
                f"/orders/{order_id}/cancel",
                headers=admin_headers,
            )

            assert response.status_code == 200

            order = response.json()

        return order

    return create_order


def get_summary(client, headers):
    response = client.get(
        "/dashboard/summary",
        headers=headers,
    )

    assert response.status_code == 200

    return response.json()


# ==================================================
# DASHBOARD SUMMARY
# ==================================================


def test_dashboard_empty_summary(
    client,
    admin_headers,
):
    data = get_summary(client, admin_headers)

    assert data["active_customers"] == 0
    assert data["active_products"] == 0
    assert data["active_users"] == 1

    assert Decimal(data["total_sales"]) == Decimal("0.00")

    assert data["confirmed_orders"] == 0
    assert data["pending_orders"] == 0
    assert data["cancelled_orders"] == 0

    assert Decimal(data["inventory_value"]) == Decimal("0.00")
    assert data["total_stock"] == 0


def test_dashboard_active_customers(
    client,
    admin_headers,
    customer_factory,
):
    customer_factory("Customer One")
    customer_factory("Customer Two")

    inactive = customer_factory("Inactive Customer")

    response = client.delete(
        f"/customers/{inactive['id']}",
        headers=admin_headers,
    )

    assert response.status_code == 204

    data = get_summary(client, admin_headers)

    assert data["active_customers"] == 2


def test_dashboard_active_products(
    client,
    admin_headers,
    product_factory,
):
    product_factory(name="Product One")
    product_factory(name="Product Two")

    inactive = product_factory(
        name="Inactive Product",
        stock=0,
    )

    response = client.delete(
        f"/products/{inactive['id']}",
        headers=admin_headers,
    )

    assert response.status_code == 204

    data = get_summary(client, admin_headers)

    assert data["active_products"] == 2


def test_dashboard_active_users(
    client,
    db,
    admin_headers,
    user_factory,
):
    user_factory("user", "active")

    inactive = user_factory("user", "inactive")

    user = db.get(User, inactive["id"])

    user.is_active = False

    db.commit()

    data = get_summary(client, admin_headers)

    assert data["active_users"] == 2


def test_dashboard_inventory_value(
    client,
    admin_headers,
    product_factory,
):
    product_factory(
        name="Electric Motor",
        price="100000.00",
        stock=10,
    )

    product_factory(
        name="Industrial Bearing",
        price="25000.00",
        stock=20,
    )

    data = get_summary(client, admin_headers)

    assert Decimal(
        data["inventory_value"]
    ) == Decimal("1500000.00")


def test_dashboard_total_stock(
    client,
    admin_headers,
    product_factory,
):
    product_factory(name="Product One", stock=10)
    product_factory(name="Product Two", stock=20)
    product_factory(name="Product Three", stock=5)

    data = get_summary(client, admin_headers)

    assert data["total_stock"] == 35


def test_dashboard_order_status_counts(
    client,
    admin_headers,
    product_factory,
    order_factory,
):
    product = product_factory(stock=30)

    items = [
        {
            "product_id": product["id"],
            "quantity": 2,
        }
    ]

    order_factory(items, "pending")
    order_factory(items, "confirmed")
    order_factory(items, "cancelled")

    data = get_summary(client, admin_headers)

    assert data["pending_orders"] == 1
    assert data["confirmed_orders"] == 1
    assert data["cancelled_orders"] == 1


def test_dashboard_sales_only_confirmed(
    client,
    admin_headers,
    product_factory,
    order_factory,
):
    product = product_factory(
        price="100000.00",
        stock=30,
    )

    order_factory(
        [
            {
                "product_id": product["id"],
                "quantity": 2,
            }
        ],
        "confirmed",
    )

    order_factory(
        [
            {
                "product_id": product["id"],
                "quantity": 3,
            }
        ],
        "pending",
    )

    order_factory(
        [
            {
                "product_id": product["id"],
                "quantity": 4,
            }
        ],
        "cancelled",
    )

    data = get_summary(client, admin_headers)

    assert Decimal(
        data["total_sales"]
    ) == Decimal("200000.00")


def test_dashboard_inventory_after_sale(
    client,
    admin_headers,
    product_factory,
    order_factory,
):
    product = product_factory(
        price="100000.00",
        stock=10,
    )

    order_factory(
        [
            {
                "product_id": product["id"],
                "quantity": 3,
            }
        ],
        "confirmed",
    )

    data = get_summary(client, admin_headers)

    assert data["total_stock"] == 7

    assert Decimal(
        data["inventory_value"]
    ) == Decimal("700000.00")

    assert Decimal(
        data["total_sales"]
    ) == Decimal("300000.00")


def test_dashboard_after_order_cancellation(
    client,
    admin_headers,
    product_factory,
    order_factory,
):
    product = product_factory(
        price="100000.00",
        stock=10,
    )

    order = order_factory(
        [
            {
                "product_id": product["id"],
                "quantity": 3,
            }
        ],
        "confirmed",
    )

    response = client.post(
        f"/orders/{order['id']}/cancel",
        headers=admin_headers,
    )

    assert response.status_code == 200

    data = get_summary(client, admin_headers)

    assert data["total_stock"] == 10
    assert data["confirmed_orders"] == 0
    assert data["cancelled_orders"] == 1

    assert Decimal(
        data["total_sales"]
    ) == Decimal("0.00")

    assert Decimal(
        data["inventory_value"]
    ) == Decimal("1000000.00")


# ==================================================
# LOW STOCK
# ==================================================


def test_low_stock_empty(
    client,
    admin_headers,
):
    response = client.get(
        "/dashboard/low-stock",
        headers=admin_headers,
    )

    assert response.status_code == 200
    assert response.json() == []


def test_low_stock_default_threshold(
    client,
    admin_headers,
    product_factory,
):
    product_factory(name="Zero Stock", stock=0)
    product_factory(name="Low Stock", stock=3)
    product_factory(name="Threshold Stock", stock=5)
    product_factory(name="Normal Stock", stock=10)

    response = client.get(
        "/dashboard/low-stock",
        headers=admin_headers,
    )

    assert response.status_code == 200

    assert [
        item["stock"]
        for item in response.json()
    ] == [0, 3, 5]


def test_low_stock_custom_threshold(
    client,
    admin_headers,
    product_factory,
):
    product_factory(name="Product One", stock=5)
    product_factory(name="Product Two", stock=10)
    product_factory(name="Product Three", stock=15)

    response = client.get(
        "/dashboard/low-stock",
        params={"threshold": 10},
        headers=admin_headers,
    )

    assert response.status_code == 200

    assert [
        item["stock"]
        for item in response.json()
    ] == [5, 10]


def test_low_stock_excludes_inactive_products(
    client,
    admin_headers,
    product_factory,
):
    active = product_factory(
        name="Active Product",
        stock=2,
    )

    inactive = product_factory(
        name="Inactive Product",
        stock=0,
    )

    response = client.delete(
        f"/products/{inactive['id']}",
        headers=admin_headers,
    )

    assert response.status_code == 204

    response = client.get(
        "/dashboard/low-stock",
        headers=admin_headers,
    )

    assert response.status_code == 200

    data = response.json()

    assert len(data) == 1
    assert data[0]["id"] == active["id"]


def test_low_stock_limit(
    client,
    admin_headers,
    product_factory,
):
    for stock in range(5):
        product_factory(
            name=f"Product {stock}",
            stock=stock,
        )

    response = client.get(
        "/dashboard/low-stock",
        params={
            "threshold": 5,
            "limit": 2,
        },
        headers=admin_headers,
    )

    assert response.status_code == 200

    data = response.json()

    assert len(data) == 2
    assert data[0]["stock"] == 0
    assert data[1]["stock"] == 1


def test_low_stock_invalid_threshold(
    client,
    admin_headers,
):
    response = client.get(
        "/dashboard/low-stock",
        params={"threshold": -1},
        headers=admin_headers,
    )

    assert response.status_code == 422


# ==================================================
# TOP PRODUCTS
# ==================================================


def test_top_products_empty(
    client,
    admin_headers,
):
    response = client.get(
        "/dashboard/top-products",
        headers=admin_headers,
    )

    assert response.status_code == 200
    assert response.json() == []


def test_top_products_ranking(
    client,
    admin_headers,
    product_factory,
    order_factory,
):
    motor = product_factory(
        name="Electric Motor",
        price="100000.00",
        stock=30,
    )

    bearing = product_factory(
        name="Industrial Bearing",
        price="25000.00",
        stock=30,
    )

    order_factory(
        [
            {
                "product_id": motor["id"],
                "quantity": 2,
            },
            {
                "product_id": bearing["id"],
                "quantity": 5,
            },
        ],
        "confirmed",
    )

    response = client.get(
        "/dashboard/top-products",
        headers=admin_headers,
    )

    assert response.status_code == 200

    data = response.json()

    assert len(data) == 2

    assert data[0]["product_id"] == bearing["id"]
    assert data[0]["quantity_sold"] == 5

    assert Decimal(
        data[0]["revenue"]
    ) == Decimal("125000.00")

    assert data[1]["product_id"] == motor["id"]
    assert data[1]["quantity_sold"] == 2

    assert Decimal(
        data[1]["revenue"]
    ) == Decimal("200000.00")


def test_top_products_aggregates_multiple_orders(
    client,
    admin_headers,
    product_factory,
    order_factory,
):
    product = product_factory(
        price="100000.00",
        stock=30,
    )

    for quantity in [2, 3, 4]:
        order_factory(
            [
                {
                    "product_id": product["id"],
                    "quantity": quantity,
                }
            ],
            "confirmed",
        )

    response = client.get(
        "/dashboard/top-products",
        headers=admin_headers,
    )

    assert response.status_code == 200

    data = response.json()

    assert len(data) == 1
    assert data[0]["quantity_sold"] == 9

    assert Decimal(
        data[0]["revenue"]
    ) == Decimal("900000.00")


def test_top_products_excludes_unconfirmed_orders(
    client,
    admin_headers,
    product_factory,
    order_factory,
):
    product = product_factory(stock=30)

    order_factory(
        [
            {
                "product_id": product["id"],
                "quantity": 2,
            }
        ],
        "confirmed",
    )

    order_factory(
        [
            {
                "product_id": product["id"],
                "quantity": 5,
            }
        ],
        "pending",
    )

    order_factory(
        [
            {
                "product_id": product["id"],
                "quantity": 4,
            }
        ],
        "cancelled",
    )

    response = client.get(
        "/dashboard/top-products",
        headers=admin_headers,
    )

    assert response.status_code == 200

    data = response.json()

    assert len(data) == 1
    assert data[0]["quantity_sold"] == 2

    assert Decimal(
        data[0]["revenue"]
    ) == Decimal("200000.00")


def test_top_products_limit(
    client,
    admin_headers,
    product_factory,
    order_factory,
):
    items = []

    for index in range(1, 4):
        product = product_factory(
            name=f"Product {index}",
            stock=20,
        )

        items.append(
            {
                "product_id": product["id"],
                "quantity": index,
            }
        )

    order_factory(items, "confirmed")

    response = client.get(
        "/dashboard/top-products",
        params={"limit": 2},
        headers=admin_headers,
    )

    assert response.status_code == 200

    data = response.json()

    assert len(data) == 2

    assert [
        item["quantity_sold"]
        for item in data
    ] == [3, 2]


# ==================================================
# SECURITY
# ==================================================


@pytest.mark.security
@pytest.mark.parametrize(
    "endpoint",
    [
        "/dashboard/summary",
        "/dashboard/low-stock",
        "/dashboard/top-products",
    ],
)
def test_regular_user_cannot_access_dashboard(
    client,
    auth_headers,
    endpoint,
):
    response = client.get(
        endpoint,
        headers=auth_headers,
    )

    assert response.status_code == 403


@pytest.mark.security
def test_dashboard_without_authentication(client):
    response = client.get(
        "/dashboard/summary",
    )

    assert response.status_code == 401
