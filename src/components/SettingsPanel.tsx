import { useEffect, useRef } from 'react';
import { getCategoryLabel, selectableLearningCategories } from '../domain/constants';
import type { LearningCategory } from '../domain/question';
import { type ResolvedTheme } from '../hooks/useTheme';
import type { ExamHistoryRecord, PracticeSettings, ThemePreference } from '../lib/storage';

export function SettingsPanel({
  category,
  settings,
  theme,
  examHistory,
  isExamActive,
  hasExplanationAudio,
  onClose,
  onSelectCategory,
  onSettingChange,
  onThemeChange,
  onClearExamHistory,
  onClearFavorites,
  onClearLearningData,
}: {
  category: LearningCategory;
  settings: PracticeSettings;
  theme: ResolvedTheme;
  examHistory: ExamHistoryRecord[];
  isExamActive: boolean;
  hasExplanationAudio: boolean;
  onClose: () => void;
  onSelectCategory: (category: LearningCategory) => void;
  onSettingChange: (changes: Partial<PracticeSettings>) => void;
  onThemeChange: (theme: ThemePreference) => void;
  onClearExamHistory: () => void;
  onClearFavorites: () => void;
  onClearLearningData: () => void;
}) {
  const panelRef = useRef<HTMLElement>(null);

  // 点击面板和设置按钮以外区域时关闭；Esc 同样关闭。
  useEffect(() => {
    function onPointerDown(event: PointerEvent) {
      const target = event.target;
      if (!(target instanceof Node)) return;
      if (panelRef.current?.contains(target)) return;
      if (target instanceof Element && target.closest('.settings-toggle')) return;
      onClose();
    }
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') onClose();
    }
    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [onClose]);

  return (
    <>
      <button type="button" className="settings-backdrop" aria-label="关闭设置" onClick={onClose} />
      <section ref={panelRef} className="settings-panel" id="practice-settings" aria-label="练习设置">
        <div className="settings-panel-header">
          <h2>设置</h2>
          <button type="button" className="settings-close" onClick={onClose}>关闭</button>
        </div>
        <div className="theme-row">
          <span>
            <strong>外观</strong>
            <small>{theme === 'dark' ? '当前为深色' : '当前为浅色'}</small>
          </span>
          <div className="theme-options" role="group" aria-label="外观主题">
            {([
              { value: 'auto', label: '跟随系统' },
              { value: 'light', label: '浅色' },
              { value: 'dark', label: '深色' },
            ] as { value: ThemePreference; label: string }[]).map((option) => (
              <button
                key={option.value}
                type="button"
                className={settings.theme === option.value ? 'active' : ''}
                aria-pressed={settings.theme === option.value}
                onClick={() => onThemeChange(option.value)}
              >
                {option.label}
              </button>
            ))}
          </div>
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
