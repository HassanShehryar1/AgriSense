"""seasons table (AG-18 / S2-3, FM-04)

A crop season on a field. Seasons on one field may not overlap
(checked by the API).

Revision ID: 0003_seasons
Revises: 0002_fields
Create Date: 2026-12-20

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

# revision identifiers, used by Alembic.
revision: str = "0003_seasons"
down_revision: Union[str, Sequence[str], None] = "0002_fields"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        "seasons",
        sa.Column("id", postgresql.UUID(as_uuid=True), server_default=sa.text("gen_random_uuid()"), nullable=False),
        sa.Column("farm_id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("field_id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("season_type", sa.String(length=10), nullable=False),
        sa.Column("crop", sa.String(length=60), nullable=False),
        sa.Column("variety", sa.String(length=60), nullable=True),
        sa.Column("start_date", sa.Date(), nullable=False),
        sa.Column("end_date", sa.Date(), nullable=False),
        sa.Column("created_by", postgresql.UUID(as_uuid=True), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.Column("deleted_at", sa.DateTime(timezone=True), nullable=True),
        sa.PrimaryKeyConstraint("id"),
        sa.ForeignKeyConstraint(["farm_id"], ["farms.id"]),
        sa.ForeignKeyConstraint(["field_id"], ["fields.id"]),
        sa.ForeignKeyConstraint(["created_by"], ["users.id"]),
        sa.CheckConstraint("season_type IN ('rabi','kharif')", name="chk_season_type"),
        sa.CheckConstraint("end_date >= start_date", name="chk_season_dates"),
    )
    op.create_index("ix_seasons_farm_id", "seasons", ["farm_id"])
    op.create_index("ix_seasons_field_id", "seasons", ["field_id"])


def downgrade() -> None:
    op.drop_index("ix_seasons_field_id", table_name="seasons")
    op.drop_index("ix_seasons_farm_id", table_name="seasons")
    op.drop_table("seasons")
