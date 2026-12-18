// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import App from './App';
import type { LearningCategory, Question, QuestionType } from './domain/question';

const STORAGE_KEY = 'drive-study-progress-v1';
const SETTINGS_KEY = 'drive-study-settings-v1';
const WRONG_RECORDS_KEY = 'drive-study-wrong-records-v1';

function createQuestion({
  id,
  stem,
  type,
  answers,
  licenseTypes,
  chapter = 1,
}: {
  id: string;
  stem: string;
  type: QuestionType;
  answers: Question['answers'];
  licenseTypes: LearningCategory[];
  chapter?: number;
}): Question {
  return {
    id,
    sourceType: 'test',
    type,
    stem,
    options: type === 'judgment'
      ? []
      : [
          { id: 'A', text: '选项 A' },
          { id: 'B', text: '选项 B' },
          { id: 'C', text: '选项 C' },
        ],
    answers,
    explanation: `${stem}解析`,
    chapter,
    categories: ['test'],
    licenseTypes,
    media: {},
  };
}

const questions: Question[] = [
  createQuestion({
    id: 's1-single',
    stem: '三力测试题',
    type: 'single',
    answers: ['B'],
    licenseTypes: ['S1'],
  }),
  createQuestion({
    id: 'c1-single',
    stem: 'C1 单选题',
    type: 'single',
    answers: ['A'],
    licenseTypes: ['C1'],
  }),
  createQuestion({
    id: 'c1-multiple',
    stem: 'C1 多选题',
    type: 'multiple',
    answers: ['A', 'B'],
    licenseTypes: ['C1'],
    chapter: 2,
  }),
  createQuestion({
    id: 'e-single',
    stem: 'E 单选题',
    type: 'single',
    answers: ['A'],
    licenseTypes: ['E'],
  }),
];

function saveProgress({
  category = 'C1',
  currentIndex = 0,
  favoriteIds = [],
  wrongIds = [],
}: {
  category?: LearningCategory;
  currentIndex?: number;
  favoriteIds?: string[];
  wrongIds?: string[];
} = {}) {
  localStorage.setItem(
    STORAGE_KEY,
    JSON.stringify({ category, currentIndex, favoriteIds, wrongIds }),
  );
  localStorage.setItem(
    WRONG_RECORDS_KEY,
    JSON.stringify(Object.fromEntries(wrongIds.map((id) => [id, { count: 1, lastWrongAt: '2026-01-01T00:00:00.000Z' }]))),
  );
}

function renderApp() {
  localStorage.setItem(
    SETTINGS_KEY,
    JSON.stringify({
      autoNextOnCorrect: false,
      autoReadQuestion: false,
      autoPlayExplanation: false,
    }),
  );
  vi.stubGlobal(
    'fetch',
    vi.fn().mockResolvedValue({
      ok: true,
      json: async () => questions,
    }),
  );

  return render(<App />);
}

async function openMenuItem(name: RegExp) {
  fireEvent.click(await screen.findByRole('menuitem', { name }));
}

function getPracticeOptions() {
  return within(screen.getByRole('group', { name: '答案选项' })).getAllByRole('button');
}

function getExamOptions() {
  return within(screen.getByRole('group', { name: '考试答案选项' })).getAllByRole('button');
}

function getAnsweredCount() {
  return screen.getByText('已作答题目').parentElement?.querySelector('strong')?.textContent;
}

function readWrongIds() {
  return Object.keys(JSON.parse(localStorage.getItem(WRONG_RECORDS_KEY) ?? '{}'));
}

