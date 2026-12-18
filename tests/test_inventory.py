
import pytest
from sqlalchemy import select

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
            "username": f"inventory_{role}",
            "email": f"inventory_{role}@example.com",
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
def product_factory(client, admin_headers):
    def create_product(
        name="Industrial Electric Motor",
        stock=10,
    ):
        response = client.post(
            "/products",
            json={
                "name": name,
                "description": "Industrial equipment",
                "price": "100000.00",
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
def adjustment_data(product):
    return {
        "product_id": product["id"],
        "quantity": 5,
        "reason": "Supplier purchase",
    }


def get_stock(db, product_id):
    db.expire_all()

    product = db.get(Product, product_id)

    assert product is not None

    return product.stock


def get_movements(db, product_id):
    db.expire_all()

    return db.scalars(
        select(StockMovement)
        .where(
            StockMovement.product_id == product_id
        )
        .order_by(StockMovement.id)
    ).all()


# ==================================================
# STOCK ENTRY
# ==================================================


def test_stock_entry(
    client,
    admin_headers,
    adjustment_data,
):
    response = client.post(
        "/inventory/entry",
        json=adjustment_data,
        headers=admin_headers,
    )

    assert response.status_code == 201

    data = response.json()

    assert data["product_id"] == adjustment_data["product_id"]
    assert data["movement_type"] == "in"
    assert data["quantity"] == 5
    assert data["previous_stock"] == 10
    assert data["new_stock"] == 15
    assert data["reason"] == "Supplier purchase"
    assert data["order_id"] is None
    assert "created_at" in data


def test_stock_entry_persisted(
    client,
    db,
    admin_headers,
    product,
    adjustment_data,
):
    response = client.post(
        "/inventory/entry",
        json=adjustment_data,
        headers=admin_headers,
    )

    assert response.status_code == 201

    assert get_stock(db, product["id"]) == 15

    movements = get_movements(
        db, product["id"]
    )

    assert len(movements) == 2

    movement = movements[-1]

    assert movement.id == response.json()["id"]
    assert movement.movement_type == "in"
    assert movement.previous_stock == 10
    assert movement.new_stock == 15

    user = db.get(User, movement.user_id)

    assert user is not None
    assert user.role == "admin"


# ==================================================
# STOCK EXIT
# ==================================================


def test_stock_exit(
    client,
    admin_headers,
    product,
):
    response = client.post(
        "/inventory/exit",
        json={
            "product_id": product["id"],
            "quantity": 3,
            "reason": "Internal consumption",
        },
        headers=admin_headers,
    )

    assert response.status_code == 201

    data = response.json()

    assert data["movement_type"] == "out"
    assert data["quantity"] == 3
    assert data["previous_stock"] == 10
    assert data["new_stock"] == 7
    assert data["order_id"] is None


def test_stock_exit_persisted(
    client,
    db,
    admin_headers,
    product,
):
    response = client.post(
        "/inventory/exit",
        json={
            "product_id": product["id"],
            "quantity": 4,
            "reason": "Workshop consumption",
        },
        headers=admin_headers,
    )

    assert response.status_code == 201

    assert get_stock(db, product["id"]) == 6

    movements = get_movements(
        db, product["id"]
    )

    assert len(movements) == 2
    assert movements[-1].movement_type == "out"
    assert movements[-1].quantity == 4
    assert movements[-1].new_stock == 6


def test_stock_exit_to_zero(
    client,
    db,
    admin_headers,
    product,
):
    response = client.post(
        "/inventory/exit",
        json={
            "product_id": product["id"],
            "quantity": 10,
            "reason": "Complete stock consumption",
        },
        headers=admin_headers,
    )

    assert response.status_code == 201
    assert response.json()["new_stock"] == 0

    assert get_stock(db, product["id"]) == 0


def test_insufficient_stock_rollback(
    client,
    db,
    admin_headers,
    product,
):
    response = client.post(
        "/inventory/exit",
        json={
            "product_id": product["id"],
            "quantity": 20,
            "reason": "Internal consumption",
        },
        headers=admin_headers,
    )

    assert response.status_code == 409

    assert (
        response.json()["detail"]
        == "Insufficient stock"
    )

    assert get_stock(db, product["id"]) == 10

    movements = get_movements(
        db, product["id"]
    )

    assert len(movements) == 1


def test_stock_limit_exceeded(
    client,
    db,
    admin_headers,
    product_factory,
):
    product = product_factory(
        name="Maximum Stock Product",
        stock=2147483647,
    )

    response = client.post(
        "/inventory/entry",
        json={
            "product_id": product["id"],
            "quantity": 1,
            "reason": "Stock limit test",
        },
        headers=admin_headers,
    )

    assert response.status_code == 409

    assert (
        response.json()["detail"]
        == "Stock limit exceeded"
    )

    assert (
        get_stock(db, product["id"])
        == 2147483647
    )

    assert len(
        get_movements(db, product["id"])
    ) == 1


# ==================================================
# VALIDATION
# ==================================================


@pytest.mark.parametrize(
    "quantity",
    [0, -1, 1000001],
)
def test_invalid_stock_quantity(
    client,
    db,
    admin_headers,
    product,
    adjustment_data,
    quantity,
):
    response = client.post(
        "/inventory/entry",
        json={
            **adjustment_data,
            "quantity": quantity,
        },
        headers=admin_headers,
    )

    assert response.status_code == 422
    assert get_stock(db, product["id"]) == 10


@pytest.mark.parametrize(
    "reason",
    [
        "",
        "AB",
        "   ",
        "A" * 256,
    ],
)
def test_invalid_movement_reason(
    client,
    db,
    admin_headers,
    product,
    adjustment_data,
    reason,
):
    response = client.post(
        "/inventory/entry",
        json={
            **adjustment_data,
            "reason": reason,
        },
        headers=admin_headers,
    )

    assert response.status_code == 422

    assert get_stock(db, product["id"]) == 10

    assert len(
        get_movements(db, product["id"])
    ) == 1


def test_movement_reason_normalization(
    client,
    admin_headers,
    adjustment_data,
):
    response = client.post(
        "/inventory/entry",
        json={
            **adjustment_data,
            "reason": "  Supplier purchase  ",
        },
        headers=admin_headers,
    )

    assert response.status_code == 201

    assert (
        response.json()["reason"]
        == "Supplier purchase"
    )


def test_adjustment_product_not_found(
    client,
    admin_headers,
):
    response = client.post(
        "/inventory/entry",
        json={
            "product_id": 999999,
            "quantity": 5,
            "reason": "Supplier purchase",
        },
        headers=admin_headers,
    )

    assert response.status_code == 404


def test_inactive_product_cannot_be_adjusted(
    client,
    db,
    admin_headers,
    product_factory,
):
    product = product_factory(
        name="Inactive Product",
        stock=0,
    )

    response = client.delete(
        f"/products/{product['id']}",
        headers=admin_headers,
    )

    assert response.status_code == 204

    response = client.post(
        "/inventory/entry",
        json={
            "product_id": product["id"],
            "quantity": 5,
            "reason": "Supplier purchase",
        },
        headers=admin_headers,
    )

    assert response.status_code == 404

    assert get_stock(db, product["id"]) == 0

    assert get_movements(
        db, product["id"]
    ) == []


# ==================================================
# MOVEMENT HISTORY
# ==================================================


def test_list_movements_empty(
    client,
    admin_headers,
):
    response = client.get(
        "/inventory/movements",
        headers=admin_headers,
    )

    assert response.status_code == 200
    assert response.json()["total"] == 0
    assert response.json()["items"] == []


def test_list_movements(
    client,
    admin_headers,
    product,
):
    response = client.get(
        "/inventory/movements",
        headers=admin_headers,
    )

    assert response.status_code == 200

    data = response.json()

    assert data["total"] == 1

    movement = data["items"][0]

    assert movement["product_id"] == product["id"]
    assert movement["movement_type"] == "in"
    assert movement["quantity"] == 10
    assert movement["reason"] == "Initial product stock"


def test_filter_movements_by_product(
    client,
    admin_headers,
    product_factory,
):
    first = product_factory(
        name="First Product",
    )

    product_factory(
        name="Second Product",
    )

    response = client.get(
        "/inventory/movements",
        params={
            "product_id": first["id"],
        },
        headers=admin_headers,
    )

    assert response.status_code == 200

    data = response.json()

    assert data["total"] == 1

    assert (
        data["items"][0]["product_id"]
        == first["id"]
    )


def test_filter_movements_by_type(
    client,
    admin_headers,
    product,
):
    response = client.post(
        "/inventory/exit",
        json={
            "product_id": product["id"],
            "quantity": 2,
            "reason": "Internal consumption",
        },
        headers=admin_headers,
    )

    assert response.status_code == 201

    response = client.get(
        "/inventory/movements",
        params={
            "movement_type": "out",
        },
        headers=admin_headers,
    )

    assert response.status_code == 200

    data = response.json()

    assert data["total"] == 1
    assert data["items"][0]["movement_type"] == "out"


def test_product_movement_history(
    client,
    admin_headers,
    product,
    adjustment_data,
):
    response = client.post(
        "/inventory/entry",
        json=adjustment_data,
        headers=admin_headers,
    )

    assert response.status_code == 201

    response = client.get(
        f"/inventory/products/{product['id']}",
        headers=admin_headers,
    )

    assert response.status_code == 200

    data = response.json()

    assert data["total"] == 2

    assert data["items"][0]["new_stock"] == 15
    assert data["items"][1]["new_stock"] == 10


def test_product_history_not_found(
    client,
    admin_headers,
):
    response = client.get(
        "/inventory/products/999999",
        headers=admin_headers,
    )

    assert response.status_code == 404


def test_movement_pagination(
    client,
    admin_headers,
    adjustment_data,
):
    ids = []

    for index in range(5):
        response = client.post(
            "/inventory/entry",
            json={
                **adjustment_data,
                "reason": f"Supplier purchase {index}",
            },
            headers=admin_headers,
        )

        assert response.status_code == 201

        ids.append(response.json()["id"])

    response = client.get(
        "/inventory/movements",
        params={
            "offset": 1,
            "limit": 2,
        },
        headers=admin_headers,
    )

    assert response.status_code == 200

    data = response.json()

    assert data["total"] == 6
    assert data["offset"] == 1
    assert data["limit"] == 2

    assert [
        item["id"] for item in data["items"]
    ] == [ids[3], ids[2]]


def test_invalid_movement_pagination(
    client,
    admin_headers,
):
    response = client.get(
        "/inventory/movements",
        params={"limit": 101},
        headers=admin_headers,
    )

    assert response.status_code == 422


# ==================================================
# SECURITY
# ==================================================


@pytest.mark.security
@pytest.mark.parametrize(
    "endpoint",
    ["/inventory/entry", "/inventory/exit"],
)
def test_regular_user_cannot_adjust_stock(
    client,
    db,
    auth_headers,
    product,
    adjustment_data,
    endpoint,
):
    response = client.post(
        endpoint,
        json=adjustment_data,
        headers=auth_headers,
    )

    assert response.status_code == 403

    assert get_stock(db, product["id"]) == 10

    assert len(
        get_movements(db, product["id"])
    ) == 1


@pytest.mark.security
def test_regular_user_cannot_list_movements(
    client,
    auth_headers,
):
    response = client.get(
        "/inventory/movements",
        headers=auth_headers,
    )

    assert response.status_code == 403


@pytest.mark.security
def test_inventory_without_authentication(
    client,
):
    response = client.get(
        "/inventory/movements",
    )

    assert response.status_code == 401


# ==================================================
# INVENTORY CONSISTENCY
# ==================================================


def test_complete_stock_movement_chain(
    client,
    db,
    admin_headers,
    product,
):
    operations = [
        ("entry", 5, "Supplier purchase"),
        ("exit", 3, "Internal consumption"),
        ("entry", 8, "New merchandise"),
        ("exit", 4, "Workshop consumption"),
    ]

    for endpoint, quantity, reason in operations:
        response = client.post(
            f"/inventory/{endpoint}",
            json={
                "product_id": product["id"],
                "quantity": quantity,
                "reason": reason,
            },
            headers=admin_headers,
        )

        assert response.status_code == 201

    assert get_stock(db, product["id"]) == 16

    movements = get_movements(
        db, product["id"]
    )

    assert len(movements) == 5

    expected_stock = 0

    for movement in movements:
        assert movement.previous_stock == expected_stock

        if movement.movement_type == "in":
            expected_stock += movement.quantity
        else:
            expected_stock -= movement.quantity

        assert movement.new_stock == expected_stock
        assert movement.new_stock >= 0

    assert expected_stock == 16

    assert (
        expected_stock
        == get_stock(db, product["id"])
    )
