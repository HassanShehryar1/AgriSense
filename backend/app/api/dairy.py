"""Sprint 2 dairy setup and records: S2-9 to S2-15."""
import uuid
from datetime import datetime, timezone
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import func, select
from sqlalchemy.orm import Session
from app.api.farms import _own_farm
from app.db import get_session
from app.models import Animal, AnimalGroup, FeedingRecord, HealthEvent, Shed, User, UserRole
from app.permissions import require_roles
from app.schemas import (AnimalGroupIn, AnimalGroupOut, AnimalIn, AnimalOut, FeedingIn, FeedingOut,
                         HealthEventIn, HealthEventOut, ShedIn, ShedOut)

router = APIRouter(prefix="/dairy", tags=["dairy"])
can_view = require_roles(UserRole.owner, UserRole.supervisor, UserRole.worker)
can_edit = require_roles(UserRole.owner, UserRole.supervisor)

def _not_found(): raise HTTPException(404, "Record not found")
def _clean(value: str) -> str: return value.strip()
def _base(row, archived=False):
    return {"id": row.id, "created_at": row.created_at, "updated_at": row.updated_at,
            "archived": archived or getattr(row, "archived_at", None) is not None,
            "archived_at": getattr(row, "archived_at", None)}

def _farm_shed(session, farm, shed_id):
    if shed_id is None: return None
    row = session.scalar(select(Shed).where(Shed.id == shed_id, Shed.farm_id == farm.id, Shed.deleted_at.is_(None)))
    if row is None: raise HTTPException(422, "Shed does not belong to this farm")
    return row

def _farm_group(session, farm, group_id):
    if group_id is None: return None
    row = session.scalar(select(AnimalGroup).where(AnimalGroup.id == group_id, AnimalGroup.farm_id == farm.id, AnimalGroup.deleted_at.is_(None)))
    if row is None: raise HTTPException(422, "Animal group does not belong to this farm")
    return row

def _ensure_unique(session, farm, column, value, message, exclude_id=None):
    """409 if another record of this farm already uses the value (upper/lower case ignored)."""
    model = column.class_
    q = select(model.id).where(model.farm_id == farm.id, func.lower(column) == value.lower(), model.deleted_at.is_(None))
    if exclude_id is not None: q = q.where(model.id != exclude_id)
    if session.scalar(q): raise HTTPException(409, message)

SHED_TAKEN = "A shed with this name already exists"
GROUP_TAKEN = "An animal group with this name already exists"
TAG_TAKEN = "Animal tag already exists in this farm"

@router.get("/sheds", response_model=list[ShedOut])
def list_sheds(include_archived: bool=False, actor: User=Depends(can_view), session: Session=Depends(get_session)):
    farm=_own_farm(session,actor); q=select(Shed).where(Shed.farm_id==farm.id,Shed.deleted_at.is_(None))
    if not include_archived: q=q.where(Shed.archived_at.is_(None))
    return [_shed_out(x) for x in session.scalars(q.order_by(Shed.name))]

def _shed_out(x): return {**_base(x),"name":x.name,"capacity":x.capacity,"status":x.status}

@router.post("/sheds", response_model=ShedOut, status_code=201)
def create_shed(body:ShedIn, actor:User=Depends(can_edit), session:Session=Depends(get_session)):
    farm=_own_farm(session,actor); name=_clean(body.name)
    _ensure_unique(session, farm, Shed.name, name, SHED_TAKEN)
    row=Shed(farm_id=farm.id,name=name,capacity=body.capacity,created_by=actor.id); session.add(row); session.flush(); return _shed_out(row)

@router.put("/sheds/{shed_id}", response_model=ShedOut)
def update_shed(shed_id:uuid.UUID,body:ShedIn,actor:User=Depends(can_edit),session:Session=Depends(get_session)):
    farm=_own_farm(session,actor); row=session.scalar(select(Shed).where(Shed.id==shed_id,Shed.farm_id==farm.id,Shed.deleted_at.is_(None)))
    if not row: _not_found()
    if row.archived_at: raise HTTPException(409,"Archived shed cannot be changed")
    name=_clean(body.name); _ensure_unique(session, farm, Shed.name, name, SHED_TAKEN, exclude_id=row.id)
    row.name=name; row.capacity=body.capacity; session.flush(); return _shed_out(row)

@router.post("/sheds/{shed_id}/archive", response_model=ShedOut)
def archive_shed(shed_id:uuid.UUID,actor:User=Depends(can_edit),session:Session=Depends(get_session)):
    farm=_own_farm(session,actor); row=session.scalar(select(Shed).where(Shed.id==shed_id,Shed.farm_id==farm.id,Shed.deleted_at.is_(None)))
    if not row: _not_found()
    row.archived_at=row.archived_at or datetime.now(timezone.utc); row.archived_by=actor.id; session.flush(); return _shed_out(row)

