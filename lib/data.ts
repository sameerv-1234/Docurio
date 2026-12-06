import { getDb } from "./db";
import type {
  Annotation,
  AuditEntry,
  Deadline,
  DocCategory,
  Quiz,
  QuizAttempt,
  Role,
  StoredDocument,
  Subject,
  Submission,
  Task,
  User,
} from "./types";
import type { PublicUser } from "./auth";

export interface DocumentView extends StoredDocument {
  subjectName: string;
  subjectCode: string;
  subjectColor: string;
  categoryLabel: string;
}

export interface DeadlineView extends Deadline {
  subjectName?: string;
  subjectCode?: string;
  subjectColor?: string;
}

export interface SubjectCard extends Subject {
  documentCount: number;
  counts: Record<DocCategory, number>;
  lastUpdated?: string;
  teacherNames: string[];
}

export interface QuizView extends Quiz {
  subjectName: string;
  subjectCode: string;
  subjectColor: string;
  attemptCount: number;
  averagePercent: number;
  myAttempt?: QuizAttempt;
}

export interface LeaderboardRow {
  rank: number;
  userId: string;
  userName: string;
  score: number;
  total: number;
  percent: number;
  timeTakenSeconds: number;
  submittedAt: string;
}

export interface NotificationItem {
  id: string;
  kind: "document" | "deadline";
  title: string;
  body: string;
  href: string;
  at: string;
}

export interface PerformancePoint {
  label: string;
  quizAverage: number | null;
  quizzes: number;
  submissions: number;
}

export interface PerformanceSummary {
  scope: "personal" | "section";
  quizAverage: number;
  quizzesTaken: number;
  quizzesAvailable: number;
  assignmentsSubmitted: number;
  assignmentsDue: number;
  onTimeRate: number;
  points: PerformancePoint[];
}

export interface SectionView {
  id: string;
  name: string;
  code: string;
  program: string;
  semester: number;
  studentCount: number;
  teacherNames: string[];
}

const CATEGORY_LABELS: Record<DocCategory, string> = {
  assignments: "Assignments",
  notes: "Notes",
  "question-banks": "Question Banks & PYQs",
};

export function categoryLabel(category: DocCategory): string {
  return CATEGORY_LABELS[category];
}

export function canAccessSection(
  user: Pick<User, "role" | "sectionId">,
  sectionId: string | null | undefined,
): boolean {
  if (!sectionId) return false;
  if (user.role === "admin") return true;
  return user.sectionId === sectionId;
}

export function getSection(sectionId: string | null | undefined) {
  if (!sectionId) return null;
  return getDb().sections.find((section) => section.id === sectionId) ?? null;
}

export function getSectionTeachers(sectionId: string): User[] {
  return getDb().users.filter((user) => user.role === "teacher" && user.sectionId === sectionId);
}

export function getSectionRoster(sectionId: string): PublicUser[] {
  const roleOrder: Record<Role, number> = { admin: 0, teacher: 1, cr: 2, student: 3 };
  return getDb()
    .users.filter((user) => user.sectionId === sectionId)
    .sort((a, b) => roleOrder[a.role] - roleOrder[b.role] || a.name.localeCompare(b.name))
    .map(({ passwordHash: _hash, ...rest }) => rest);
}

export function getSubjectsForUser(user: Pick<User, "role" | "sectionId">): SubjectCard[] {
  const db = getDb();
  const subjects =
    user.role === "admin"
      ? db.subjects
      : db.subjects.filter((subject) => subject.sectionId === user.sectionId);

  return subjects.map((subject) => {
    const docs = db.documents.filter((doc) => doc.subjectId === subject.id);
    const counts: Record<DocCategory, number> = {
      assignments: docs.filter((doc) => doc.category === "assignments").length,
      notes: docs.filter((doc) => doc.category === "notes").length,
      "question-banks": docs.filter((doc) => doc.category === "question-banks").length,
    };
    const latest = docs.reduce<string | undefined>((acc, doc) => {
      if (!acc || new Date(doc.createdAt) > new Date(acc)) return doc.createdAt;
      return acc;
    }, undefined);

    return {
      ...subject,
      documentCount: docs.length,
      counts,
      lastUpdated: latest,
      teacherNames: db.users
        .filter((person) => person.role === "teacher" && person.sectionId === subject.sectionId)
        .map((person) => person.name),
    };
  });
}

