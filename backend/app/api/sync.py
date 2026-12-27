"""Offline sync API (AG-39 / OS-02).

The phone sends the records that were made without internet, oldest first.

- Every record carries an ID made on the phone. If that ID is already saved,
  the answer is "synced" and nothing is saved again. So the phone can safely
  repeat a request when it did not get the answer.
- Each record is saved on its own: one bad record does not stop the others.
- The rules are those of the normal endpoints, because the same code is used.
"""
import logging
import uuid

from fastapi import APIRouter, Depends, HTTPException
from pydantic import ValidationError
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.api.dairy import create_feeding, create_health
from app.api.farms import _own_farm
from app.api.inventory import create_movement
from app.db import get_session
from app.models import CropActivity, Farm, FeedingRecord, HealthEvent, StockItem, StockMovement, User, UserRole
from app.permissions import require_roles
from app.schemas import (
    SyncActivityIn,
    SyncFeedingIn,
    SyncHealthEventIn,
    SyncIn,
    SyncOut,
    SyncRecordIn,
    SyncResult,
    SyncStockMovementIn,
)
from app.services.activities import InvalidActivityData, create_activity
from app.services.seasons import SeasonArchived, SeasonNotFound
from app.units import from_kg, rate_from_per_acre, rate_to_per_acre, to_kg

logger = logging.getLogger(__name__)
router = APIRouter(prefix="/sync", tags=["offline sync"])
can_edit = require_roles(UserRole.owner, UserRole.supervisor)

MODELS = {
    "activity": CropActivity,
    "feeding": FeedingRecord,
    "health": HealthEvent,
    "stock_movement": StockMovement,
}


def _save_activity(session: Session, farm: Farm, actor: User, record: SyncRecordIn) -> None:
    body = SyncActivityIn.model_validate(record.data)
    data = body.model_dump(exclude={"season_id", "area_unit", "weight_unit"})
    # 100 kg must stay 100 kg if the farm changed to maund in the meantime
    if data["quantity"] is not None and body.weight_unit != farm.weight_unit:
        data["quantity"] = from_kg(to_kg(data["quantity"], body.weight_unit), farm.weight_unit)
    if data["seed_rate"] is not None and body.area_unit != farm.area_unit:
        data["seed_rate"] = rate_from_per_acre(
            rate_to_per_acre(data["seed_rate"], body.area_unit), farm.area_unit
        )
    create_activity(session, farm, actor, body.season_id, data, activity_id=record.id)


def _save(session: Session, farm: Farm, actor: User, record: SyncRecordIn) -> None:
    data = {**record.data, "id": record.id}
    if record.kind == "activity":
        _save_activity(session, farm, actor, record)
    elif record.kind == "feeding":
        create_feeding(SyncFeedingIn.model_validate(data), actor, session)
    elif record.kind == "health":
        create_health(SyncHealthEventIn.model_validate(data), actor, session)
    else:
        body = SyncStockMovementIn.model_validate(data)
        # Two phones can send at the same time: lock the item so no change is lost
        session.scalar(
            select(StockItem)
            .where(StockItem.id == body.item_id, StockItem.farm_id == farm.id)
            .with_for_update()
            .execution_options(populate_existing=True)
        )
        if _farm_of(session, record) is None:  # sent twice at the same moment
            create_movement(body, actor, session)


def _farm_of(session: Session, record: SyncRecordIn) -> uuid.UUID | None:
    """The farm that already has a record with this ID, if any."""
    model = MODELS[record.kind]
    return session.scalar(select(model.farm_id).where(model.id == record.id))


def _sync_one(session: Session, farm: Farm, actor: User, record: SyncRecordIn) -> SyncResult:
    def rejected(code: int, reason: str) -> SyncResult:
        return SyncResult(id=record.id, status="rejected", code=code, reason=reason)

    def known() -> SyncResult | None:
        owner = _farm_of(session, record)
        if owner is None:
            return None
        if owner != farm.id:
            return rejected(422, "This record ID cannot be used")
        return SyncResult(id=record.id, status="synced")

    if result := known():
        return result
    try:
        with session.begin_nested():  # undone completely if anything below fails
            _save(session, farm, actor, record)
        return SyncResult(id=record.id, status="synced")
    except ValidationError:
        return rejected(422, "Some values are not valid")
    except InvalidActivityData as e:
        return rejected(422, str(e))
    except SeasonNotFound as e:
        return rejected(404, str(e))
    except SeasonArchived as e:
        return rejected(409, str(e))
    except HTTPException as e:
        return rejected(e.status_code, str(e.detail))
    except IntegrityError:
        # The same record arrived twice at the same moment and the other one was first
        if result := known():
            return result
        logger.exception("Sync failed for %s", record.kind)
    except Exception:
        logger.exception("Sync failed for %s", record.kind)
    return SyncResult(id=record.id, status="error", reason="Could not save now, try again later")


@router.post("", response_model=SyncOut)
def sync(
    body: SyncIn,
    actor: User = Depends(can_edit),
    session: Session = Depends(get_session),
) -> SyncOut:
    farm = _own_farm(session, actor)
    return SyncOut(results=[_sync_one(session, farm, actor, r) for r in body.records])
