"""unique names/tags and quantity checks for dairy and inventory (S2-9 to S2-17)

models.py declares these rules, but 0006 did not create them. They are added in a
new migration because 0006 may already have been run on some machines.

Revision ID: 0007_record_rules
Revises: 0006_dairy_inventory
Create Date: 2026-12-25

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa

# revision identifiers, used by Alembic.
revision: str = "0007_record_rules"
down_revision: Union[str, Sequence[str], None] = "0006_dairy_inventory"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None

# (index, table, column that must be unique within a farm)
UNIQUE = (
    ("uq_sheds_farm_name", "sheds", "name"),
    ("uq_animal_groups_farm_name", "animal_groups", "name"),
    ("uq_animals_farm_tag", "animals", "tag_number"),
    ("uq_stock_items_farm_name", "stock_items", "name"),
)
CHECKS = (
    ("chk_shed_capacity", "sheds", "capacity IS NULL OR capacity > 0"),
    ("chk_stock_movement_quantity", "stock_movements", "quantity > 0"),
)


def upgrade() -> None:
    bind = op.get_bind()
    for _, table, column in UNIQUE:
        # Say which values clash instead of failing with a bare database error
        clashes = bind.execute(sa.text(
            f"SELECT lower({column}) FROM {table} WHERE deleted_at IS NULL "
            f"GROUP BY farm_id, lower({column}) HAVING count(*) > 1"
        )).scalars().all()
        if clashes:
            raise RuntimeError(
                f"Duplicate {column} in {table}: {', '.join(clashes)}. "
                "Rename the duplicates, then run the migration again."
            )
    for index, table, column in UNIQUE:
        op.create_index(index, table, ["farm_id", sa.text(f"lower({column})")], unique=True,
                        postgresql_where=sa.text("deleted_at IS NULL"))
    for name, table, condition in CHECKS:
        op.create_check_constraint(name, table, condition)


def downgrade() -> None:
    for name, table, _ in CHECKS:
        op.drop_constraint(name, table, type_="check")
    for index, table, _ in UNIQUE:
        op.drop_index(index, table_name=table)
