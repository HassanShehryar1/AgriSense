"""Sprint 2 inventory APIs (S2-16 and S2-17)."""
import uuid
from decimal import Decimal
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import func, select
from sqlalchemy.orm import Session
from app.api.farms import _own_farm
from app.db import get_session
from app.models import Animal, Field, StockItem, StockMovement, User, UserRole
from app.permissions import require_roles
from app.schemas import StockItemIn, StockItemOut, StockMovementIn, StockMovementOut

router=APIRouter(prefix="/inventory",tags=["inventory"])
can_view=require_roles(UserRole.owner,UserRole.supervisor,UserRole.worker)
can_edit=require_roles(UserRole.owner,UserRole.supervisor)

def _item_out(x):
    return {"id":x.id,"name":x.name,"category":x.category,"unit":x.unit,"quantity":x.quantity,
            "reorder_level":x.reorder_level,"status":x.status,"low_stock":x.reorder_level is not None and x.quantity <= x.reorder_level,
            "archived":x.archived_at is not None,"archived_at":x.archived_at,"created_at":x.created_at,"updated_at":x.updated_at}

def _item(session,farm,item_id):
    row=session.scalar(select(StockItem).where(StockItem.id==item_id,StockItem.farm_id==farm.id,StockItem.deleted_at.is_(None)))
    if not row:raise HTTPException(404,"Stock item not found")
    if row.archived_at:raise HTTPException(409,"Stock item is archived")
    return row

@router.get("/items",response_model=list[StockItemOut])
def list_items(include_archived:bool=False,actor:User=Depends(can_view),session:Session=Depends(get_session)):
    farm=_own_farm(session,actor);q=select(StockItem).where(StockItem.farm_id==farm.id,StockItem.deleted_at.is_(None))
    if not include_archived:q=q.where(StockItem.archived_at.is_(None))
    return [_item_out(x) for x in session.scalars(q.order_by(StockItem.name))]

@router.post("/items",response_model=StockItemOut,status_code=201)
def create_item(body:StockItemIn,actor:User=Depends(can_edit),session:Session=Depends(get_session)):
    farm=_own_farm(session,actor);name=body.name.strip()
    if session.scalar(select(StockItem.id).where(StockItem.farm_id==farm.id,func.lower(StockItem.name)==name.lower(),StockItem.deleted_at.is_(None))):raise HTTPException(409,"A stock item with this name already exists")
    row=StockItem(farm_id=farm.id,created_by=actor.id,name=name,category=body.category.strip(),unit=body.unit.strip(),quantity=body.quantity,reorder_level=body.reorder_level);session.add(row);session.flush();return _item_out(row)

@router.put("/items/{item_id}",response_model=StockItemOut)
def update_item(item_id:uuid.UUID,body:StockItemIn,actor:User=Depends(can_edit),session:Session=Depends(get_session)):
    farm=_own_farm(session,actor);row=_item(session,farm,item_id);name=body.name.strip()
    if session.scalar(select(StockItem.id).where(StockItem.farm_id==farm.id,func.lower(StockItem.name)==name.lower(),StockItem.id!=row.id,StockItem.deleted_at.is_(None))):raise HTTPException(409,"A stock item with this name already exists")
    row.name=name;row.category=body.category.strip();row.unit=body.unit.strip();row.reorder_level=body.reorder_level;session.flush();return _item_out(row)

@router.post("/items/{item_id}/archive",response_model=StockItemOut)
def archive_item(item_id:uuid.UUID,actor:User=Depends(can_edit),session:Session=Depends(get_session)):
    farm=_own_farm(session,actor);row=_item(session,farm,item_id);row.archived_at=func.now();row.status="archived";session.flush();return _item_out(row)

# What stock can be issued to (IM-03). Tasks follow when they exist.
ISSUE_TARGETS = {"field": Field, "animal": Animal}

def _check_movement(session, farm, body):
    """Rules for new movements. Older rows may not follow them, so they are not in the schema."""
    if body.quantity == 0 and body.movement_type != "adjustment":
        raise HTTPException(422, "Quantity must be greater than 0")
    if body.reference_type is None and body.reference_id is None:
        if body.movement_type == "issue":
            raise HTTPException(422, "Choose the field or animal that the stock is used for")
        return
    model = ISSUE_TARGETS.get(body.reference_type)
    if model is None or body.reference_id is None:
        raise HTTPException(422, "Stock can only be linked to a field or an animal")
    # Archived ones are fine: a record made offline can arrive after the archiving
    found = session.scalar(select(model.id).where(
        model.id == body.reference_id, model.farm_id == farm.id, model.deleted_at.is_(None)))
    if found is None:
        raise HTTPException(422, f"This {body.reference_type} does not belong to this farm")

@router.get("/movements",response_model=list[StockMovementOut])
def list_movements(item_id:uuid.UUID|None=None,actor:User=Depends(can_view),session:Session=Depends(get_session)):
    farm=_own_farm(session,actor);q=select(StockMovement).where(StockMovement.farm_id==farm.id,StockMovement.deleted_at.is_(None))
    if item_id:q=q.where(StockMovement.item_id==item_id)
    return list(session.scalars(q.order_by(StockMovement.created_at.desc())))

@router.post("/movements",response_model=StockMovementOut,status_code=201)
def create_movement(body:StockMovementIn,actor:User=Depends(can_edit),session:Session=Depends(get_session)):
    farm=_own_farm(session,actor);item=_item(session,farm,body.item_id);_check_movement(session,farm,body)
    if body.movement_type in {"waste", "adjustment"} and not body.reason or (body.reason is not None and not body.reason.strip() and body.movement_type in {"waste", "adjustment"}):
        raise HTTPException(422,"A reason is required for waste and adjustments")
    if body.movement_type in {"issue","waste"} and item.quantity < body.quantity:raise HTTPException(422,"Insufficient stock")
    if body.movement_type=="receive":item.quantity += body.quantity
    elif body.movement_type in {"issue","waste"}:item.quantity -= body.quantity
    elif body.movement_type=="adjustment":item.quantity=body.quantity
    row=StockMovement(farm_id=farm.id,created_by=actor.id,**body.model_dump());session.add(row);session.flush();return row

@router.post("/items/{item_id}/restore", response_model=StockItemOut)
def restore_item(item_id: uuid.UUID, actor: User = Depends(can_edit), session: Session = Depends(get_session)):
    farm = _own_farm(session, actor)
    row = session.scalar(select(StockItem).where(StockItem.id == item_id, StockItem.farm_id == farm.id, StockItem.deleted_at.is_(None)))
    if not row: raise HTTPException(404, "Stock item not found")
    row.archived_at = None; row.status = "active"; session.flush(); return _item_out(row)
