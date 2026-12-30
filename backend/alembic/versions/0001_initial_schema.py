"""Initial CHRONOS relational schema

Revision ID: 0001_initial_schema
Revises:
Create Date: 2026-12-28
"""
from __future__ import annotations

from alembic import op
import sqlalchemy as sa

revision = "0001_initial_schema"
down_revision = None
branch_labels = None
depends_on = None


def upgrade() -> None:
    from app.models.db import Base

    bind = op.get_bind()
    Base.metadata.create_all(bind=bind)


def downgrade() -> None:
    from app.models.db import Base

    bind = op.get_bind()
    Base.metadata.drop_all(bind=bind)
