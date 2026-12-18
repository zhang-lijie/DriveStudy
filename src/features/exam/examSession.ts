import { EXAM_STORAGE_KEY, type ExamSession } from '../../data/examRules';

export function loadExamSession(): ExamSession | null {
  try {
    const stored = localStorage.getItem(EXAM_STORAGE_KEY);
    if (!stored) return null;
    const session = JSON.parse(stored) as ExamSession;
    if (!Array.isArray(session.questionIds) || typeof session.deadline !== 'number') return null;
    const category = session.category ?? (session as { licenseType?: ExamSession['category'] }).licenseType;
    if (!category) return null;
    return { ...session, category };
  } catch {
    return null;
  }
}

export function saveExamSession(session: ExamSession): void {
  try {
    localStorage.setItem(EXAM_STORAGE_KEY, JSON.stringify(session));
  } catch {
    // Browser storage may be unavailable in private or restricted contexts.
  }
}

export function clearExamSession(): void {
  try {
    localStorage.removeItem(EXAM_STORAGE_KEY);
  } catch {
    // Browser storage may be unavailable in private or restricted contexts.
  }
}
