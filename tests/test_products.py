
from decimal import Decimal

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
def product_data():
    return {
        "name": "Industrial Electric Motor",
        "description": "Three phase 5 HP motor",
        "price": "450000.00",
    }


@pytest.fixture
def user_factory(client, db, create_test_user):
    def create_user(role="user"):
        data = {
            "username": f"product_{role}",
            "email": f"product_{role}@example.com",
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
def created_product(
    client,
    auth_headers,
    product_data,
):
    response = client.post(
        "/products",
        json=product_data,
        headers=auth_headers,
    )

    assert response.status_code == 201

    return response.json()


@pytest.fixture
def stocked_product(
    client,
    admin_headers,
    product_data,
):
    response = client.post(
        "/products",
        json={
            **product_data,
            "stock": 10,
        },
        headers=admin_headers,
    )

    assert response.status_code == 201

    return response.json()


# ==================================================
# PRODUCT CREATION
# ==================================================


def test_create_product(
    client,
    auth_headers,
    product_data,
):
    response = client.post(
        "/products",
        json=product_data,
        headers=auth_headers,
    )

    assert response.status_code == 201

    data = response.json()

    assert data["name"] == product_data["name"]
    assert data["description"] == product_data["description"]

    assert Decimal(data["price"]) == Decimal("450000.00")

    assert data["stock"] == 0
    assert data["is_active"] is True
    assert "id" in data
    assert "created_at" in data


def test_product_persisted(
    db,
    created_product,
):
    product = db.get(
        Product,
        created_product["id"],
    )

    assert product is not None
    assert product.name == created_product["name"]
    assert product.stock == 0
    assert product.price == Decimal("450000.00")


def test_admin_create_initial_stock(
    db,
    stocked_product,
):
    assert stocked_product["stock"] == 10

    movement = db.scalars(
        select(StockMovement).where(
            StockMovement.product_id
            == stocked_product["id"]
        )
    ).one()

    assert movement.movement_type == "in"
    assert movement.quantity == 10
    assert movement.previous_stock == 0
    assert movement.new_stock == 10
    assert movement.order_id is None
    assert movement.reason == "Initial product stock"

    user = db.get(User, movement.user_id)

    assert user is not None
    assert user.role == "admin"


def test_zero_stock_creates_no_movement(
    db,
    created_product,
):
    movements = db.scalars(
        select(StockMovement).where(
            StockMovement.product_id
            == created_product["id"]
        )
    ).all()

    assert len(movements) == 0


@pytest.mark.security
def test_regular_user_cannot_set_initial_stock(
    client,
    db,
    auth_headers,
    product_data,
):
    response = client.post(
        "/products",
        json={
            **product_data,
            "stock": 10,
        },
        headers=auth_headers,
    )

    assert response.status_code == 403

    assert db.scalars(select(Product)).all() == []

    assert db.scalars(
        select(StockMovement)
    ).all() == []


# ==================================================
# VALIDATION
# ==================================================


@pytest.mark.parametrize(
    "invalid_data",
    [
        {"name": "A"},
        {"name": "A" * 201},
        {"price": "-100.00"},
        {"price": "100.123"},
        {"stock": -1},
        {"stock": 2147483648},
        {"description": "A" * 2001},
    ],
)
def test_invalid_product_data(
    client,
    admin_headers,
    product_data,
    invalid_data,
):
    response = client.post(
        "/products",
        json={
            **product_data,
            **invalid_data,
        },
        headers=admin_headers,
    )

    assert response.status_code == 422


def test_product_whitespace_normalization(
    client,
    auth_headers,
    product_data,
):
    response = client.post(
        "/products",
        json={
            **product_data,
            "name": "  Industrial Motor  ",
        },
        headers=auth_headers,
    )

    assert response.status_code == 201
    assert response.json()["name"] == "Industrial Motor"


# ==================================================
# PRODUCT LIST
# ==================================================


def test_list_products_empty(
    client,
    auth_headers,
):
    response = client.get(
        "/products",
        headers=auth_headers,
    )

    assert response.status_code == 200
    assert response.json()["total"] == 0
    assert response.json()["items"] == []


def test_list_products(
    client,
    auth_headers,
    created_product,
):
    response = client.get(
        "/products",
        headers=auth_headers,
    )

    assert response.status_code == 200

    data = response.json()

    assert data["total"] == 1
    assert len(data["items"]) == 1

    assert (
        data["items"][0]["id"]
        == created_product["id"]
    )


def test_product_pagination(
    client,
    auth_headers,
):
    for index in range(5):
        response = client.post(
            "/products",
            json={
                "name": f"Product {index}",
                "price": "1000.00",
            },
            headers=auth_headers,
        )

        assert response.status_code == 201

    response = client.get(
        "/products",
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
    assert len(data["items"]) == 2

    assert data["items"][0]["name"] == "Product 3"
    assert data["items"][1]["name"] == "Product 2"


@pytest.mark.parametrize(
    "search",
    [
        "industrial",
        "INDUSTRIAL",
        "Three phase",
    ],
)
def test_product_search(
    client,
    auth_headers,
    created_product,
    search,
):
    response = client.get(
        "/products",
        params={"search": search},
        headers=auth_headers,
    )

    assert response.status_code == 200

    data = response.json()

    assert data["total"] == 1

    assert (
        data["items"][0]["id"]
        == created_product["id"]
    )


def test_product_search_no_results(
    client,
    auth_headers,
    created_product,
):
    response = client.get(
        "/products",
        params={"search": "nonexistent"},
        headers=auth_headers,
    )

    assert response.status_code == 200
    assert response.json()["total"] == 0
    assert response.json()["items"] == []


def test_invalid_product_pagination(
    client,
    auth_headers,
):
    response = client.get(
        "/products",
        params={"limit": 101},
        headers=auth_headers,
    )

    assert response.status_code == 422


# ==================================================
# PRODUCT DETAILS
# ==================================================


def test_get_product_by_id(
    client,
    auth_headers,
    created_product,
):
    product_id = created_product["id"]

    response = client.get(
        f"/products/{product_id}",
        headers=auth_headers,
    )

    assert response.status_code == 200
    assert response.json()["id"] == product_id


def test_get_product_not_found(
    client,
    auth_headers,
):
    response = client.get(
        "/products/999999",
        headers=auth_headers,
    )

    assert response.status_code == 404


# ==================================================
# PRODUCT UPDATE
# ==================================================


def test_update_product_preserves_stock(
    client,
    db,
    auth_headers,
    stocked_product,
):
    product_id = stocked_product["id"]

    response = client.put(
        f"/products/{product_id}",
        json={
            "name": "Updated Electric Motor",
            "description": "Updated description",
            "price": "500000.00",
        },
        headers=auth_headers,
    )

    assert response.status_code == 200

    data = response.json()

    assert data["name"] == "Updated Electric Motor"
    assert data["description"] == "Updated description"
    assert Decimal(data["price"]) == Decimal("500000.00")
    assert data["stock"] == 10

    db.expire_all()

    product = db.get(Product, product_id)

    assert product.stock == 10
    assert product.price == Decimal("500000.00")

    movements = db.scalars(
        select(StockMovement).where(
            StockMovement.product_id == product_id
        )
    ).all()

    assert len(movements) == 1


@pytest.mark.security
def test_direct_stock_update_forbidden(
    client,
    db,
    admin_headers,
    stocked_product,
    product_data,
):
    product_id = stocked_product["id"]

    response = client.put(
        f"/products/{product_id}",
        json={
            **product_data,
            "stock": 500,
        },
        headers=admin_headers,
    )

    assert response.status_code == 422

    db.expire_all()

    product = db.get(Product, product_id)

    assert product.stock == 10

    movements = db.scalars(
        select(StockMovement).where(
            StockMovement.product_id == product_id
        )
    ).all()

    assert len(movements) == 1


def test_inactive_product_cannot_be_updated(
    client,
    admin_headers,
    created_product,
    product_data,
):
    product_id = created_product["id"]

    deleted = client.delete(
        f"/products/{product_id}",
        headers=admin_headers,
    )

    assert deleted.status_code == 204

    response = client.put(
        f"/products/{product_id}",
        json={
            **product_data,
            "name": "Inactive Product Update",
        },
        headers=admin_headers,
    )

    assert response.status_code == 409
    assert response.json()["detail"] == "Product is inactive"


# ==================================================
# PRODUCT DEACTIVATION
# ==================================================


def test_admin_deactivate_product(
    client,
    db,
    admin_headers,
    created_product,
):
    product_id = created_product["id"]

    response = client.delete(
        f"/products/{product_id}",
        headers=admin_headers,
    )

    assert response.status_code == 204
    assert response.content == b""

    db.expire_all()

    product = db.get(Product, product_id)

    assert product is not None
    assert product.is_active is False

    active_response = client.get(
        "/products",
        headers=admin_headers,
    )

    assert active_response.status_code == 200
    assert active_response.json()["total"] == 0

    all_response = client.get(
        "/products",
        params={"active_only": False},
        headers=admin_headers,
    )

    assert all_response.status_code == 200
    assert all_response.json()["total"] == 1

    assert (
        all_response.json()["items"][0]["is_active"]
        is False
    )


def test_product_with_stock_cannot_be_deactivated(
    client,
    db,
    admin_headers,
    stocked_product,
):
    product_id = stocked_product["id"]

    response = client.delete(
        f"/products/{product_id}",
        headers=admin_headers,
    )

    assert response.status_code == 409

    db.expire_all()

    product = db.get(Product, product_id)

    assert product is not None
    assert product.is_active is True
    assert product.stock == 10


# ==================================================
# SECURITY
# ==================================================


@pytest.mark.security
def test_regular_user_cannot_delete_product(
    client,
    db,
    auth_headers,
    created_product,
):
    product_id = created_product["id"]

    response = client.delete(
        f"/products/{product_id}",
        headers=auth_headers,
    )

    assert response.status_code == 403

    product = db.get(Product, product_id)

    assert product is not None
    assert product.is_active is True


@pytest.mark.security
def test_products_without_authentication(client):
    response = client.get("/products")

    assert response.status_code == 401
