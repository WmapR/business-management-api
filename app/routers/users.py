
from typing import Annotated

from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from app.core.dependencies import (
    get_current_user,
    require_admin,
)
from app.database import get_db
from app.models.user import User
from app.schemas.user import (
    UserResponse,
    UserList,
    UserRoleUpdate,
    UserStatusUpdate,
    PasswordChange,
)
from app.services import user_service


router = APIRouter(
    prefix="/users",
    tags=["Users"],
)


@router.get(
    "",
    response_model=UserList,
)
def list_users(
    db: Annotated[Session, Depends(get_db)],
    admin: Annotated[
        User, Depends(require_admin)
    ],
    offset: int = Query(default=0, ge=0),
    limit: int = Query(default=20, ge=1, le=100),
    search: str | None = Query(
        default=None,
        max_length=200,
    ),
):
    return user_service.list_users(
        db, offset, limit, search
    )


@router.put("/me/password")
def change_password(
    data: PasswordChange,
    db: Annotated[Session, Depends(get_db)],
    current_user: Annotated[
        User, Depends(get_current_user)
    ],
):
    return user_service.change_password(
        db,
        current_user,
        data.current_password,
        data.new_password,
    )


@router.get(
    "/{user_id}",
    response_model=UserResponse,
)
def get_user(
    user_id: int,
    db: Annotated[Session, Depends(get_db)],
    admin: Annotated[
        User, Depends(require_admin)
    ],
):
    return user_service.get_user(
        db, user_id
    )


@router.patch(
    "/{user_id}/role",
    response_model=UserResponse,
)
def update_role(
    user_id: int,
    data: UserRoleUpdate,
    db: Annotated[Session, Depends(get_db)],
    admin: Annotated[
        User, Depends(require_admin)
    ],
):
    return user_service.update_role(
        db, user_id, data.role, admin.id
    )


@router.patch(
    "/{user_id}/status",
    response_model=UserResponse,
)
def update_status(
    user_id: int,
    data: UserStatusUpdate,
    db: Annotated[Session, Depends(get_db)],
    admin: Annotated[
        User, Depends(require_admin)
    ],
):
    return user_service.update_status(
        db, user_id, data.is_active, admin.id
    )
