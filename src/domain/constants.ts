import type { LearningCategory, QuestionType } from './question';

export interface LearningCategoryOption {
  value: LearningCategory;
  label: string;
  group: 'license' | 'ability';
}

export const selectableLearningCategories: Array<Omit<LearningCategoryOption, 'value'> & { value: Exclude<LearningCategory, 'UNKNOWN'> }> = [
  { value: 'C1', label: 'C1', group: 'license' },
  { value: 'C2', label: 'C2', group: 'license' },
  { value: 'A1', label: 'A1', group: 'license' },
  { value: 'A2', label: 'A2', group: 'license' },
  { value: 'B1', label: 'B1', group: 'license' },
  { value: 'B2', label: 'B2', group: 'license' },
  { value: 'D', label: 'D', group: 'license' },
  { value: 'E', label: 'E', group: 'license' },
  { value: 'F', label: 'F', group: 'license' },
  { value: 'S1', label: '三力测试', group: 'ability' },
];

export function getCategoryLabel(category: LearningCategory): string {
  return selectableLearningCategories.find((item) => item.value === category)?.label ?? category;
}

export const questionTypeOptions: Array<{ type: QuestionType; label: string }> = [
  { type: 'single', label: '单选题' },
  { type: 'multiple', label: '多选题' },
  { type: 'judgment', label: '判断题' },
];

export const chapterOptions = [1, 2, 3, 4, 5, 6, 7, 9];