export function enrichDocument(doc: StoredDocument): DocumentView {
  const subject = getDb().subjects.find((item) => item.id === doc.subjectId);
  return {
    ...doc,
    subjectName: subject?.name ?? "Unknown subject",
    subjectCode: subject?.code ?? "—",
    subjectColor: subject?.color ?? "indigo",
    categoryLabel: categoryLabel(doc.category),
  };
}

export function getSubjectForUser(subjectId: string, user: Pick<User, "role" | "sectionId">) {
  const db = getDb();
  const subject = db.subjects.find((item) => item.id === subjectId);
  if (!subject) return null;
  if (!canAccessSection(user, subject.sectionId)) return null;
  return subject;
}

export function getDocumentsForSubject(subjectId: string): DocumentView[] {
  return getDb()
    .documents.filter((doc) => doc.subjectId === subjectId)
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
    .map(enrichDocument);
}

export function getDocumentForUser(
  documentId: string,
  user: Pick<User, "role" | "sectionId">,
): DocumentView | null {
  const doc = getDb().documents.find((item) => item.id === documentId);
  if (!doc) return null;
  if (!canAccessSection(user, doc.sectionId)) return null;
  return enrichDocument(doc);
}

export function getRecentDocuments(user: Pick<User, "role" | "sectionId">, limit = 5): DocumentView[] {
  return getDb()
    .documents.filter((doc) => canAccessSection(user, doc.sectionId))
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
    .slice(0, limit)
    .map(enrichDocument);
}

export function getDeadlines(
  sectionId: string | null,
  options: { includePast?: boolean; limit?: number } = {},
): DeadlineView[] {
  const { includePast = false, limit } = options;
  const db = getDb();
  const subjectMap = new Map(db.subjects.map((subject) => [subject.id, subject]));
  const now = Date.now();

  const items = db.deadlines
    .filter((deadline) => (sectionId ? deadline.sectionId === sectionId : true))
    .filter((deadline) => includePast || new Date(deadline.dueAt).getTime() >= now - 86_400_000)
    .sort((a, b) => new Date(a.dueAt).getTime() - new Date(b.dueAt).getTime())
    .map((deadline) => {
      const subject = deadline.subjectId ? subjectMap.get(deadline.subjectId) : undefined;
      return {
        ...deadline,
        subjectName: subject?.name,
        subjectCode: subject?.code,
        subjectColor: subject?.color,
      };
    });

  return typeof limit === "number" ? items.slice(0, limit) : items;
}

export function getTasksFor(userId: string, options: { month?: string } = {}): Task[] {
  return getDb()
    .tasks.filter((task) => task.userId === userId)
    .filter((task) => (options.month ? task.date.startsWith(options.month) : true))
    .sort((a, b) => a.date.localeCompare(b.date) || (a.time ?? "").localeCompare(b.time ?? ""));
}

export function getTasksForMonth(userId: string, monthPrefix: string): Task[] {
  return getTasksFor(userId, { month: monthPrefix });
}

export function getAnnotationsFor(documentId: string, user: User): Annotation[] {
  return getDb()
    .annotations.filter((annotation) => annotation.documentId === documentId)
    .filter((annotation) => {
      if (user.role === "admin") return true;
      if (annotation.userId === user.id) return true;
      return annotation.isPublic;
    })
    .sort((a, b) => a.page - b.page || new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime());
}

export function countAnnotationsFor(documentId: string, user: User): number {
  return getAnnotationsFor(documentId, user).length;
}

