import type { QuestionType } from '../../domain/question';
import { questionTypeOptions } from '../../domain/constants';
import type { WrongRecord } from '../../lib/storage';

export type WrongBookFilter = QuestionType | 'all';

export function WrongBookPanel({
  totalCount,
  selectedFilter,
  counts,
  currentRecord,
  onFilterChange,
  onRemoveCurrent,
}: {
  totalCount: number;
  selectedFilter: WrongBookFilter;
  counts: Record<WrongBookFilter, number>;
  currentRecord?: WrongRecord;
  onFilterChange: (filter: WrongBookFilter) => void;
  onRemoveCurrent: () => void;
}) {
  if (totalCount === 0) return null;

  return (
    <section className="wrong-book-panel" aria-label="错题本管理">
      <div className="wrong-book-summary">
        <strong>错题本</strong>
        <span>共 {totalCount} 题，当前筛选 {counts[selectedFilter]} 题</span>
        {currentRecord && (
          <span>本题错 {currentRecord.count} 次 · 最近 {new Date(currentRecord.lastWrongAt).toLocaleString()}</span>
        )}
        <button type="button" onClick={onRemoveCurrent}>从错题本移除本题</button>
      </div>
      <div className="wrong-book-filters" role="group" aria-label="错题题型筛选">
        <button
          type="button"
          className={selectedFilter === 'all' ? 'active' : ''}
          aria-pressed={selectedFilter === 'all'}
          onClick={() => onFilterChange('all')}
        >
          全部 <small>{counts.all} 题</small>
        </button>
        {questionTypeOptions.map(({ type, label }) => (
          <button
            key={type}
            type="button"
            className={selectedFilter === type ? 'active' : ''}
            aria-pressed={selectedFilter === type}
            disabled={counts[type] === 0}
            onClick={() => onFilterChange(type)}
          >
            {label} <small>{counts[type]} 题</small>
          </button>
        ))}
      </div>
    </section>
  );
}
