import { describe, expect, it } from 'vitest';
import {
  filterQuestionsByType,
  isQuestionAnswerCorrect,
  pickRandomQuestions,
} from './practice';
import type { Question } from './question';

const question: Question = {
  id: 'test',
  sourceType: '1',
  type: 'multiple',
  stem: '请选择正确答案',
  options: [
    { id: 'A', text: '答案一' },
    { id: 'B', text: '答案二' },
  ],
  answers: ['A', 'B'],
  explanation: 'A 和 B 都正确',
  chapter: 1,
  categories: ['test'],
  licenseTypes: ['C1'],
  media: {},
};

describe('练习答题规则', () => {
  it('专项练习只包含所选题型', () => {
    const singleQuestion = { ...question, id: 'single', type: 'single' as const };
    const judgmentQuestion = { ...question, id: 'judgment', type: 'judgment' as const };

    expect(filterQuestionsByType([question, singleQuestion, judgmentQuestion], 'single')).toEqual([singleQuestion]);
    expect(filterQuestionsByType([question, singleQuestion, judgmentQuestion], 'judgment')).toEqual([judgmentQuestion]);
  });

  it('答案顺序不同但集合相同时仍应正确', () => {
    expect(isQuestionAnswerCorrect(question, ['B', 'A'])).toBe(true);
  });

  it('漏选或多选都应错误', () => {
    expect(isQuestionAnswerCorrect(question, ['A'])).toBe(false);
    expect(isQuestionAnswerCorrect(question, ['A', 'B', 'C'])).toBe(false);
  });

  it('随机抽题不修改原题库并遵守数量上限', () => {
    const source = [
      question,
      { ...question, id: 'second' },
      { ...question, id: 'third' },
    ];

    const picked = pickRandomQuestions(source, 2, () => 0);

    expect(picked.map((item) => item.id)).toEqual(['second', 'third']);
    expect(source.map((item) => item.id)).toEqual(['test', 'second', 'third']);
    expect(pickRandomQuestions(source, 10, () => 0)).toHaveLength(3);
  });
});