export function getStudentStats(user: Pick<User, "role" | "sectionId">) {
  const db = getDb();
  const sectionDocs = db.documents.filter((doc) => canAccessSection(user, doc.sectionId));
  const subjects =
    user.role === "admin"
      ? db.subjects
      : db.subjects.filter((subject) => subject.sectionId === user.sectionId);

  return {
    subjects: subjects.length,
    documents: sectionDocs.length,
    downloads: sectionDocs.reduce((sum, doc) => sum + doc.downloads, 0),
    views: sectionDocs.reduce((sum, doc) => sum + doc.views, 0),
    deadlineCount: getDeadlines(user.sectionId, { limit: 100 }).filter(
      (deadline) => new Date(deadline.dueAt).getTime() < Date.now() + 7 * 86_400_000,
    ).length,
  };
}

export function getSections(): SectionView[] {
  const db = getDb();
  return db.sections.map((section) => ({
    id: section.id,
    name: section.name,
    code: section.code,
    program: section.program,
    semester: section.semester,
    studentCount: db.users.filter((user) => user.sectionId === section.id && user.role === "student").length,
    teacherNames: db.users
      .filter((user) => user.sectionId === section.id && user.role === "teacher")
      .map((user) => user.name),
  }));
}

export function getUploaderStats(sectionId: string | null) {
  const db = getDb();
  const docs = db.documents.filter((doc) => (sectionId ? doc.sectionId === sectionId : true));
  return {
    total: docs.length,
    byRole: {
      teacher: docs.filter((doc) => doc.uploaderRole === "teacher").length,
      cr: docs.filter((doc) => doc.uploaderRole === "cr").length,
    },
    recent: docs
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
      .slice(0, 4)
      .map(enrichDocument),
  };
}

export function getSubjectsForSection(sectionId: string | null) {
  const db = getDb();
  return sectionId ? db.subjects.filter((subject) => subject.sectionId === sectionId) : db.subjects;
}

/* ------------------------------------------------------------------ */
/* Quizzes                                                             */
/* ------------------------------------------------------------------ */

const WEEK = 7 * 86_400_000;

export function isQuizLocked(quiz: Pick<Quiz, "dueAt">): boolean {
  return Date.now() < new Date(quiz.dueAt).getTime();
}

export function getQuizAttemptFor(quizId: string, userId: string): QuizAttempt | undefined {
  return getDb()
    .quizAttempts.filter((attempt) => attempt.quizId === quizId && attempt.userId === userId)
    .sort((a, b) => new Date(b.submittedAt).getTime() - new Date(a.submittedAt).getTime())[0];
}

function enrichQuiz(quiz: Quiz, viewer?: Pick<User, "id">): QuizView {
  const db = getDb();
  const subject = db.subjects.find((item) => item.id === quiz.subjectId);
  const attempts = db.quizAttempts.filter((attempt) => attempt.quizId === quiz.id);
  const averagePercent = attempts.length
    ? Math.round(
        (attempts.reduce((sum, attempt) => sum + (attempt.total ? attempt.score / attempt.total : 0), 0) /
          attempts.length) *
          100,
      )
    : 0;

  return {
    ...quiz,
    subjectName: subject?.name ?? "Unknown subject",
    subjectCode: subject?.code ?? "—",
    subjectColor: subject?.color ?? "indigo",
    attemptCount: attempts.length,
    averagePercent,
    myAttempt: viewer ? getQuizAttemptFor(quiz.id, viewer.id) : undefined,
  };
}

export function getQuizzesForUser(
  user: Pick<User, "id" | "role" | "sectionId">,
  options: { subjectId?: string } = {},
): QuizView[] {
  const db = getDb();
  return db.quizzes
    .filter((quiz) => canAccessSection(user, quiz.sectionId))
    .filter((quiz) => (options.subjectId ? quiz.subjectId === options.subjectId : true))
    .filter((quiz) => (user.role === "student" ? quiz.published : true))
    .sort((a, b) => new Date(a.dueAt).getTime() - new Date(b.dueAt).getTime())
    .map((quiz) => enrichQuiz(quiz, user));
}

