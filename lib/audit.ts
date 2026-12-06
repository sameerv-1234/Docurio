import { newId } from "./db";
import type { AuditEntry, AuditTarget, Database, Role } from "./types";
import { AUDIT_LABELS, auditLabel } from "./audit-labels";

export { AUDIT_LABELS, auditLabel };

export interface AuditActor {
  id: string;
  name: string;
  role: Role;
}

export interface AuditInput {
  action: string;
  targetType: AuditTarget;
  targetId?: string;
  targetLabel: string;
  summary: string;
  metadata?: Record<string, string | number | boolean | null>;
}

const MAX_ENTRIES = 2000;

/**
 * Append an audit record to the in-memory database inside an existing
 * mutateDb() transaction. Keeping this synchronous avoids nested writes.
 */
export function recordAudit(db: Database, actor: AuditActor, input: AuditInput): AuditEntry {
  const entry: AuditEntry = {
    id: newId("aud"),
    actorId: actor.id,
    actorName: actor.name,
    actorRole: actor.role,
    action: input.action,
    targetType: input.targetType,
    targetId: input.targetId,
    targetLabel: input.targetLabel,
    summary: input.summary,
    metadata: input.metadata,
    createdAt: new Date().toISOString(),
  };

  db.auditLog.unshift(entry);
  if (db.auditLog.length > MAX_ENTRIES) {
    db.auditLog.length = MAX_ENTRIES;
  }
  return entry;
}
