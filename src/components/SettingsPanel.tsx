import { getCategoryLabel, selectableLearningCategories } from '../domain/constants';
import type { LearningCategory } from '../domain/question';
import type { ExamHistoryRecord, PracticeSettings } from '../lib/storage';

export function SettingsPanel({
  category,
  settings,
  examHistory,
  isExamActive,
  hasExplanationAudio,
  onClose,
  onSelectCategory,
  onSettingChange,
  onClearExamHistory,
  onClearFavorites,
  onClearLearningData,
}: {
  category: LearningCategory;
  settings: PracticeSettings;
  examHistory: ExamHistoryRecord[];
  isExamActive: boolean;
  hasExplanationAudio: boolean;
  onClose: () => void;
  onSelectCategory: (category: LearningCategory) => void;
  onSettingChange: (changes: Partial<PracticeSettings>) => void;
  onClearExamHistory: () => void;
  onClearFavorites: () => void;
  onClearLearningData: () => void;
}) {
  return (
    <>
      <button type="button" className="settings-backdrop" aria-label="关闭设置" onClick={onClose} />
      <section className="settings-panel" id="practice-settings" aria-label="练习设置">
        <div className="settings-panel-header">
          <h2>设置</h2>
          <button type="button" className="settings-close" onClick={onClose}>关闭</button>
        </div>
        <label className="setting-select">
          <span>学习分类</span>
          <select
            value={category}
            disabled={isExamActive}
            onChange={(event) => onSelectCategory(event.target.value as LearningCategory)}
          >
            {selectableLearningCategories.map((item) => (
              <option key={item.value} value={item.value}>{item.label}</option>
            ))}
          </select>
        </label>
        {isExamActive && <p className="settings-note">考试进行中，暂不能切换学习分类。</p>}
        <label className="setting-toggle">
          <span>
            <strong>答对自动下一题</strong>
            <small>答对后等待 0.9 秒自动进入下一题</small>
          </span>
          <input
            type="checkbox"
            checked={settings.autoNextOnCorrect}
            onChange={(event) => onSettingChange({ autoNextOnCorrect: event.target.checked })}
          />
        </label>
        <label className="setting-toggle">
          <span>
            <strong>自动阅读题目</strong>
            <small>切换题目时自动播放题目朗读</small>
          </span>
          <input
            type="checkbox"
            checked={settings.autoReadQuestion}
            onChange={(event) => onSettingChange({ autoReadQuestion: event.target.checked })}
          />
        </label>
        <label className="setting-toggle">
          <span>
            <strong>自动播放讲解</strong>
            <small>
              {hasExplanationAudio
                ? '答题后自动播放讲解音频；没有音频时朗读解析文字'
                : '答题后使用浏览器语音自动朗读解析文字'}
            </small>
          </span>
          <input
            type="checkbox"
            checked={settings.autoPlayExplanation}
            onChange={(event) => onSettingChange({ autoPlayExplanation: event.target.checked })}
          />
        </label>
        <div className="exam-history">
          <div className="exam-history-heading">
            <strong>考试记录（最近 20 次）</strong>
            {examHistory.length > 0 && (
              <button type="button" onClick={onClearExamHistory}>清除记录</button>
            )}
          </div>
          {examHistory.length === 0 ? (
            <p>暂无考试记录</p>
          ) : (
            examHistory.slice(0, 5).map((record) => (
              <div className="exam-history-row" key={record.id}>
                <span>{getCategoryLabel(record.category)} · {record.score} 分</span>
                <span>{new Date(record.createdAt).toLocaleString()}</span>
              </div>
            ))
          )}
        </div>
        <div className="settings-data-actions">
          <button type="button" onClick={onClearFavorites}>清空收藏夹</button>
          <button type="button" className="clear-data-button" onClick={onClearLearningData}>清空本地学习数据</button>
        </div>
      </section>
    </>
  );
}
