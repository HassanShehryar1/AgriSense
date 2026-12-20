"""AgriSense database models - Sprint 1 (AG-5 / S1-5).

Covers AU-02 (users and roles), AU-07 (farm = tenant) and FM-01 (farm profile).
Rule for all future tables: add `farm_id` (NOT NULL, FK to farms.id) so each
farm's data stays separate.
"""
import enum
import uuid
from datetime import date, datetime
from decimal import Decimal

from sqlalchemy import (
    Boolean,
    Date,
    CheckConstraint,
    DateTime,
    Enum,
    ForeignKey,
    Index,
    Numeric,
    String,
    Text,
    func,
    text,
)
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import Mapped, mapped_column

from app.db import Base


class UserRole(str, enum.Enum):
    admin = "admin"
    owner = "owner"
    supervisor = "supervisor"
    worker = "worker"


def uuid_pk():
    return mapped_column(
        UUID(as_uuid=True),
        primary_key=True,
        server_default=text("gen_random_uuid()"),
    )


class Timestamps:
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now()
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), onupdate=func.now()
    )
    deleted_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))


class Farm(Timestamps, Base):
    """FM-01: farm profile. Each farm is one tenant."""

    __tablename__ = "farms"
    __table_args__ = (
        CheckConstraint("area_unit IN ('acre','kanal','hectare')", name="chk_area_unit"),
        CheckConstraint("milk_unit IN ('litre','kg')", name="chk_milk_unit"),
        CheckConstraint("weight_unit IN ('kg','maund')", name="chk_weight_unit"),
    )

    id: Mapped[uuid.UUID] = uuid_pk()
    name: Mapped[str] = mapped_column(String(120))
    district: Mapped[str | None] = mapped_column(String(80))
    tehsil: Mapped[str | None] = mapped_column(String(80))
    village: Mapped[str | None] = mapped_column(String(80))
    latitude: Mapped[Decimal | None] = mapped_column(Numeric(9, 6))
    longitude: Mapped[Decimal | None] = mapped_column(Numeric(9, 6))
    area_unit: Mapped[str] = mapped_column(String(10), server_default="acre")
    milk_unit: Mapped[str] = mapped_column(String(10), server_default="litre")
    weight_unit: Mapped[str] = mapped_column(String(10), server_default="kg")


class User(Timestamps, Base):
    """AU-02: users with one role each. Admin has no farm; everyone else does."""

    __tablename__ = "users"
    __table_args__ = (
        CheckConstraint(
            "(role = 'admin' AND farm_id IS NULL) OR "
            "(role <> 'admin' AND farm_id IS NOT NULL)",
            name="chk_user_farm",
        ),
        CheckConstraint("preferred_language IN ('ur','en')", name="chk_user_lang"),
    )

    id: Mapped[uuid.UUID] = uuid_pk()
    farm_id: Mapped[uuid.UUID | None] = mapped_column(ForeignKey("farms.id"), index=True)
    full_name: Mapped[str] = mapped_column(String(120))
    phone: Mapped[str] = mapped_column(String(20), unique=True)
    email: Mapped[str | None] = mapped_column(String(150), unique=True)
    password_hash: Mapped[str] = mapped_column(Text)
    role: Mapped[UserRole] = mapped_column(Enum(UserRole, name="user_role"))
    preferred_language: Mapped[str] = mapped_column(String(2), server_default="ur")
    is_active: Mapped[bool] = mapped_column(Boolean, server_default=text("true"))
    created_by: Mapped[uuid.UUID | None] = mapped_column(ForeignKey("users.id"))
    last_login_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))


class UserSession(Base):
    """AU-01 / AU-04: login sessions (refresh tokens), logout and expiry."""

    __tablename__ = "user_sessions"

    id: Mapped[uuid.UUID] = uuid_pk()
    user_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("users.id", ondelete="CASCADE"), index=True
    )
    token_hash: Mapped[str] = mapped_column(Text, unique=True)
    device_info: Mapped[str | None] = mapped_column(String(200))
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now()
    )
    last_used_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now()
    )
    expires_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))
    revoked_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))


class Field(Timestamps, Base):
    """FM-02 (AG-16): a field of a farm.

    The area is always saved in acres (`area_acres`). The API converts it to
    and from the farm's preferred unit (farms.area_unit), see app/units.py.
    """

    __tablename__ = "fields"
    __table_args__ = (
        CheckConstraint("area_acres > 0", name="chk_field_area_positive"),
        # A field name is used once per farm (ignoring case and deleted fields).
        Index(
            "uq_fields_farm_name",
            "farm_id",
            text("lower(name)"),
            unique=True,
            postgresql_where=text("deleted_at IS NULL"),
        ),
    )

    id: Mapped[uuid.UUID] = uuid_pk()
    farm_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("farms.id"), index=True)
    name: Mapped[str] = mapped_column(String(80))
    area_acres: Mapped[Decimal] = mapped_column(Numeric(12, 4))
    created_by: Mapped[uuid.UUID | None] = mapped_column(ForeignKey("users.id"))


class Season(Timestamps, Base):
    """FM-04 (AG-18): a crop season on a field, e.g. Rabi 2026-27 wheat.

    Crop activities and costs will link to a season (AG-21 onwards).
    Seasons on the same field may not overlap in dates, so a field has at
    most one active season on any day.
    """

    __tablename__ = "seasons"
    __table_args__ = (
        CheckConstraint("season_type IN ('rabi','kharif')", name="chk_season_type"),
        CheckConstraint("end_date >= start_date", name="chk_season_dates"),
    )

    id: Mapped[uuid.UUID] = uuid_pk()
    farm_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("farms.id"), index=True)
    field_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("fields.id"), index=True)
    season_type: Mapped[str] = mapped_column(String(10))
    crop: Mapped[str] = mapped_column(String(60))
    variety: Mapped[str | None] = mapped_column(String(60))
    start_date: Mapped[date] = mapped_column(Date)
    end_date: Mapped[date] = mapped_column(Date)
    created_by: Mapped[uuid.UUID | None] = mapped_column(ForeignKey("users.id"))
