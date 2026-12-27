"""allow a stock adjustment to 0 (AG-31, AG-32 / IM-04)

A counted stock of zero is a valid adjustment. Other movements must stay above 0.

Revision ID: 0009_stock_adjust_to_zero
Revises: 0008_password_resets
"""
from alembic import op

revision = "0009_stock_adjust_to_zero"
down_revision = "0008_password_resets"
branch_labels = None
depends_on = None

NAME = "chk_stock_movement_quantity"


def upgrade() -> None:
    op.drop_constraint(NAME, "stock_movements", type_="check")
    op.create_check_constraint(
        NAME, "stock_movements", "quantity > 0 OR (movement_type = 'adjustment' AND quantity = 0)"
    )


def downgrade() -> None:
    # Fails if an adjustment to 0 was already saved: that record would break the old rule
    op.drop_constraint(NAME, "stock_movements", type_="check")
    op.create_check_constraint(NAME, "stock_movements", "quantity > 0")
