// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { EXAM_STORAGE_KEY } from '../../data/examRules';
import { clearExamSession, loadExamSession, saveExamSession } from './examSession';

describe('考试会话恢复', () => {
  beforeEach(() => localStorage.clear());
  afterEach(() => localStorage.clear());

  it('刷新后恢复题目、答案与截止时间', () => {
    const session = {
      category: 'C1' as const,
      questionIds: ['q1', 'q2'],
      answers: { q1: ['A'] },
      markedIds: ['q2'],
      deadline: 123456789,
      durationSeconds: 2700,
      updatedAt: '2026-01-01T00:00:00.000Z',
    };
    saveExamSession(session);

    expect(loadExamSession()).toEqual(session);
  });

  it('兼容旧会话中的驾照类型字段', () => {
    localStorage.setItem(EXAM_STORAGE_KEY, JSON.stringify({
      licenseType: 'C1',
      questionIds: ['q1'],
      answers: {},
      markedIds: [],
      deadline: 123456789,
      durationSeconds: 2700,
      updatedAt: '2026-01-01T00:00:00.000Z',
    }));

    expect(loadExamSession()).toMatchObject({ category: 'C1', questionIds: ['q1'] });
  });

  it('清除后不再返回旧会话', () => {
    localStorage.setItem(EXAM_STORAGE_KEY, 'invalid');
    clearExamSession();

    expect(loadExamSession()).toBeNull();
  });
});
