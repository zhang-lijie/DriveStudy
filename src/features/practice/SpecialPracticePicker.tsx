import { questionTypeOptions } from '../../domain/constants';
import type { QuestionType } from '../../domain/question';

export function SpecialPracticePicker({
  selectedType,
  counts,
  onSelect,
}: {
  selectedType: QuestionType;
  counts: Record<QuestionType, number>;
  onSelect: (questionType: QuestionType) => void;
}) {
  return (
    <section className="special-practice-picker" aria-label="专项练习题型">
      <div>
        <strong>选择练习题型</strong>
        <span>仅练习当前学习分类对应的题目</span>
      </div>
      <div className="special-practice-options" role="group" aria-label="选择专项题型">
        {questionTypeOptions.map(({ type, label }) => (
          <button
            key={type}
            type="button"
            className={selectedType === type ? 'active' : ''}
            aria-pressed={selectedType === type}
            disabled={counts[type] === 0}
            onClick={() => onSelect(type)}
          >
            <span>{label}</span>
            <small>{counts[type]} 题</small>
          </button>
        ))}
      </div>
    </section>
  );
}
