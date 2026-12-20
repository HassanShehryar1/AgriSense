"""crop activities table (AG-21 / S2-6, CR-01, CR-02, CR-06)

Land preparation, sowing, irrigation and harvest records in a season.
Quantities are saved in base units (kg, kg per acre).

Revision ID: 0004_crop_activities
Revises: 0003_seasons
Create Date: 2026-12-20

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

# revision identifiers, used by Alembic.
revision: str = "0004_crop_activities"
down_revision: Union[str, Sequence[str], None] = "0003_seasons"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        "crop_activities",
        sa.Column("id", postgresql.UUID(as_uuid=True), server_default=sa.text("gen_random_uuid()"), nullable=False),
        sa.Column("farm_id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("season_id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("activity_type", sa.String(length=20), nullable=False),
        sa.Column("activity_date", sa.Date(), nullable=False),
        sa.Column("cost_pkr", sa.Numeric(12, 2), nullable=True),
        sa.Column("note", sa.String(length=500), nullable=True),
        sa.Column("seed_variety", sa.String(length=60), nullable=True),
        sa.Column("seed_rate_kg_per_acre", sa.Numeric(10, 4), nullable=True),
        sa.Column("water_source", sa.String(length=10), nullable=True),
        sa.Column("duration_hours", sa.Numeric(6, 2), nullable=True),
        sa.Column("quantity_kg", sa.Numeric(12, 2), nullable=True),
        sa.Column("moisture_percent", sa.Numeric(5, 2), nullable=True),
        sa.Column("disposition", sa.String(length=10), nullable=True),
        sa.Column("created_by", postgresql.UUID(as_uuid=True), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.Column("deleted_at", sa.DateTime(timezone=True), nullable=True),
        sa.PrimaryKeyConstraint("id"),
        sa.ForeignKeyConstraint(["farm_id"], ["farms.id"]),
        sa.ForeignKeyConstraint(["season_id"], ["seasons.id"]),
        sa.ForeignKeyConstraint(["created_by"], ["users.id"]),
        sa.CheckConstraint(
            "activity_type IN ('land_preparation','sowing','irrigation','harvest')",
            name="chk_activity_type",
        ),
        sa.CheckConstraint("cost_pkr IS NULL OR cost_pkr >= 0", name="chk_activity_cost"),
        sa.CheckConstraint(
            "water_source IS NULL OR water_source IN ('canal','tubewell','other')",
            name="chk_water_source",
        ),
        sa.CheckConstraint(
            "disposition IS NULL OR disposition IN ('sold','stored','both')",
            name="chk_disposition",
        ),
        sa.CheckConstraint(
            "moisture_percent IS NULL OR (moisture_percent >= 0 AND moisture_percent <= 100)",
            name="chk_moisture",
        ),
        sa.CheckConstraint(
            "activity_type <> 'harvest' OR (quantity_kg > 0 AND disposition IS NOT NULL)",
            name="chk_harvest_fields",
        ),
    )
    op.create_index("ix_crop_activities_farm_id", "crop_activities", ["farm_id"])
    op.create_index("ix_crop_activities_season_id", "crop_activities", ["season_id"])


def downgrade() -> None:
    op.drop_index("ix_crop_activities_season_id", table_name="crop_activities")
    op.drop_index("ix_crop_activities_farm_id", table_name="crop_activities")
    op.drop_table("crop_activities")
