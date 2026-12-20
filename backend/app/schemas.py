import uuid
from datetime import date, datetime
from decimal import Decimal
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field

from app.models import UserRole


class LoginRequest(BaseModel):
    identity: str = Field(min_length=1, max_length=150, description="Registered email address or phone number")
    password: str = Field(min_length=8, max_length=128)


class UserCreate(BaseModel):
    full_name: str = Field(min_length=1, max_length=120)
    phone: str = Field(min_length=1, max_length=20)
    email: str | None = Field(default=None, max_length=150)
    password: str = Field(min_length=8, max_length=128)
    role: UserRole
    farm_id: uuid.UUID | None = None
    preferred_language: Literal["ur", "en"] = "ur"


class CurrentUserOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    full_name: str
    phone: str
    email: str | None
    role: UserRole
    farm_id: uuid.UUID | None
    preferred_language: str


class UserOut(CurrentUserOut):
    is_active: bool


class TokenOut(BaseModel):
    access_token: str
    token_type: Literal["bearer"] = "bearer"
    expires_at: datetime
    user: CurrentUserOut


class UserUpdate(BaseModel):
    role: UserRole | None = None
    is_active: bool | None = None


AreaUnit = Literal["acre", "kanal", "hectare"]
MilkUnit = Literal["litre", "kg"]
WeightUnit = Literal["kg", "maund"]


class FarmOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    name: str
    district: str | None
    tehsil: str | None
    village: str | None
    area_unit: AreaUnit
    milk_unit: MilkUnit
    weight_unit: WeightUnit


class FarmUpdate(BaseModel):
    name: str = Field(min_length=1, max_length=120)
    district: str | None = Field(default=None, max_length=80)
    tehsil: str | None = Field(default=None, max_length=80)
    village: str | None = Field(default=None, max_length=80)
    area_unit: AreaUnit
    milk_unit: MilkUnit
    weight_unit: WeightUnit


# ---------- Fields (AG-16 / FM-02) ----------
# `area` is always in the farm's preferred unit (farms.area_unit).
# The server saves it in acres; see app/units.py.

class FieldIn(BaseModel):
    name: str = Field(min_length=1, max_length=80)
    area: Decimal = Field(gt=0, le=100000, max_digits=12, decimal_places=4)


class ActiveSeasonOut(BaseModel):
    """The field's season that includes today (AG-19), if any."""

    id: uuid.UUID
    season_type: Literal["rabi", "kharif"]
    crop: str
    start_date: date
    end_date: date


class FieldOut(BaseModel):
    id: uuid.UUID
    name: str
    area: float
    area_unit: AreaUnit
    area_acres: float
    active_season: ActiveSeasonOut | None = None
    created_at: datetime
    updated_at: datetime


# ---------- Seasons (AG-18 / FM-04) ----------

SeasonType = Literal["rabi", "kharif"]


class SeasonIn(BaseModel):
    season_type: SeasonType
    crop: str = Field(min_length=1, max_length=60)
    variety: str | None = Field(default=None, max_length=60)
    start_date: date
    end_date: date


class SeasonOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    field_id: uuid.UUID
    season_type: SeasonType
    crop: str
    variety: str | None
    start_date: date
    end_date: date
    is_active: bool
    created_at: datetime
    updated_at: datetime