beforeEach(() => {
  localStorage.clear();
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('练习列表状态', () => {
  it.each([
    ['错题本', /错题本/, { wrongIds: ['c1-single', 'c1-multiple'] }],
    ['收藏夹', /收藏夹/, { favoriteIds: ['c1-single', 'c1-multiple'] }],
  ])('%s切换题目后重置答题状态', async (_label, menuName, savedIds) => {
    saveProgress(savedIds);
    renderApp();

    await openMenuItem(menuName);
    expect(screen.getByRole('heading', { level: 2, name: 'C1 单选题' })).toBeInTheDocument();

    fireEvent.click(getPracticeOptions()[1]);
    fireEvent.click(screen.getByRole('button', { name: '确认答案' }));
    expect(screen.getByText('回答错误')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: '下一题' }));

    expect(screen.getByRole('heading', { level: 2, name: 'C1 多选题' })).toBeInTheDocument();
    expect(screen.queryByText('回答错误')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: '确认答案' })).toBeDisabled();

    fireEvent.click(getPracticeOptions()[0]);
    expect(screen.getByRole('button', { name: '确认答案' })).toBeEnabled();
  });

  it('空错题本中仍可进入模拟考试', async () => {
    saveProgress();
    renderApp();

    await openMenuItem(/错题本/);
    expect(screen.getByText('错题本暂为空，答错题目后会自动加入。')).toBeInTheDocument();

    await openMenuItem(/模拟考试/);

    expect(screen.getByRole('group', { name: '考试答案选项' })).toBeInTheDocument();
    expect(screen.queryByText('错题本暂为空，答错题目后会自动加入。')).not.toBeInTheDocument();
  });

  it('收藏夹取消当前收藏后重置答题状态', async () => {
    saveProgress({ favoriteIds: ['c1-single', 'c1-multiple'] });
    renderApp();

    await openMenuItem(/收藏夹/);
    fireEvent.click(getPracticeOptions()[1]);
    fireEvent.click(screen.getByRole('button', { name: '确认答案' }));
    expect(screen.getByText('回答错误')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: '★ 已收藏' }));

    expect(screen.getByRole('heading', { level: 2, name: 'C1 多选题' })).toBeInTheDocument();
    expect(screen.queryByText('回答错误')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: '确认答案' })).toBeDisabled();
  });

  it('随机练习切换驾照后使用新驾照题库', async () => {
    vi.spyOn(Math, 'random').mockReturnValue(0);
    saveProgress();
    renderApp();

    await openMenuItem(/随机练习/);
    expect(screen.getByRole('heading', { level: 2, name: 'C1 多选题' })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: '设置' }));
    fireEvent.change(screen.getByLabelText('学习分类'), { target: { value: 'E' } });

    expect(screen.getByRole('heading', { level: 2, name: 'E 单选题' })).toBeInTheDocument();
    expect(screen.getByLabelText('练习进度')).toHaveTextContent('1 / 1');
  });

  it('切换驾照时保留各自的顺序练习进度', async () => {
    saveProgress({ currentIndex: 1 });
    renderApp();

    await screen.findByRole('heading', { level: 2, name: 'C1 多选题' });

    fireEvent.click(screen.getByRole('button', { name: '设置' }));
    fireEvent.change(screen.getByLabelText('学习分类'), { target: { value: 'E' } });
    expect(screen.getByRole('heading', { level: 2, name: 'E 单选题' })).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText('学习分类'), { target: { value: 'C1' } });
    expect(screen.getByRole('heading', { level: 2, name: 'C1 多选题' })).toBeInTheDocument();
  });

  it('设置中三力测试作为独立学习分类且不在驾照选项中', async () => {
    saveProgress();
    renderApp();
    await screen.findByRole('heading', { level: 2, name: 'C1 单选题' });

    fireEvent.click(screen.getByRole('button', { name: '设置' }));
    const select = screen.getByLabelText('学习分类');

    expect(within(select).getByRole('option', { name: '三力测试' })).toBeInTheDocument();
    expect(within(select).queryByRole('option', { name: 'C3' })).not.toBeInTheDocument();

    fireEvent.change(select, { target: { value: 'S1' } });
    expect(screen.getByRole('heading', { level: 2, name: '三力测试题' })).toBeInTheDocument();
  });

  it('错题本可按题型筛选并移除当前题目', async () => {
    saveProgress({ wrongIds: ['c1-single', 'c1-multiple'] });
    renderApp();

    await openMenuItem(/错题本/);
    expect(screen.getByText('共 2 题，当前筛选 2 题')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /单选题 1 题/ }));
    expect(screen.getByRole('heading', { level: 2, name: 'C1 单选题' })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: '从错题本移除本题' }));
    expect(screen.getByText('共 1 题，当前筛选 0 题')).toBeInTheDocument();
    expect(readWrongIds()).toEqual(['c1-multiple']);
  });

  it('错题本答对后自动销题', async () => {
    saveProgress({ wrongIds: ['c1-single', 'c1-multiple'] });
    renderApp();

    await openMenuItem(/错题本/);
    fireEvent.click(getPracticeOptions()[0]);
    fireEvent.click(screen.getByRole('button', { name: '确认答案' }));

    expect(readWrongIds()).toEqual(['c1-multiple']);
    expect(screen.getByText('共 1 题，当前筛选 1 题')).toBeInTheDocument();
  });

  it('收藏夹支持批量移除所选题目', async () => {
    saveProgress({ favoriteIds: ['c1-single', 'c1-multiple'] });
    renderApp();

    await openMenuItem(/收藏夹/);
    expect(screen.getByText('已选 0 / 2 题')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: '全选' }));
    expect(screen.getByText('已选 2 / 2 题')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: '移除所选' }));
    expect(screen.getByText('收藏夹暂为空，请先收藏需要复习的题目。')).toBeInTheDocument();
    expect(JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '{}').favoriteIds).toEqual([]);
  });

  it('章节练习只显示所选章节题目', async () => {
    saveProgress();
    renderApp();

    await openMenuItem(/章节练习/);
    fireEvent.click(screen.getByRole('button', { name: /第 2 章/ }));

    expect(screen.getByLabelText('练习进度')).toHaveTextContent('1 / 1');
    expect(screen.getByText('章节练习 · 第 2 章')).toBeInTheDocument();
  });
});

