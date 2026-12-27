"""Crop activities in a season (AG-21 / CR-01, CR-02, CR-06).

Every function takes the actor's own farm (AU-07). Values come in and go out
in the farm's units and are saved in base units (kg, per acre).
"""
import uuid
from decimal import ROUND_HALF_UP, Decimal

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models import CropActivity, Farm, Field, Season, User
from app.services.seasons import ensure_season_not_archived, get_season
from app.units import from_acres, from_kg, rate_from_per_acre, rate_to_per_acre, to_kg

AREA_LABEL = {"acre": "acre", "kanal": "kanal", "hectare": "hectare"}

# Which optional inputs each type may use (anything else must be left empty)
TYPE_FIELDS = {
    "land_preparation": set(),
    "sowing": {"seed_variety", "seed_rate"},
    "irrigation": {"water_source", "duration_hours"},
    "harvest": {"quantity", "moisture_percent", "disposition"},
}
ALL_TYPE_FIELDS = set().union(*TYPE_FIELDS.values())
LABELS = {
    "seed_variety": "Seed variety",
    "seed_rate": "Seed rate",
    "water_source": "Water source",
    "duration_hours": "Duration",
    "quantity": "Quantity",
    "moisture_percent": "Moisture",
    "disposition": "What happens to the harvest",
}


class ActivityNotFound(Exception):
    pass


class InvalidActivityData(Exception):
    pass


def _f(value) -> float | None:
    return None if value is None else float(value)


def _yield(quantity: Decimal, area: Decimal) -> Decimal | None:
    if area <= 0:
        return None
    return (quantity / area).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)


def _field_of(session: Session, season: Season) -> Field:
    return session.get(Field, season.field_id)


def to_out(activity: CropActivity, farm: Farm, field: Field) -> dict:
    out = {
        "id": activity.id,
        "season_id": activity.season_id,
        "activity_type": activity.activity_type,
        "activity_date": activity.activity_date,
        "cost_pkr": _f(activity.cost_pkr),
        "note": activity.note,
        "seed_variety": activity.seed_variety,
        "seed_rate": None,
        "seed_rate_unit": None,
        "water_source": activity.water_source,
        "duration_hours": _f(activity.duration_hours),
        "quantity": None,
        "quantity_unit": None,
        "moisture_percent": _f(activity.moisture_percent),
        "disposition": activity.disposition,
        "yield_per_area": None,
        "yield_unit": None,
        "created_at": activity.created_at,
        "updated_at": activity.updated_at,
    }
    if activity.seed_rate_kg_per_acre is not None:
        out["seed_rate"] = float(rate_from_per_acre(activity.seed_rate_kg_per_acre, farm.area_unit))
        out["seed_rate_unit"] = f"kg/{AREA_LABEL[farm.area_unit]}"
    if activity.quantity_kg is not None:
        quantity = from_kg(activity.quantity_kg, farm.weight_unit)
        area = _field_area(field, farm)
        out["quantity"] = float(quantity)
        out["quantity_unit"] = farm.weight_unit
        y = _yield(quantity, area)
        out["yield_per_area"] = _f(y)
        out["yield_unit"] = f"{farm.weight_unit}/{AREA_LABEL[farm.area_unit]}"
    return out


def _field_area(field: Field, farm: Farm) -> Decimal:
    return from_acres(field.area_acres, farm.area_unit)


def _clean_text(value: str | None) -> str | None:
    if value is None:
        return None
    value = value.strip()
    return value or None


