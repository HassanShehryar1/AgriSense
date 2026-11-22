import uuid

from app.models import UserRole


class PermissionDenied(Exception):
    """The acting user is not allowed to do this."""


def check_can_create_user(
    actor_role: UserRole,
    actor_farm_id: uuid.UUID | None,
    target_role: UserRole,
    target_farm_id: uuid.UUID | None,
) -> None:
    if actor_role == UserRole.admin:
        return

    if actor_role != UserRole.owner:
        raise PermissionDenied("Only an owner or an admin can create users")

    if target_role == UserRole.admin:
        raise PermissionDenied("Only an admin can create another admin")

    if target_farm_id is None or target_farm_id != actor_farm_id:
        raise PermissionDenied("An owner can only create users in their own farm")


def check_can_list_users(actor_role: UserRole) -> None:
    if actor_role not in (UserRole.admin, UserRole.owner):
        raise PermissionDenied("Only an owner or an admin can see users")


def check_can_update_user(
    actor_role: UserRole,
    actor_farm_id: uuid.UUID | None,
    target_role: UserRole,
    target_farm_id: uuid.UUID | None,
    new_role: UserRole | None,
) -> None:
    if actor_role == UserRole.admin:
        return
    if actor_role != UserRole.owner:
        raise PermissionDenied("Only an owner or an admin can change users")
    if target_farm_id != actor_farm_id:
        raise PermissionDenied("An owner can only change users in their own farm")
    if target_role == UserRole.admin or new_role == UserRole.admin:
        raise PermissionDenied("Only an admin can change admin users")
