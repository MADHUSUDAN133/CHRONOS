from __future__ import annotations

import uuid
from typing import Any, Dict, Optional
from sqlalchemy.orm import Session

from app.models.db import AuditLogORM


def write_audit_log(
    db: Session,
    action: str,
    resource_type: str,
    resource_id: str,
    repo_id: Optional[str] = None,
    actor: str = "developer",
    outcome: str = "success",
    details: Optional[Dict[str, Any]] = None,
) -> AuditLogORM:
    entry = AuditLogORM(
        id=f"aud_{uuid.uuid4().hex[:12]}",
        actor=actor,
        action=action,
        resource_type=resource_type,
        resource_id=resource_id,
        repo_id=repo_id,
        outcome=outcome,
        details=details or {},
    )
    db.add(entry)
    return entry
