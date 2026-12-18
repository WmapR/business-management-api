from fastapi import HTTPException
from sqlalchemy import select, or_
from sqlalchemy.orm import Session

from app.models.product import Product
from app.models.order import Order
from app.models.order_item import OrderItem
from app.models.stock_movement import StockMovement

from app.schemas.product import (
    ProductCreate,
    ProductUpdate,
)


MAX_STOCK = 2147483647


# ==================================================
# CREAR PRODUCTO
# ==================================================

def create_product(
    db: Session,
    data: ProductCreate,
    user_id: int,
):

    try:

        product = Product(
            name=data.name,
            description=data.description,
            price=data.price,
            stock=data.stock,
            is_active=True,
        )

        db.add(product)
        db.flush()

        if data.stock > 0:

            movement = StockMovement(
                product_id=product.id,
                user_id=user_id,
                order_id=None,
                movement_type="in",
                quantity=data.stock,
                previous_stock=0,
                new_stock=data.stock,
                reason="Initial product stock",
            )

            db.add(movement)

        db.commit()
        db.refresh(product)

        return product

    except Exception:

        db.rollback()
        raise


# ==================================================
# OBTENER PRODUCTO POR ID
# ==================================================

def get_product(
    db: Session,
    product_id: int,
):

    return db.get(
        Product,
        product_id,
    )


# ==================================================
# LISTAR PRODUCTOS
# ==================================================

def list_products(
    db: Session,
    offset: int = 0,
    limit: int = 20,
    search: str | None = None,
    active_only: bool = True,
):

    query = db.query(Product)

    if active_only:

        query = query.filter(
            Product.is_active.is_(True)
        )

    if search and search.strip():

        search_value = f"%{search.strip()}%"

        query = query.filter(
            or_(
                Product.name.ilike(search_value),
                Product.description.ilike(search_value),
            )
        )

    total = query.count()

    products = (
        query
        .order_by(Product.id.desc())
        .offset(offset)
        .limit(limit)
        .all()
    )

    return {
        "total": total,
        "offset": offset,
        "limit": limit,
        "items": products,
    }


# ==================================================
# BLOQUEAR PRODUCTO
# ==================================================

def lock_product(
    db: Session,
    product_id: int,
):

    statement = (
        select(Product)
        .where(Product.id == product_id)
        .with_for_update()
        .execution_options(
            populate_existing=True
        )
    )

    product = db.execute(
        statement
    ).scalar_one_or_none()

    if product is None:

        raise HTTPException(
            status_code=404,
            detail="Product not found",
        )

    return product


# ==================================================
# ACTUALIZAR PRODUCTO
# ==================================================

def update_product(
    db: Session,
    product: Product,
    data: ProductUpdate,
):

    try:

        product = lock_product(
            db,
            product.id,
        )

        if not product.is_active:

            raise HTTPException(
                status_code=409,
                detail="Product is inactive",
            )

        product.name = data.name
        product.description = data.description
        product.price = data.price

        # El stock no puede modificarse
        # directamente desde este servicio.

        db.commit()
        db.refresh(product)

        return product

    except Exception:

        db.rollback()
        raise


# ==================================================
# DESACTIVAR PRODUCTO
# ==================================================

def deactivate_product(
    db: Session,
    product: Product,
):

    try:

        product = lock_product(
            db,
            product.id,
        )

        # Impedir la baja si existe stock.

        if product.stock > 0:

            raise HTTPException(
                status_code=409,
                detail=(
                    "Cannot deactivate a product "
                    "with available stock"
                ),
            )

        # Comprobar pedidos confirmados.

        confirmed_order = (
            db.query(OrderItem.id)
            .join(
                Order,
                Order.id == OrderItem.order_id,
            )
            .filter(
                OrderItem.product_id == product.id,
                Order.status == "confirmed",
            )
            .first()
        )

        if confirmed_order is not None:

            raise HTTPException(
                status_code=409,
                detail=(
                    "Cannot deactivate a product "
                    "with confirmed orders"
                ),
            )

        # Baja lógica.
        # Conservamos el historial del producto.

        product.is_active = False

        db.commit()
        db.refresh(product)

        return product

    except Exception:

        db.rollback()
        raise