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
    archived: bool = False
    archived_at: datetime | None = None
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
    archived: bool = False
    archived_at: datetime | None = None
    created_at: datetime
    updated_at: datetime


# ---------- Crop activities (AG-21 / CR-01, CR-02, CR-06) ----------
# Quantities are in the farm's units: `seed_rate` in kg per farm area unit,
# harvest `quantity` in the farm's weight unit. The server saves base units.

ActivityType = Literal["land_preparation", "sowing", "irrigation", "harvest"]
WaterSource = Literal["canal", "tubewell", "other"]
Disposition = Literal["sold", "stored", "both"]


class ActivityIn(BaseModel):
    activity_type: ActivityType
    activity_date: date
    cost_pkr: Decimal | None = Field(default=None, ge=0, le=100_000_000, decimal_places=2)
    note: str | None = Field(default=None, max_length=500)
    # sowing
    seed_variety: str | None = Field(default=None, max_length=60)
    seed_rate: Decimal | None = Field(default=None, gt=0, le=10000)
    # irrigation
    water_source: WaterSource | None = None
    duration_hours: Decimal | None = Field(default=None, gt=0, le=1000, decimal_places=2)
    # harvest
    quantity: Decimal | None = Field(default=None, gt=0, le=10_000_000)
    moisture_percent: Decimal | None = Field(default=None, ge=0, le=100, decimal_places=2)
    disposition: Disposition | None = None


class ActivityOut(BaseModel):
    id: uuid.UUID
    season_id: uuid.UUID
    activity_type: ActivityType
    activity_date: date
    cost_pkr: float | None
    note: str | None
    seed_variety: str | None
    seed_rate: float | None
    seed_rate_unit: str | None
    water_source: WaterSource | None
    duration_hours: float | None
    quantity: float | None
    quantity_unit: str | None
    moisture_percent: float | None
    disposition: Disposition | None
    yield_per_area: float | None
    yield_unit: str | None
    created_at: datetime
    updated_at: datetime


class SeasonYieldOut(BaseModel):
    season_id: uuid.UUID
    harvests: int
    total_quantity: float
    quantity_unit: WeightUnit
    area: float
    area_unit: AreaUnit
    yield_per_area: float | None
    yield_unit: str
    total_cost_pkr: float
