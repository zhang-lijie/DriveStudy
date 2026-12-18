import { chapterOptions } from '../../domain/constants';

export function ChapterPicker({
  counts,
  selectedChapter,
  onSelect,
}: {
  counts: Map<number, number>;
  selectedChapter: number | null;
  onSelect: (chapter: number | null) => void;
}) {
  return (
    <section className="chapter-picker" aria-label="章节练习">
      <div className="chapter-picker-heading">
        <strong>章节练习</strong>
        <span>按当前学习分类筛选章节</span>
      </div>
      <div className="chapter-options" role="group" aria-label="选择练习章节">
        <button
          type="button"
          className={selectedChapter === null ? 'active' : ''}
          aria-pressed={selectedChapter === null}
          onClick={() => onSelect(null)}
        >
          全部 <small>{[...counts.values()].reduce((total, count) => total + count, 0)} 题</small>
        </button>
        {chapterOptions.map((chapter) => (
          <button
            key={chapter}
            type="button"
            className={selectedChapter === chapter ? 'active' : ''}
            aria-pressed={selectedChapter === chapter}
            disabled={(counts.get(chapter) ?? 0) === 0}
            onClick={() => onSelect(chapter)}
          >
            第 {chapter} 章 <small>{counts.get(chapter) ?? 0} 题</small>
          </button>
        ))}
      </div>
    </section>
  );
}
