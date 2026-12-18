import { isQuestionAnswerCorrect } from './practice';
import { getCategoryLabel } from './constants';
import type { LearningCategory, Question, QuestionType } from './question';
import licenseConfig from '../data/licenseConfig.json';

export interface ExamConfig {
  category: LearningCategory;
  questionCount: number;
  durationMinutes: number;
  passScore: number;
  maxScore: number;
  questionWeights: Record<QuestionType, number>;
  ruleStatus: 'confirmed' | 'pending-confirmation';
}

export const UNRESOLVED_LICENSE_TYPE = licenseConfig.unresolvedLicenseType as LearningCategory;

export interface ExamSummary {
  answeredCount: number;
  correctCount: number;
  wrongCount: number;
  unansweredCount: number;
  wrongIds: string[];
  correctAnswers: Array<{ questionType: QuestionType }>;
}

export function summarizeExamAnswers(
  questions: readonly Question[],
  answers: Readonly<Record<string, readonly string[]>>,
): ExamSummary {
  const summary: ExamSummary = {
    answeredCount: 0,
    correctCount: 0,
    wrongCount: 0,
    unansweredCount: 0,
    wrongIds: [],
    correctAnswers: [],
  };

  for (const question of questions) {
    const selectedIds = answers[question.id] ?? [];
    if (selectedIds.length === 0) {
      summary.unansweredCount += 1;
      continue;
    }

    summary.answeredCount += 1;
    if (isQuestionAnswerCorrect(question, [...selectedIds])) {
      summary.correctCount += 1;
      summary.correctAnswers.push({ questionType: question.type });
    } else {
      summary.wrongCount += 1;
      summary.wrongIds.push(question.id);
    }
  }

  return summary;
}

export function calculateScore(
  correctAnswers: ReadonlyArray<{ questionType: QuestionType }>,
  weights: Record<QuestionType, number>,
): number {
  return correctAnswers.reduce(
    (total, answer) => total + weights[answer.questionType],
    0,
  );
}

export function isPassed(score: number, passScore: number): boolean {
  return score >= passScore;
}

const defaultExamConfig: ExamConfig = {
  category: 'C1',
  questionCount: 100,
  durationMinutes: 45,
  passScore: 90,
  maxScore: 100,
  questionWeights: { single: 1, multiple: 1, judgment: 1 },
  ruleStatus: 'pending-confirmation',
};

export function getExamConfig(category: LearningCategory): ExamConfig {
  return { ...defaultExamConfig, category };
}

export function isExamRuleConfirmed(category: LearningCategory): boolean {
  return category === 'C1' && getExamConfig(category).ruleStatus === 'confirmed';
}

export { getCategoryLabel };
