import { getExamConfig, type ExamConfig } from '../domain/exam';
import type { LearningCategory } from '../domain/question';

export type ExamRule = Omit<ExamConfig, 'category' | 'questionWeights'>;

export const EXAM_STORAGE_KEY = 'drive-study-exam-session-v1';

export interface ExamSession {
  category: LearningCategory;
  questionIds: string[];
  answers: Record<string, string[]>;
  markedIds: string[];
  deadline: number;
  durationSeconds: number;
  updatedAt: string;
}

export function getExamRule(category: LearningCategory): ExamRule {
  const { category: _category, questionWeights: _questionWeights, ...rule } = getExamConfig(category);
  return rule;
}
