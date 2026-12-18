import { useState } from 'react';
import { questionTypeOptions } from '../domain/constants';
import type { QuestionType } from '../domain/question';

export type PracticeList = 'sequence' | 'chapter' | 'random' | 'wrong' | 'favorite' | 'special';

export function PracticeNavigation({
  mode,
  practiceMode,
  specialQuestionType,
  wrongCount,
  favoriteCount,
  onSelectPractice,
  onSelectRandom,
  onSelectExam,
}: {
  mode: 'practice' | 'exam';
  practiceMode: PracticeList;
  specialQuestionType: QuestionType;
  wrongCount: number;
  favoriteCount: number;
  onSelectPractice: (list: Exclude<PracticeList, 'random'>) => void;
  onSelectRandom: () => void;
  onSelectExam: () => void;
}) {
  const [isOpen, setIsOpen] = useState(false);
  const selectedLabel = mode === 'exam'
    ? '模拟考试'
    : {
        sequence: '顺序练习',
        random: '随机练习',
        wrong: '错题本',
        favorite: '收藏夹',
        special: `专项练习 · ${questionTypeOptions.find((option) => option.type === specialQuestionType)?.label}`,
        chapter: '章节练习',
      }[practiceMode];

  function choose(action: () => void) {
    action();
    setIsOpen(false);
  }

  return (
    <nav
      className={`main-nav${isOpen ? ' is-open' : ''}`}
      aria-label="练习导航"
      onKeyDown={(event) => {
        if (event.key === 'Escape') setIsOpen(false);
      }}
    >
      <button
        type="button"
        className="nav-menu-toggle"
        aria-haspopup="menu"
        aria-expanded={isOpen}
        onClick={() => setIsOpen((open) => !open)}
      >
        <span>{selectedLabel}</span>
        <span className="nav-chevron" aria-hidden="true">{isOpen ? '▲' : '▼'}</span>
      </button>
      <div className="nav-items" role="menu">
        <button type="button" className={mode === 'practice' && practiceMode === 'sequence' ? 'active' : ''} onClick={() => choose(() => onSelectPractice('sequence'))} role="menuitem">顺序练习</button>
        <button type="button" className={mode === 'practice' && practiceMode === 'chapter' ? 'active' : ''} onClick={() => choose(() => onSelectPractice('chapter'))} role="menuitem">章节练习</button>
        <button type="button" className={mode === 'practice' && practiceMode === 'random' ? 'active' : ''} onClick={() => choose(onSelectRandom)} role="menuitem">随机练习</button>
        <button type="button" className={mode === 'practice' && practiceMode === 'wrong' ? 'active' : ''} onClick={() => choose(() => onSelectPractice('wrong'))} role="menuitem">错题本 <span className="nav-count">{wrongCount}</span></button>
        <button type="button" className={mode === 'practice' && practiceMode === 'favorite' ? 'active' : ''} onClick={() => choose(() => onSelectPractice('favorite'))} role="menuitem">收藏夹 <span className="nav-count">{favoriteCount}</span></button>
        <button type="button" className={mode === 'practice' && practiceMode === 'special' ? 'active' : ''} onClick={() => choose(() => onSelectPractice('special'))} role="menuitem">专项练习</button>
        <button type="button" className={mode === 'exam' ? 'active' : ''} onClick={() => choose(onSelectExam)} role="menuitem">模拟考试</button>
      </div>
    </nav>
  );
}
