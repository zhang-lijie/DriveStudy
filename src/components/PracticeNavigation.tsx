import { useMemo } from 'react';
import { GlassTabs } from '@/components/liquid-glass';

export type PracticeList = 'sequence' | 'chapter' | 'random' | 'wrong' | 'favorite' | 'special';

export function PracticeNavigation({
  mode,
  practiceMode,
  wrongCount,
  favoriteCount,
  onSelectPractice,
  onSelectRandom,
  onSelectExam,
}: {
  mode: 'practice' | 'exam';
  practiceMode: PracticeList;
  wrongCount: number;
  favoriteCount: number;
  onSelectPractice: (list: Exclude<PracticeList, 'random'>) => void;
  onSelectRandom: () => void;
  onSelectExam: () => void;
}) {
  const options = useMemo(() => ([
    { value: 'sequence' as const, label: '顺序练习' },
    { value: 'chapter' as const, label: '章节练习' },
    { value: 'random' as const, label: '随机练习' },
    { value: 'wrong' as const, label: wrongCount > 0 ? `错题本 ${wrongCount}` : '错题本' },
    { value: 'favorite' as const, label: favoriteCount > 0 ? `收藏夹 ${favoriteCount}` : '收藏夹' },
    { value: 'special' as const, label: '专项练习' },
    { value: 'exam' as const, label: '模拟考试' },
  ]), [wrongCount, favoriteCount]);

  const selectedValue = mode === 'exam' ? 'exam' : practiceMode;

  function handleSelect(value: string) {
    if (value === 'exam') {
      onSelectExam();
      return;
    }
    if (value === 'random') {
      onSelectRandom();
      return;
    }
    onSelectPractice(value as Exclude<PracticeList, 'random'>);
  }

  return (
    <div className="main-nav">
      <GlassTabs
        aria-label="练习导航"
        options={options}
        value={selectedValue}
        onValueChange={handleSelect}
      />
    </div>
  );
}
