export type Role = "admin" | "teacher" | "cr" | "student";

export type DocCategory = "assignments" | "notes" | "question-banks";

export type AnnotationType = "highlight" | "note";

export interface Section {
  id: string;
  name: string;
  code: string;
  program: string;
  semester: number;
  advisorId?: string;
  createdAt: string;
}

export interface User {
  id: string;
  name: string;
  username: string;
  email: string;
  role: Role;
  sectionId: string | null;
  passwordHash: string;
  title?: string;
  createdAt: string;
}

export interface Subject {
  id: string;
  name: string;
  code: string;
  sectionId: string;
  color: string;
  createdAt: string;
}

export interface StoredDocument {
  id: string;
  subjectId: string;
  sectionId: string;
  category: DocCategory;
  title: string;
  description?: string;
  filename: string;
  storedName: string;
  size: number;
  pages: number;
  uploaderId: string;
  uploaderName: string;
  uploaderRole: Role;
  views: number;
  downloads: number;
  createdAt: string;
}

export interface HighlightRect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface Annotation {
  id: string;
  documentId: string;
  userId: string;
  userName: string;
  userRole: Role;
  type: AnnotationType;
  page: number;
  /** Normalised rectangles (0-1) for highlight annotations. */
  rects?: HighlightRect[];
  /** Normalised anchor point for sticky notes. */
  x?: number;
  y?: number;
  color: string;
  /** Selected text for highlights. */
  quote?: string;
  /** Body copy for sticky notes or comments on highlights. */
  note?: string;
  isPublic: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface Deadline {
  id: string;
  sectionId: string;
  subjectId?: string;
  title: string;
  description?: string;
  dueAt: string;
  createdBy: string;
  creatorName: string;
  creatorRole: Role;
  mandatory: boolean;
  createdAt: string;
}

export interface Task {
  id: string;
  userId: string;
  title: string;
  notes?: string;
  date: string; // YYYY-MM-DD
  time?: string; // HH:mm
  done: boolean;
  createdAt: string;
}

export type AuditTarget =
  | "user"
  | "credentials"
  | "section"
  | "subject"
  | "document"
  | "deadline"
  | "quiz"
  | "submission";

export interface AuditEntry {
  id: string;
  actorId: string;
  actorName: string;
  actorRole: Role;
  action: string;
  targetType: AuditTarget;
  targetId?: string;
  targetLabel: string;
  summary: string;
  metadata?: Record<string, string | number | boolean | null>;
  createdAt: string;
}

export interface QuizQuestion {
  id: string;
  prompt: string;
  options: string[];
  correctIndex: number;
}

export interface Quiz {
  id: string;
  sectionId: string;
  subjectId: string;
  title: string;
  description?: string;
  questions: QuizQuestion[];
  timeLimitMinutes: number;
  opensAt?: string;
  dueAt: string;
  published: boolean;
  createdBy: string;
  creatorName: string;
  createdAt: string;
}

export interface QuizAttempt {
  id: string;
  quizId: string;
  quizTitle: string;
  sectionId: string;
  userId: string;
  userName: string;
  answers: number[];
  score: number;
  total: number;
  timeTakenSeconds: number;
  submittedAt: string;
}

export interface Submission {
  id: string;
  deadlineId: string;
  sectionId: string;
  userId: string;
  userName: string;
  submittedAt: string;
}

export interface Database {
  version: number;
  sections: Section[];
  users: User[];
  subjects: Subject[];
  documents: StoredDocument[];
  annotations: Annotation[];
  deadlines: Deadline[];
  tasks: Task[];
  quizzes: Quiz[];
  quizAttempts: QuizAttempt[];
  submissions: Submission[];
  auditLog: AuditEntry[];
}