export function getQuizForUser(
  quizId: string,
  user: Pick<User, "id" | "role" | "sectionId">,
): QuizView | null {
  const quiz = getDb().quizzes.find((item) => item.id === quizId);
  if (!quiz) return null;
  if (!canAccessSection(user, quiz.sectionId)) return null;
  if (user.role === "student" && !quiz.published) return null;
  return enrichQuiz(quiz, user);
}

export function getLeaderboard(quizId: string): LeaderboardRow[] {
  const attempts = getDb()
    .quizAttempts.filter((attempt) => attempt.quizId === quizId)
    .sort(
      (a, b) =>
        b.score - a.score ||
        a.timeTakenSeconds - b.timeTakenSeconds ||
        new Date(a.submittedAt).getTime() - new Date(b.submittedAt).getTime(),
    );

  return attempts.map((attempt, index) => ({
    rank: index + 1,
    userId: attempt.userId,
    userName: attempt.userName,
    score: attempt.score,
    total: attempt.total,
    percent: attempt.total ? Math.round((attempt.score / attempt.total) * 100) : 0,
    timeTakenSeconds: attempt.timeTakenSeconds,
    submittedAt: attempt.submittedAt,
  }));
}

export function getQuizStats(user: Pick<User, "id" | "role" | "sectionId">) {
  const quizzes = getQuizzesForUser(user);
  const now = Date.now();
  const attempts = getDb().quizAttempts.filter((attempt) =>
    canAccessSection(user, attempt.sectionId),
  );
  const mine = attempts.filter((attempt) => attempt.userId === user.id);
  const averageOf = (rows: QuizAttempt[]) =>
    rows.length
      ? Math.round(
          (rows.reduce((sum, attempt) => sum + (attempt.total ? attempt.score / attempt.total : 0), 0) /
            rows.length) *
            100,
        )
      : 0;

  return {
    total: quizzes.length,
    open: quizzes.filter((quiz) => quiz.published && now <= new Date(quiz.dueAt).getTime()).length,
    average: averageOf(mine),
    completed: mine.length,
    attempts: attempts.length,
    sectionAverage: averageOf(attempts),
  };
}

/* ------------------------------------------------------------------ */
/* Performance analytics                                               */
/* ------------------------------------------------------------------ */

function startOfWeek(date: Date): Date {
  const copy = new Date(date);
  const day = (copy.getDay() + 6) % 7;
  copy.setHours(0, 0, 0, 0);
  copy.setDate(copy.getDate() - day);
  return copy;
}

