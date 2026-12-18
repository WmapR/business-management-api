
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
from app.schemas.customer import (
    CustomerCreate,
    CustomerList,
    CustomerResponse,
    CustomerUpdate,
)
from app.services import customer_service


router = APIRouter(
    prefix="/customers",
    tags=["Customers"],
)


@router.post(
    "",
    response_model=CustomerResponse,
    status_code=status.HTTP_201_CREATED,
)
def create_customer(
    data: CustomerCreate,
    db: Annotated[Session, Depends(get_db)],
    current_user: Annotated[
        User, Depends(get_current_user)
    ],
):

    return customer_service.create_customer(
        db, data
    )


@router.get(
    "",
    response_model=CustomerList,
)
def list_customers(
    db: Annotated[Session, Depends(get_db)],
    current_user: Annotated[
        User, Depends(get_current_user)
    ],
    offset: int = Query(default=0, ge=0),
    limit: int = Query(default=20, ge=1, le=100),
    search: str | None = Query(
        default=None, max_length=200
    ),
    active_only: bool = True,
):

    return customer_service.list_customers(
        db=db,
        offset=offset,
        limit=limit,
        search=search,
        active_only=active_only,
    )


@router.get(
    "/{customer_id}",
    response_model=CustomerResponse,
)
def get_customer(
    customer_id: int,
    db: Annotated[Session, Depends(get_db)],
    current_user: Annotated[
        User, Depends(get_current_user)
    ],
):

    customer = customer_service.get_customer(
        db, customer_id
    )

    if customer is None:
        raise HTTPException(
            status_code=404,
            detail="Customer not found",
        )

    return customer


@router.put(
    "/{customer_id}",
    response_model=CustomerResponse,
)
def update_customer(
    customer_id: int,
    data: CustomerUpdate,
    db: Annotated[Session, Depends(get_db)],
    current_user: Annotated[
        User, Depends(get_current_user)
    ],
):

    customer = customer_service.get_customer(
        db, customer_id
    )

    if customer is None:
        raise HTTPException(
            status_code=404,
            detail="Customer not found",
        )

    return customer_service.update_customer(
        db, customer, data
    )


@router.delete(
    "/{customer_id}",
    status_code=status.HTTP_204_NO_CONTENT,
)
def delete_customer(
    customer_id: int,
    db: Annotated[Session, Depends(get_db)],
    current_user: Annotated[
        User, Depends(require_admin)
    ],
):

    customer = customer_service.get_customer(
        db, customer_id
    )

    if customer is None:
        raise HTTPException(
            status_code=404,
            detail="Customer not found",
        )

    customer_service.deactivate_customer(
        db, customer
    )

    return Response(
        status_code=status.HTTP_204_NO_CONTENT
    )
