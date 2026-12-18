from typing import Annotated

from fastapi import (
    APIRouter,
    Depends,
    HTTPException,
    Query,
    Response,
    status,
)

from sqlalchemy.orm import Session

from app.core.dependencies import (
    get_current_user,
    require_admin,
)

from app.database import get_db
from app.models.user import User

from app.schemas.product import (
    ProductCreate,
    ProductUpdate,
    ProductResponse,
    ProductList,
)

from app.services import product_service


router = APIRouter(
    prefix="/products",
    tags=["Products"],
)


@router.post(
    "",
    response_model=ProductResponse,
    status_code=status.HTTP_201_CREATED,
)
def create_product(
    data: ProductCreate,
    db: Annotated[Session, Depends(get_db)],
    current_user: Annotated[
        User, Depends(get_current_user)
    ],
):

    if data.stock > 0 and current_user.role != "admin":
        raise HTTPException(
            status_code=403,
            detail=(
                "Only administrators can "
                "register initial stock"
            ),
        )

    return product_service.create_product(
        db=db,
        data=data,
        user_id=current_user.id,
    )


@router.get(
    "",
    response_model=ProductList,
)
def list_products(
    db: Annotated[Session, Depends(get_db)],
    current_user: Annotated[
        User, Depends(get_current_user)
    ],
    offset: int = Query(default=0, ge=0),
    limit: int = Query(default=20, ge=1, le=100),
    search: str | None = Query(
        default=None,
        max_length=200,
    ),
    active_only: bool = True,
):

    return product_service.list_products(
        db=db,
        offset=offset,
        limit=limit,
        search=search,
        active_only=active_only,
    )


@router.get(
    "/{product_id}",
    response_model=ProductResponse,
)
def get_product(
    product_id: int,
    db: Annotated[Session, Depends(get_db)],
    current_user: Annotated[
        User, Depends(get_current_user)
    ],
):

    product = product_service.get_product(
        db, product_id
    )

    if product is None:
        raise HTTPException(
            status_code=404,
            detail="Product not found",
        )

    return product


@router.put(
    "/{product_id}",
    response_model=ProductResponse,
)
def update_product(
    product_id: int,
    data: ProductUpdate,
    db: Annotated[Session, Depends(get_db)],
    current_user: Annotated[
        User, Depends(get_current_user)
    ],
):

    product = product_service.get_product(
        db, product_id
    )

    if product is None:
        raise HTTPException(
            status_code=404,
            detail="Product not found",
        )

    return product_service.update_product(
        db, product, data
    )


@router.delete(
    "/{product_id}",
    status_code=status.HTTP_204_NO_CONTENT,
)
def delete_product(
    product_id: int,
    db: Annotated[Session, Depends(get_db)],
    current_user: Annotated[
        User, Depends(require_admin)
    ],
):

    product = product_service.get_product(
        db, product_id
    )

    if product is None:
        raise HTTPException(
            status_code=404,
            detail="Product not found",
        )

    product_service.deactivate_product(
        db, product
    )

    return Response(
        status_code=status.HTTP_204_NO_CONTENT
    )