export function getPerformance(
  user: Pick<User, "id" | "role" | "sectionId">,
): PerformanceSummary {
  const db = getDb();
  const scoped = user.role === "admin" ? db.quizAttempts : db.quizAttempts.filter((attempt) => attempt.sectionId === user.sectionId);
  const attempts = user.role === "student" ? scoped.filter((attempt) => attempt.userId === user.id) : scoped;

  const submissions = user.role === "student"
    ? db.submissions.filter((submission) => submission.userId === user.id)
    : db.submissions.filter((submission) => (user.sectionId ? submission.sectionId === user.sectionId : true));

  const quizzes = user.role === "admin"
    ? db.quizzes
    : db.quizzes.filter((quiz) => quiz.sectionId === user.sectionId && quiz.published);

  const deadlines = db.deadlines.filter((deadline) =>
    user.role === "admin" || !user.sectionId ? true : deadline.sectionId === user.sectionId,
  );

  const quizAverage = attempts.length
    ? Math.round(
        (attempts.reduce((sum, attempt) => sum + (attempt.total ? attempt.score / attempt.total : 0), 0) /
          attempts.length) *
          100,
      )
    : 0;

  const deadlineMap = new Map(deadlines.map((deadline) => [deadline.id, deadline]));
  const onTime = submissions.filter((submission) => {
    const deadline = deadlineMap.get(submission.deadlineId);
    if (!deadline) return false;
    return new Date(submission.submittedAt).getTime() <= new Date(deadline.dueAt).getTime();
  }).length;

  const sections = user.role === "admin" ? db.sections : db.sections.filter((section) => section.id === user.sectionId);
  const studentCount = user.role === "student"
    ? 1
    : db.users.filter((person) => person.role === "student" && sections.some((section) => section.id === person.sectionId)).length;

  const points: PerformancePoint[] = [];
  const current = startOfWeek(new Date());
  for (let index = 5; index >= 0; index -= 1) {
    const start = new Date(current.getTime() - index * WEEK);
    const end = new Date(start.getTime() + WEEK);
    const weekAttempts = attempts.filter((attempt) => {
      const at = new Date(attempt.submittedAt).getTime();
      return at >= start.getTime() && at < end.getTime();
    });
    const weekSubmissions = submissions.filter((submission) => {
      const at = new Date(submission.submittedAt).getTime();
      return at >= start.getTime() && at < end.getTime();
    });
    points.push({
      label: start.toLocaleDateString("en-US", { month: "short", day: "numeric" }),
      quizAverage: weekAttempts.length
        ? Math.round(
            (weekAttempts.reduce((sum, attempt) => sum + (attempt.total ? attempt.score / attempt.total : 0), 0) /
              weekAttempts.length) *
              100,
          )
        : null,
      quizzes: weekAttempts.length,
      submissions: weekSubmissions.length,
    });
  }

  return {
    scope: user.role === "student" ? "personal" : "section",
    quizAverage,
    quizzesTaken: attempts.length,
    quizzesAvailable: quizzes.length * Math.max(1, studentCount),
    assignmentsSubmitted: submissions.length,
    assignmentsDue: deadlines.length * Math.max(1, studentCount),
    onTimeRate: submissions.length ? Math.round((onTime / submissions.length) * 100) : 0,
    points,
  };
}

/* ------------------------------------------------------------------ */
/* Notifications                                                       */
/* ------------------------------------------------------------------ */

export function getNotifications(
  user: Pick<User, "role" | "sectionId">,
  limit = 8,
): NotificationItem[] {
  const db = getDb();
  const now = Date.now();
  const docs = db.documents
    .filter((doc) => canAccessSection(user, doc.sectionId))
    .filter((doc) => now - new Date(doc.createdAt).getTime() < 7 * 86_400_000)
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
    .slice(0, 6)
    .map<NotificationItem>((doc) => ({
      id: `doc_${doc.id}`,
      kind: "document",
      title: doc.title,
      body: `${doc.uploaderName} uploaded a new PDF to ${enrichDocument(doc).subjectCode}.`,
      href: `/viewer/${doc.id}`,
      at: doc.createdAt,
    }));

  const deadlines = getDeadlines(user.sectionId, { limit: 100 })
    .filter((deadline) => {
      const due = new Date(deadline.dueAt).getTime();
      return due >= now && due - now <= 3 * 86_400_000;
    })
    .map<NotificationItem>((deadline) => ({
      id: `dl_${deadline.id}`,
      kind: "deadline",
      title: deadline.title,
      body: `${deadline.mandatory ? "Mandatory" : "Class"} deadline${deadline.subjectCode ? ` for ${deadline.subjectCode}` : ""}.`,
      href: "/calendar",
      at: deadline.dueAt,
    }));

  return [...deadlines, ...docs]
    .sort((a, b) => new Date(a.at).getTime() - new Date(b.at).getTime())
    .slice(0, limit);
}

/* ------------------------------------------------------------------ */
/* Audit history                                                       */
/* ------------------------------------------------------------------ */

export function getAuditLog(limit = 200): AuditEntry[] {
  return getDb()
    .auditLog.slice()
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
    .slice(0, limit);
}

export function getSectionSubmissions(sectionId: string | null): Submission[] {
  const db = getDb();
  return sectionId ? db.submissions.filter((submission) => submission.sectionId === sectionId) : db.submissions;
}
