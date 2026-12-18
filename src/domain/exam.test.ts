import { describe, expect, it } from 'vitest';
import { calculateScore, getExamConfig, isExamRuleConfirmed, isPassed, summarizeExamAnswers } from './exam';
import type { Question } from './question';

function createQuestion(id: string, answer: Question['answers'][number]): Question {
  return {
    id,
    sourceType: 'test',
    type: 'single',
    stem: id,
    options: [
      { id: 'A', text: 'A' },
      { id: 'B', text: 'B' },
    ],
    answers: [answer],
    explanation: '解析',
    chapter: 1,
    categories: ['test'],
    licenseTypes: ['C1'],
    media: {},
  };
}

describe('考试规则', () => {
  const weights = { single: 1, multiple: 2, judgment: 1 };

  it('按题型分值累加成绩', () => {
    const score = calculateScore(
      [
        { questionType: 'single' },
        { questionType: 'multiple' },
      ],
      weights,
    );

    expect(score).toBe(3);
  });

  it('达到及格分时通过', () => {
    expect(isPassed(90, 90)).toBe(true);
    expect(isPassed(89, 90)).toBe(false);
  });

  it('只统计已作答题目并将已答错题目加入错题', () => {
    const summary = summarizeExamAnswers(
      [
        createQuestion('correct', 'A'),
        createQuestion('wrong', 'A'),
        createQuestion('unanswered', 'A'),
      ],
      {
        correct: ['A'],
        wrong: ['B'],
        unanswered: [],
      },
    );

    expect(summary).toEqual({
      answeredCount: 2,
      correctCount: 1,
      wrongCount: 1,
      unansweredCount: 1,
      wrongIds: ['wrong'],
      correctAnswers: [{ questionType: 'single' }],
    });
  });

  it('考试配置提供题型权重并保留待确认状态', () => {
    const config = getExamConfig('C1');

    expect(config.questionWeights).toEqual({ single: 1, multiple: 1, judgment: 1 });
    expect(config.ruleStatus).toBe('pending-confirmation');
    expect(calculateScore(
      [{ questionType: 'single' }, { questionType: 'multiple' }],
      config.questionWeights,
    )).toBe(2);
  });

  it('三力测试使用独立分类并保留待确认规则', () => {
    const config = getExamConfig('S1');

    expect(config.category).toBe('S1');
    expect(config.ruleStatus).toBe('pending-confirmation');
    expect(isExamRuleConfirmed('S1')).toBe(false);
  });
});
