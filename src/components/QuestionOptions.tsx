import type { Question } from '../domain/question';

const judgmentOptions = ['对', '错'];

export function QuestionOptions({
  question,
  selectedIds,
  ariaLabel,
  showResult = false,
  onSelect,
}: {
  question: Question;
  selectedIds: readonly string[];
  ariaLabel: string;
  showResult?: boolean;
  onSelect: (optionId: string) => void;
}) {
  return (
    <div className="options" role="group" aria-label={ariaLabel}>
      {question.options.length > 0 ? question.options.map((option) => {
        const isSelected = selectedIds.includes(option.id);
        const isCorrectOption = showResult && question.answers.includes(option.id);
        const isWrongSelection = showResult && isSelected && !question.answers.includes(option.id);
        return (
          <button
            key={option.id}
            type="button"
            className={[
              'option',
              isSelected ? 'selected' : '',
              isCorrectOption ? 'correct' : '',
              isWrongSelection ? 'wrong' : '',
            ].filter(Boolean).join(' ')}
            onClick={() => onSelect(option.id)}
            aria-pressed={isSelected}
          >
            <span className="option-id">{option.id}</span>
            <span>{option.text.replace(/^[A-D]:\s*/, '')}</span>
          </button>
        );
      }) : (
        <div className="judgment-options">
          {judgmentOptions.map((option) => (
            <button
              key={option}
              type="button"
              className={selectedIds.includes(option) ? 'option selected' : 'option'}
              onClick={() => onSelect(option)}
              aria-pressed={selectedIds.includes(option)}
            >
              {option}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
