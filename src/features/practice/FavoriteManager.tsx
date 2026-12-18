import type { Question } from '../../domain/question';

function getFavoriteLabel(question: Question | undefined, id: string): string {
  if (!question) return id;
  return question.stem.length > 20 ? `${question.stem.slice(0, 20)}…` : question.stem;
}

export function FavoriteManager({
  questions,
  selectedIds,
  onToggle,
  onSelectAll,
  onClearSelected,
}: {
  questions: Question[];
  selectedIds: string[];
  onToggle: (id: string) => void;
  onSelectAll: () => void;
  onClearSelected: () => void;
}) {
  if (questions.length === 0) return null;

  return (
    <section className="favorite-manager" aria-label="收藏夹管理">
      <div className="favorite-manager-heading">
        <strong>收藏夹管理</strong>
        <span>已选 {selectedIds.length} / {questions.length} 题</span>
        <button type="button" onClick={onSelectAll}>
          {selectedIds.length === questions.length ? '取消全选' : '全选'}
        </button>
        <button type="button" onClick={onClearSelected} disabled={selectedIds.length === 0}>
          移除所选
        </button>
      </div>
      <div className="favorite-options">
        {questions.map((question) => (
          <label key={question.id} className="favorite-option">
            <input
              type="checkbox"
              checked={selectedIds.includes(question.id)}
              onChange={() => onToggle(question.id)}
            />
            <span>{getFavoriteLabel(question, question.id)}</span>
          </label>
        ))}
      </div>
    </section>
  );
}
