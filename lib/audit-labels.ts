/**
 * Human-readable audit labels shared by server and client code.
 * Kept free of Node imports so it can be bundled into client components.
 */
export const AUDIT_LABELS: Record<string, string> = {
  "user.created": "Account created",
  "user.updated": "Account updated",
  "user.removed": "Account removed",
  "user.role_changed": "Role changed",
  "user.section_changed": "Section reassigned",
  "credentials.password_reset": "Password reset",
  "credentials.self_changed": "Password changed",
  "section.created": "Section created",
  "section.updated": "Section updated",
  "section.removed": "Section removed",
  "subject.created": "Subject created",
  "subject.updated": "Subject updated",
  "subject.removed": "Subject removed",
  "document.uploaded": "PDF uploaded",
  "document.removed": "PDF removed",
  "deadline.created": "Deadline published",
  "deadline.removed": "Deadline removed",
  "quiz.created": "Quiz created",
  "quiz.removed": "Quiz removed",
  "quiz.submitted": "Quiz submitted",
};

export function auditLabel(action: string): string {
  return AUDIT_LABELS[action] ?? action.replace(/[._]/g, " ");
}