@router.get("/groups", response_model=list[AnimalGroupOut])
def list_groups(include_archived:bool=False,actor:User=Depends(can_view),session:Session=Depends(get_session)):
    farm=_own_farm(session,actor); q=select(AnimalGroup).where(AnimalGroup.farm_id==farm.id,AnimalGroup.deleted_at.is_(None))
    if not include_archived:q=q.where(AnimalGroup.archived_at.is_(None))
    return [_group_out(x) for x in session.scalars(q.order_by(AnimalGroup.name))]

def _group_out(x): return {**_base(x),"name":x.name,"shed_id":x.shed_id,"purpose":x.purpose,"status":"archived" if x.archived_at else "active"}

@router.post("/groups",response_model=AnimalGroupOut,status_code=201)
def create_group(body:AnimalGroupIn,actor:User=Depends(can_edit),session:Session=Depends(get_session)):
    farm=_own_farm(session,actor); _farm_shed(session,farm,body.shed_id); name=_clean(body.name)
    _ensure_unique(session, farm, AnimalGroup.name, name, GROUP_TAKEN)
    row=AnimalGroup(farm_id=farm.id,shed_id=body.shed_id,name=name,purpose=body.purpose.strip() if body.purpose else None,created_by=actor.id);session.add(row);session.flush();return _group_out(row)

@router.put("/groups/{group_id}",response_model=AnimalGroupOut)
def update_group(group_id:uuid.UUID,body:AnimalGroupIn,actor:User=Depends(can_edit),session:Session=Depends(get_session)):
    farm=_own_farm(session,actor);row=session.scalar(select(AnimalGroup).where(AnimalGroup.id==group_id,AnimalGroup.farm_id==farm.id,AnimalGroup.deleted_at.is_(None)))
    if not row:_not_found()
    if row.archived_at:raise HTTPException(409,"Archived group cannot be changed")
    name=_clean(body.name); _ensure_unique(session, farm, AnimalGroup.name, name, GROUP_TAKEN, exclude_id=row.id)
    _farm_shed(session,farm,body.shed_id);row.name=name;row.shed_id=body.shed_id;row.purpose=body.purpose;session.flush();return _group_out(row)

@router.post("/groups/{group_id}/archive",response_model=AnimalGroupOut)
def archive_group(group_id:uuid.UUID,actor:User=Depends(can_edit),session:Session=Depends(get_session)):
    farm=_own_farm(session,actor);row=session.scalar(select(AnimalGroup).where(AnimalGroup.id==group_id,AnimalGroup.farm_id==farm.id,AnimalGroup.deleted_at.is_(None)))
    if not row:_not_found()
    row.archived_at=row.archived_at or datetime.now(timezone.utc);row.archived_by=actor.id;session.flush();return _group_out(row)

@router.get("/animals",response_model=list[AnimalOut])
def list_animals(include_archived:bool=False,actor:User=Depends(can_view),session:Session=Depends(get_session)):
    farm=_own_farm(session,actor);q=select(Animal).where(Animal.farm_id==farm.id,Animal.deleted_at.is_(None))
    if not include_archived:q=q.where(Animal.archived_at.is_(None))
    return [_animal_out(x) for x in session.scalars(q.order_by(Animal.tag_number))]

def _animal_out(x):return {**_base(x),"tag_number":x.tag_number,"group_id":x.group_id,"shed_id":x.shed_id,"breed":x.breed,"birth_date":x.birth_date,"sex":x.sex,"status":x.status}

@router.post("/animals",response_model=AnimalOut,status_code=201)
def create_animal(body:AnimalIn,actor:User=Depends(can_edit),session:Session=Depends(get_session)):
    farm=_own_farm(session,actor);_farm_group(session,farm,body.group_id);_farm_shed(session,farm,body.shed_id);tag=_clean(body.tag_number)
    _ensure_unique(session, farm, Animal.tag_number, tag, TAG_TAKEN)
    row=Animal(farm_id=farm.id,created_by=actor.id,tag_number=tag,group_id=body.group_id,shed_id=body.shed_id,breed=body.breed,birth_date=body.birth_date,sex=body.sex,status=body.status);session.add(row);session.flush();return _animal_out(row)

