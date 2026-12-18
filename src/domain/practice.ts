import type { LearningCategory, Question, QuestionType } from './question';

export function isQuestionAnswerCorrect(question: Question, selectedIds: string[]): boolean {
  const selected = new Set(selectedIds);
  const answers = new Set(question.answers);

  if (selected.size !== answers.size) return false;
  return [...selected].every((answer) => answers.has(answer as Question['answers'][number]));
}

export function filterQuestionsByLicense(
  questions: Question[],
  category: LearningCategory,
): Question[] {
  return questions.filter((question) => question.licenseTypes.includes(category));
}

export function filterQuestionsByType(questions: Question[], questionType: QuestionType): Question[] {
  return questions.filter((question) => question.type === questionType);
}

export function pickRandomQuestions(
  questions: readonly Question[],
  count: number,
  random: () => number = Math.random,
): Question[] {
  const pool = [...questions];
  for (let index = pool.length - 1; index > 0; index -= 1) {
    const randomIndex = Math.floor(random() * (index + 1));
    [pool[index], pool[randomIndex]] = [pool[randomIndex], pool[index]];
  }

  return pool.slice(0, Math.max(0, Math.min(count, pool.length)));
}