def _apply(activity: CropActivity, farm: Farm, data: dict) -> None:
    """Check the inputs for the activity type and copy them onto the record."""
    kind = data["activity_type"]
    allowed = TYPE_FIELDS[kind]
    for name in ALL_TYPE_FIELDS - allowed:
        value = data.get(name)
        if value is not None and (not isinstance(value, str) or value.strip()):
            raise InvalidActivityData(f"{LABELS[name]} is not used for {kind.replace('_', ' ')}")

    if kind == "irrigation" and data.get("water_source") is None and data.get("duration_hours") is None:
        raise InvalidActivityData("Enter the water source or the duration (or both)")
    if kind == "harvest":
        if data.get("quantity") is None:
            raise InvalidActivityData("Harvest quantity is required")
        if data.get("disposition") is None:
            raise InvalidActivityData("Choose whether the harvest was sold, stored or both")

    activity.activity_type = kind
    activity.activity_date = data["activity_date"]
    activity.cost_pkr = data.get("cost_pkr")
    activity.note = _clean_text(data.get("note"))
    activity.seed_variety = _clean_text(data.get("seed_variety")) if kind == "sowing" else None
    activity.seed_rate_kg_per_acre = (
        rate_to_per_acre(data["seed_rate"], farm.area_unit)
        if kind == "sowing" and data.get("seed_rate") is not None
        else None
    )
    activity.water_source = data.get("water_source") if kind == "irrigation" else None
    activity.duration_hours = data.get("duration_hours") if kind == "irrigation" else None
    activity.quantity_kg = to_kg(data["quantity"], farm.weight_unit) if kind == "harvest" else None
    if kind == "harvest" and activity.quantity_kg <= 0:
        raise InvalidActivityData("Harvest quantity is too small")
    activity.moisture_percent = data.get("moisture_percent") if kind == "harvest" else None
    activity.disposition = data.get("disposition") if kind == "harvest" else None


def list_activities(session: Session, farm: Farm, season_id: uuid.UUID) -> tuple[list[CropActivity], Field]:
    season = get_season(session, farm, season_id)
    rows = session.scalars(
        select(CropActivity)
        .where(CropActivity.season_id == season.id, CropActivity.deleted_at.is_(None))
        .order_by(CropActivity.activity_date, CropActivity.created_at)
    )
    return list(rows), _field_of(session, season)


def get_activity(session: Session, farm: Farm, activity_id: uuid.UUID) -> tuple[CropActivity, Field]:
    activity = session.scalar(
        select(CropActivity).where(
            CropActivity.id == activity_id,
            CropActivity.farm_id == farm.id,
            CropActivity.deleted_at.is_(None),
        )
    )
    if activity is None:
        raise ActivityNotFound("Activity not found")
    season = session.get(Season, activity.season_id)
    return activity, _field_of(session, season)


def create_activity(
    session: Session,
    farm: Farm,
    actor: User,
    season_id: uuid.UUID,
    data: dict,
    activity_id: uuid.UUID | None = None,  # made on the phone (AG-39); normally by the database
) -> tuple[CropActivity, Field]:
    season = get_season(session, farm, season_id)
    ensure_season_not_archived(season)  # archived seasons are read-only (FM-05)
    activity = CropActivity(farm_id=farm.id, season_id=season.id, created_by=actor.id)
    if activity_id is not None:
        activity.id = activity_id
    _apply(activity, farm, data)
    session.add(activity)
    session.flush()
    session.refresh(activity)
    return activity, _field_of(session, season)


def update_activity(
    session: Session, farm: Farm, activity_id: uuid.UUID, data: dict
) -> tuple[CropActivity, Field]:
    activity, field = get_activity(session, farm, activity_id)
    ensure_season_not_archived(session.get(Season, activity.season_id))
    _apply(activity, farm, data)
    session.flush()
    session.refresh(activity)
    return activity, field


def season_yield(session: Session, farm: Farm, season_id: uuid.UUID) -> dict:
    """Total harvest and yield per area for a season (CR-06), plus total cost."""
    activities, field = list_activities(session, farm, season_id)
    harvests = [a for a in activities if a.activity_type == "harvest"]
    total_kg = sum((a.quantity_kg for a in harvests), Decimal("0"))
    total_cost = sum((a.cost_pkr or Decimal("0") for a in activities), Decimal("0"))
    quantity = from_kg(total_kg, farm.weight_unit)
    area = _field_area(field, farm)
    return {
        "season_id": season_id,
        "harvests": len(harvests),
        "total_quantity": float(quantity),
        "quantity_unit": farm.weight_unit,
        "area": float(area),
        "area_unit": farm.area_unit,
        "yield_per_area": _f(_yield(quantity, area)) if harvests else None,
        "yield_unit": f"{farm.weight_unit}/{AREA_LABEL[farm.area_unit]}",
        "total_cost_pkr": float(total_cost),
    }
