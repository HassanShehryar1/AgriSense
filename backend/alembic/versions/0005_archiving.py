"""archiving of fields and seasons (AG-20 / S2-5, FM-05)

Archived items are hidden from normal lists but kept with all their records.

Revision ID: 0005_archiving
Revises: 0004_crop_activities
Create Date: 2026-12-20

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

# revision identifiers, used by Alembic.
revision: str = "0005_archiving"
down_revision: Union[str, Sequence[str], None] = "0004_crop_activities"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None

TABLES = ("fields", "seasons")


def upgrade() -> None:
    for table in TABLES:
        op.add_column(table, sa.Column("archived_at", sa.DateTime(timezone=True), nullable=True))
        op.add_column(table, sa.Column("archived_by", postgresql.UUID(as_uuid=True), nullable=True))
        op.create_foreign_key(f"{table}_archived_by_fkey", table, "users", ["archived_by"], ["id"])


def downgrade() -> None:
    for table in TABLES:
        op.drop_constraint(f"{table}_archived_by_fkey", table, type_="foreignkey")
        op.drop_column(table, "archived_by")
        op.drop_column(table, "archived_at")