@router.put("/animals/{animal_id}",response_model=AnimalOut)
def update_animal(animal_id:uuid.UUID,body:AnimalIn,actor:User=Depends(can_edit),session:Session=Depends(get_session)):
    farm=_own_farm(session,actor);row=session.scalar(select(Animal).where(Animal.id==animal_id,Animal.farm_id==farm.id,Animal.deleted_at.is_(None)))
    if not row:_not_found()
    if row.archived_at:raise HTTPException(409,"Archived animal cannot be changed")
    _farm_group(session,farm,body.group_id);_farm_shed(session,farm,body.shed_id)
    tag=_clean(body.tag_number); _ensure_unique(session, farm, Animal.tag_number, tag, TAG_TAKEN, exclude_id=row.id)
    row.tag_number=tag;row.group_id=body.group_id;row.shed_id=body.shed_id;row.breed=body.breed;row.birth_date=body.birth_date;row.sex=body.sex;row.status=body.status;session.flush();return _animal_out(row)

@router.post("/animals/{animal_id}/archive",response_model=AnimalOut)
def archive_animal(animal_id:uuid.UUID,actor:User=Depends(can_edit),session:Session=Depends(get_session)):
    farm=_own_farm(session,actor);row=session.scalar(select(Animal).where(Animal.id==animal_id,Animal.farm_id==farm.id,Animal.deleted_at.is_(None)))
    if not row:_not_found()
    row.archived_at=row.archived_at or datetime.now(timezone.utc);row.archived_by=actor.id;session.flush();return _animal_out(row)

def _animal_in_farm(session,farm,animal_id):
    row=session.scalar(select(Animal).where(Animal.id==animal_id,Animal.farm_id==farm.id,Animal.deleted_at.is_(None),Animal.archived_at.is_(None)))
    if not row:raise HTTPException(422,"Animal does not belong to this farm")
    return row

@router.get("/feeding",response_model=list[FeedingOut])
def list_feeding(actor:User=Depends(can_view),session:Session=Depends(get_session)):
    farm=_own_farm(session,actor);return list(session.scalars(select(FeedingRecord).where(FeedingRecord.farm_id==farm.id,FeedingRecord.deleted_at.is_(None)).order_by(FeedingRecord.feeding_date.desc())))

@router.post("/feeding",response_model=FeedingOut,status_code=201)
def create_feeding(body:FeedingIn,actor:User=Depends(can_edit),session:Session=Depends(get_session)):
    farm=_own_farm(session,actor)
    if (body.animal_id is None)==(body.group_id is None):raise HTTPException(422,"Provide exactly one animal or group")
    if body.animal_id:_animal_in_farm(session,farm,body.animal_id)
    if body.group_id:_farm_group(session,farm,body.group_id)
    row=FeedingRecord(farm_id=farm.id,created_by=actor.id,**body.model_dump());session.add(row);session.flush();return row

@router.get("/health",response_model=list[HealthEventOut])
def list_health(actor:User=Depends(can_view),session:Session=Depends(get_session)):
    farm=_own_farm(session,actor);return list(session.scalars(select(HealthEvent).where(HealthEvent.farm_id==farm.id,HealthEvent.deleted_at.is_(None)).order_by(HealthEvent.event_date.desc())))

@router.post("/health",response_model=HealthEventOut,status_code=201)
def create_health(body:HealthEventIn,actor:User=Depends(can_edit),session:Session=Depends(get_session)):
    farm=_own_farm(session,actor);_animal_in_farm(session,farm,body.animal_id);row=HealthEvent(farm_id=farm.id,created_by=actor.id,**body.model_dump());session.add(row);session.flush();return row

@router.post("/sheds/{shed_id}/restore", response_model=ShedOut)
def restore_shed(shed_id: uuid.UUID, actor: User = Depends(can_edit), session: Session = Depends(get_session)):
    farm = _own_farm(session, actor)
    row = session.scalar(select(Shed).where(Shed.id == shed_id, Shed.farm_id == farm.id, Shed.deleted_at.is_(None)))
    if not row: _not_found()
    row.archived_at = None; row.archived_by = None; row.status = "active"; session.flush(); return _shed_out(row)

@router.post("/groups/{group_id}/restore", response_model=AnimalGroupOut)
def restore_group(group_id: uuid.UUID, actor: User = Depends(can_edit), session: Session = Depends(get_session)):
    farm = _own_farm(session, actor)
    row = session.scalar(select(AnimalGroup).where(AnimalGroup.id == group_id, AnimalGroup.farm_id == farm.id, AnimalGroup.deleted_at.is_(None)))
    if not row: _not_found()
    row.archived_at = None; row.archived_by = None; session.flush(); return _group_out(row)

@router.post("/animals/{animal_id}/restore", response_model=AnimalOut)
def restore_animal(animal_id: uuid.UUID, actor: User = Depends(can_edit), session: Session = Depends(get_session)):
    farm = _own_farm(session, actor)
    row = session.scalar(select(Animal).where(Animal.id == animal_id, Animal.farm_id == farm.id, Animal.deleted_at.is_(None)))
    if not row: _not_found()
    row.archived_at = None; row.archived_by = None; session.flush(); return _animal_out(row)
