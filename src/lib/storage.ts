import type { LearningCategory, Question } from '../domain/question';

export const STORAGE_KEYS = {
  progress: 'drive-study-progress-v1',
  categoryMigration: 'drive-study-category-migration-v1',
  settings: 'drive-study-settings-v1',
  examHistory: 'drive-study-exam-history-v1',
  wrongRecords: 'drive-study-wrong-records-v1',
} as const;

export interface Progress {
  category: LearningCategory;
  currentIndex: number;
  currentIndexByCategory: Partial<Record<LearningCategory, number>>;
  favoriteIds: string[];
  wrongIds?: string[];
}

export interface WrongRecord {
  count: number;
  lastWrongAt: string;
}

export interface WrongBook {
  records: Record<string, WrongRecord>;
}

export interface WrongRecordInput {
  id: string;
  count?: number;
  lastWrongAt?: string;
}

export type ThemePreference = 'auto' | 'light' | 'dark';

export interface PracticeSettings {
  autoNextOnCorrect: boolean;
  autoReadQuestion: boolean;
  autoPlayExplanation: boolean;
  theme: ThemePreference;
}

export interface ExamResult {
  score: number;
  passScore: number;
  correctCount: number;
  wrongCount: number;
  unansweredCount: number;
  elapsedSeconds: number;
  reason: 'submitted' | 'timeout';
}

export interface ExamHistoryRecord extends ExamResult {
  id: string;
  category: LearningCategory;
  createdAt: string;
}

function loadJson<T>(key: string, fallback: T): T {
  try {
    const stored = localStorage.getItem(key);
    return stored ? JSON.parse(stored) as T : fallback;
  } catch {
    return fallback;
  }
}

function saveJson<T>(key: string, value: T): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Browser storage may be unavailable in private or restricted contexts.
  }
}

export function loadProgress(): Progress {
  const progress = loadJson<Partial<Progress>>(STORAGE_KEYS.progress, {});
  const hasMigrated = localStorage.getItem(STORAGE_KEYS.categoryMigration) === 's1-to-s1';
  const legacyCategory = hasMigrated ? undefined : progress.category ?? (progress as { licenseType?: LearningCategory }).licenseType;
  const category = legacyCategory === 'C3' ? 'S1' : legacyCategory ?? 'C1';
  const currentIndex = progress.currentIndex ?? 0;
  const migratedProgress: Progress = {
    category,
    currentIndex,
    currentIndexByCategory: progress.currentIndexByCategory
      ?? (progress as { currentIndexByLicense?: Partial<Record<LearningCategory, number>> }).currentIndexByLicense
      ?? { [category]: currentIndex },
    favoriteIds: progress.favoriteIds ?? [],
    wrongIds: progress.wrongIds ?? [],
  };
  if (legacyCategory === 'C3') {
    migratedProgress.currentIndexByCategory = {
      ...migratedProgress.currentIndexByCategory,
      S1: migratedProgress.currentIndexByCategory.C3 ?? currentIndex,
    };
  }
  if (!hasMigrated) {
    saveJson(STORAGE_KEYS.categoryMigration, 's1-to-s1');
    saveProgress(migratedProgress);
  }
  return migratedProgress;
}

export function saveProgress(progress: Progress): void {
  saveJson(STORAGE_KEYS.progress, progress);
}

export function loadSettings(): PracticeSettings {
  const settings = loadJson<Partial<PracticeSettings>>(STORAGE_KEYS.settings, {});
  return {
    autoNextOnCorrect: settings.autoNextOnCorrect ?? true,
    autoReadQuestion: settings.autoReadQuestion ?? false,
    autoPlayExplanation: settings.autoPlayExplanation ?? false,
    theme: settings.theme ?? 'auto',
  };
}

export function saveSettings(settings: PracticeSettings): void {
  saveJson(STORAGE_KEYS.settings, settings);
}

export function loadExamHistory(): ExamHistoryRecord[] {
  const history = loadJson<unknown>(STORAGE_KEYS.examHistory, []);
  return Array.isArray(history) ? history as ExamHistoryRecord[] : [];
}

export function saveExamHistory(history: ExamHistoryRecord[]): void {
  saveJson(STORAGE_KEYS.examHistory, history);
}

export function filterQuestionsByIds(questions: readonly Question[], ids: readonly string[]): Question[] {
  const idSet = new Set(ids);
  return questions.filter((question) => idSet.has(question.id));
}

export function mergeWrongIds(currentIds: readonly string[], addedIds: readonly string[]): string[] {
  return [...new Set([...currentIds, ...addedIds])];
}

export function loadWrongRecords(): Record<string, WrongRecord> {
  const storedValue = localStorage.getItem(STORAGE_KEYS.wrongRecords);
  const records = storedValue === null ? undefined : loadJson<unknown>(STORAGE_KEYS.wrongRecords, {});
  if (Array.isArray(records)) {
    return Object.fromEntries(records.map((id) => [
      String(id),
      { count: 1, lastWrongAt: new Date(0).toISOString() },
    ]));
  }
  if (typeof records === 'object' && records !== null) {
    return records as Record<string, WrongRecord>;
  }

  const legacyProgress = loadJson<Partial<Progress>>(STORAGE_KEYS.progress, {});
  return Object.fromEntries((legacyProgress.wrongIds ?? []).map((id) => [
    id,
    { count: 1, lastWrongAt: new Date(0).toISOString() },
  ]));
}

export function saveWrongRecords(records: Record<string, WrongRecord>): void {
  saveJson(STORAGE_KEYS.wrongRecords, records);
}

export function recordWrongAnswers(
  records: Readonly<Record<string, WrongRecord>>,
  answers: readonly WrongRecordInput[],
  answeredAt: string = new Date().toISOString(),
): Record<string, WrongRecord> {
  const next = { ...records };
  for (const answer of answers) {
    const existing = next[answer.id];
    next[answer.id] = {
      count: answer.count ?? (existing?.count ?? 0) + 1,
      lastWrongAt: answer.lastWrongAt ?? answeredAt,
    };
  }
  return next;
}

export function removeWrongRecords(
  records: Readonly<Record<string, WrongRecord>>,
  ids: readonly string[],
): Record<string, WrongRecord> {
  const next = { ...records };
  for (const id of ids) delete next[id];
  return next;
}

export function getWrongIds(records: Readonly<Record<string, WrongRecord>>): string[] {
  return Object.keys(records);
}

export function updateCurrentProgressIndex(progress: Progress, currentIndex: number): Progress {
  return {
    ...progress,
    currentIndex,
    currentIndexByCategory: {
      ...progress.currentIndexByCategory,
      [progress.category]: currentIndex,
    },
  };
}

export function switchProgressCategory(progress: Progress, category: LearningCategory): Progress {
  const savedProgress = updateCurrentProgressIndex(progress, progress.currentIndex);
  return {
    ...savedProgress,
    category,
    currentIndex: savedProgress.currentIndexByCategory[category] ?? 0,
  };
}
