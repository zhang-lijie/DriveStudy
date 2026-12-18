// @vitest-environment node
import { describe, expect, it } from 'vitest';
import {
  buildImportReport,
  normalizeLicenseTypes,
  selectQuestionsWithAnswers,
} from './bank-tools.mjs';

const question = (id, overrides = {}) => ({
  id,
  sourceType: '1',
  type: 'single',
  stem: `题干 ${id}`,
  options: [
    { id: 'A', text: 'A' },
    { id: 'B', text: 'B' },
  ],
  answers: ['A'],
  explanation: '解析',
  chapter: 1,
  categories: ['c1'],
  licenseTypes: ['C1'],
  media: {},
  ...overrides,
});

describe('题库导入工具', () => {
  it('三力测试分类映射到独立类别', () => {
    const result = normalizeLicenseTypes('s1');

    expect(result.licenseTypes).toEqual(['S1']);
    expect(result.unknownCategories).toEqual([]);
  });

  it('未知分类标记不会静默归入 C1', () => {
    const result = normalizeLicenseTypes('x9');

    expect(result.licenseTypes).toEqual([]);
    expect(result.unknownCategories).toEqual(['x9']);
  });

  it('报告重复 ID 和相同题目的不同答案', () => {
    const report = buildImportReport([
      question('1'),
      question('1'),
      question('2', { stem: '题干 1', answers: ['B'] }),
    ]);

    expect(report.duplicateIds).toEqual(['1']);
    expect(report.conflictingAnswers).toEqual([
      {
        key: expect.any(String),
        ids: ['1', '2'],
        answers: [['A'], ['B']],
      },
    ]);
  });

  it('剔除答案与选项不匹配的题目', () => {
    const questions = [
      question('1'),
      question('2', { type: 'judgment', options: [], answers: ['A'] }),
      question('3', { answers: [] }),
    ];

    expect(selectQuestionsWithAnswers(questions).map((item) => item.id)).toEqual(['1']);
  });
});