describe('模拟考试', () => {
  it('多选题取消全部选项后不计入已作答题目', async () => {
    vi.spyOn(Math, 'random').mockReturnValue(0);
    saveProgress();
    renderApp();

    await openMenuItem(/模拟考试/);
    const firstOption = getExamOptions()[0];
    fireEvent.click(firstOption);
    expect(getAnsweredCount()).toBe('1 / 2');

    fireEvent.click(firstOption);

    expect(getAnsweredCount()).toBe('0 / 2');
  });

  it('有未答题时取消交卷不会提交考试', async () => {
    saveProgress();
    renderApp();

    await openMenuItem(/模拟考试/);
    fireEvent.click(screen.getByRole('button', { name: '交卷' }));

    expect(screen.getByRole('alertdialog', { name: '确认交卷？' })).toHaveTextContent('还有 2 道题未作答。');
    fireEvent.click(screen.getByRole('button', { name: '继续答题' }));

    expect(screen.getByRole('group', { name: '考试答案选项' })).toBeInTheDocument();
    expect(screen.queryByText('考试已交卷')).not.toBeInTheDocument();
  });

  it('未答题不会进入错题本', async () => {
    saveProgress();
    renderApp();

    await openMenuItem(/模拟考试/);
    fireEvent.click(screen.getByRole('button', { name: '交卷' }));

    expect(screen.getByRole('alertdialog', { name: '确认交卷？' })).toHaveTextContent('还有 2 道题未作答。');
    fireEvent.click(screen.getByRole('button', { name: '确认交卷' }));

    expect(screen.getByText('考试已交卷')).toBeInTheDocument();
    expect(screen.getByText('答错').nextElementSibling).toHaveTextContent('0');
    expect(screen.getByText('未答').nextElementSibling).toHaveTextContent('2');
    expect(screen.queryByRole('button', { name: '查看错题本' })).not.toBeInTheDocument();
    expect(readWrongIds()).toEqual([]);
  });

  it('只把已作答且答错的题目加入错题本', async () => {
    vi.spyOn(Math, 'random').mockReturnValue(0);
    saveProgress();
    renderApp();

    await openMenuItem(/模拟考试/);
    fireEvent.click(getExamOptions()[2]);
    fireEvent.click(screen.getByRole('button', { name: '交卷' }));
    fireEvent.click(screen.getByRole('button', { name: '确认交卷' }));

    expect(screen.getByText('答错').nextElementSibling).toHaveTextContent('1');
    expect(screen.getByText('未答').nextElementSibling).toHaveTextContent('1');
    expect(readWrongIds()).toEqual(['c1-multiple']);
  });

  it('超时交卷时未答题不会进入错题本', async () => {
    saveProgress();
    renderApp();
    await screen.findByRole('menuitem', { name: /模拟考试/ });

    const intervalCallbacks: Array<() => void> = [];
    vi.spyOn(window, 'setInterval').mockImplementation((handler) => {
      if (typeof handler === 'function') intervalCallbacks.push(handler as () => void);
      return 1;
    });
    const nowSpy = vi.spyOn(Date, 'now').mockReturnValue(0);

    fireEvent.click(screen.getByRole('menuitem', { name: /模拟考试/ }));
    expect(screen.getByRole('group', { name: '考试答案选项' })).toBeInTheDocument();

    nowSpy.mockReturnValue(45 * 60 * 1000);
    act(() => intervalCallbacks.at(-1)?.());

    expect(screen.getByText('考试时间到，已自动交卷')).toBeInTheDocument();
    expect(screen.getByText('答错').nextElementSibling).toHaveTextContent('0');
    expect(screen.getByText('未答').nextElementSibling).toHaveTextContent('2');
    expect(readWrongIds()).toEqual([]);
  });

  it('重新考试会重新抽取题目顺序', async () => {
    vi.spyOn(Math, 'random').mockReturnValueOnce(0).mockReturnValueOnce(0.999);
    saveProgress();
    renderApp();

    await openMenuItem(/模拟考试/);
    expect(screen.getByRole('heading', { level: 2, name: 'C1 多选题' })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: '交卷' }));
    fireEvent.click(screen.getByRole('button', { name: '确认交卷' }));
    fireEvent.click(screen.getByRole('button', { name: '重新考试' }));

    expect(screen.getByRole('heading', { level: 2, name: 'C1 单选题' })).toBeInTheDocument();
    expect(screen.getByText('第 1 题')).toBeInTheDocument();
  });

  it('刷新后直接进入未完成的考试', async () => {
    vi.spyOn(Math, 'random').mockReturnValue(0);
    saveProgress();
    localStorage.setItem('drive-study-exam-session-v1', JSON.stringify({
      category: 'C1',
      questionIds: ['c1-single', 'c1-multiple'],
      answers: { 'c1-multiple': ['A'] },
      markedIds: ['c1-single'],
      deadline: Date.now() + 30 * 60 * 1000,
      durationSeconds: 2700,
      updatedAt: '2026-01-01T00:00:00.000Z',
    }));
    renderApp();

    expect(await screen.findByRole('heading', { level: 2, name: 'C1 单选题' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '⚑ 已标记' })).toBeInTheDocument();
    expect(getAnsweredCount()).toBe('1 / 2');
  });
});
