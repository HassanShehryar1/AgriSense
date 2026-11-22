import uuid
from typing import Literal

from pydantic import BaseModel, Field

from app.models import UserRole


class UserCreate(BaseModel):
    full_name: str = Field(min_length=1, max_length=120)
    phone: str = Field(min_length=1, max_length=20)
    email: str | None = Field(default=None, max_length=150)
    password: str = Field(min_length=8, max_length=128)
    role: UserRole
    farm_id: uuid.UUID | None = None
    preferred_language: Literal["ur", "en"] = "ur"


class UserOut(BaseModel):
    id: uuid.UUID
    full_name: str
    phone: str
    email: str | None
    role: UserRole
    farm_id: uuid.UUID | None
    preferred_language: str
    is_active: bool


class UserUpdate(BaseModel):
    role: UserRole | None = None
    is_active: bool | None = None
