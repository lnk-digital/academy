import { auditLogs, type Database } from '../db';

export type AuditCategory = 'enrollment' | 'payment' | 'user' | 'content' | 'system';

export interface LogAuditInput {
  actorId: string | null;
  actorName: string;
  summary: string;
  category: AuditCategory;
}

/**
 * Records a human-readable Arabic activity entry in the audit log.
 */
export async function logAudit(db: Database, input: LogAuditInput): Promise<void> {
  await db.insert(auditLogs).values({
    id: crypto.randomUUID(),
    actorId: input.actorId,
    actorName: input.actorName,
    summary: input.summary,
    category: input.category,
  });
}
