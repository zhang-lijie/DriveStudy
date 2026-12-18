// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  getWrongIds,
  loadProgress,
  loadWrongRecords,
  recordWrongAnswers,
  removeWrongRecords,
  saveWrongRecords,
  STORAGE_KEYS,
} from './storage';

describe('错题记录存储', () => {
  beforeEach(() => localStorage.clear());
  afterEach(() => localStorage.clear());

  it('重复答错会累加次数并更新时间', () => {
    const first = recordWrongAnswers({}, [{ id: 'q1' }], '2026-01-01T00:00:00.000Z');
    const second = recordWrongAnswers(first, [{ id: 'q1' }], '2026-01-02T00:00:00.000Z');

    expect(second.q1).toEqual({ count: 2, lastWrongAt: '2026-01-02T00:00:00.000Z' });
  });

  it('支持移除指定错题并持久化', () => {
    const records = recordWrongAnswers({}, [{ id: 'q1' }, { id: 'q2' }]);
    const remaining = removeWrongRecords(records, ['q1']);
    saveWrongRecords(remaining);

    expect(getWrongIds(remaining)).toEqual(['q2']);
    expect(Object.keys(loadWrongRecords())).toEqual(['q2']);
  });

  it('读取旧版本错题 ID 列表', () => {
    localStorage.setItem(STORAGE_KEYS.wrongRecords, JSON.stringify(['q1', 'q2']));

    expect(loadWrongRecords()).toEqual({
      q1: { count: 1, lastWrongAt: expect.any(String) },
      q2: { count: 1, lastWrongAt: expect.any(String) },
    });
  });

  it('从旧版进度字段迁移错题 ID', () => {
    localStorage.setItem(STORAGE_KEYS.progress, JSON.stringify({
      category: 'C1',
      currentIndex: 0,
      favoriteIds: [],
      wrongIds: ['q3'],
    }));

    expect(loadWrongRecords()).toEqual({
      q3: { count: 1, lastWrongAt: expect.any(String) },
    });
  });

  it('把旧 C3 占位进度迁移为三力测试分类', () => {
    localStorage.setItem(STORAGE_KEYS.progress, JSON.stringify({
      category: 'C3',
      currentIndex: 12,
      currentIndexByCategory: { C3: 12 },
      favoriteIds: [],
      wrongIds: [],
    }));

    expect(loadProgress()).toMatchObject({
      category: 'S1',
      currentIndex: 12,
      currentIndexByCategory: { C3: 12, S1: 12 },
    });
  });
});
