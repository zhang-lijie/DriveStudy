import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import questionDataUrl from './data/questions.json?url';
import {
  filterQuestionsByLicense,
  filterQuestionsByType,
  isQuestionAnswerCorrect,
  pickRandomQuestions,
} from './domain/practice';
import type { LearningCategory, Question, QuestionType } from './domain/question';
import { AudioPlayer } from './components/AudioPlayer';
import { PracticeNavigation, type PracticeList } from './components/PracticeNavigation';
import { SettingsPanel } from './components/SettingsPanel';
import { QuestionOptions } from './components/QuestionOptions';
import { GlassButton, GlassCard } from '@/components/liquid-glass';
import { CheckIcon, SettingsIcon } from '@/components/icons';
import { ExamScreen } from './features/exam/ExamScreen';
import { clearExamSession, loadExamSession } from './features/exam/examSession';
import { SpecialPracticePicker } from './features/practice/SpecialPracticePicker';
import { ChapterPicker } from './features/practice/ChapterPicker';
import { FavoriteManager } from './features/practice/FavoriteManager';
import { WrongBookPanel, type WrongBookFilter } from './features/wrong-book/WrongBookPanel';
import { questionTypeOptions } from './domain/constants';
import { useTheme } from './hooks/useTheme';
import {
  filterQuestionsByIds,
  loadExamHistory,
  loadProgress,
  loadSettings,
  loadWrongRecords,
  getWrongIds,
  recordWrongAnswers,
  removeWrongRecords,
  saveExamHistory,
  saveProgress,
  saveSettings,
  saveWrongRecords,
  switchProgressCategory,
  updateCurrentProgressIndex,
  type ExamHistoryRecord,
  type PracticeSettings,
  type Progress,
} from './lib/storage';
import './App.css';

const RANDOM_PRACTICE_COUNT = 100;

function App() {
  const [progress, setProgress] = useState<Progress>(loadProgress);
  const [settings, setSettings] = useState<PracticeSettings>(loadSettings);
  const theme = useTheme(settings.theme);
  const [examHistory, setExamHistory] = useState<ExamHistoryRecord[]>(loadExamHistory);
  const [questionData, setQuestionData] = useState<Question[]>([]);
  const [questionBankStatus, setQuestionBankStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [questionBankError, setQuestionBankError] = useState('');
  const [questionBankRetry, setQuestionBankRetry] = useState(0);
  const [showSettings, setShowSettings] = useState(false);
  const [practiceMode, setPracticeMode] = useState<PracticeList>('sequence');
  const [specialQuestionType, setSpecialQuestionType] = useState<QuestionType>('single');
  const [specialIndex, setSpecialIndex] = useState(0);
  const [wrongIndex, setWrongIndex] = useState(0);
  const [favoriteIndex, setFavoriteIndex] = useState(0);
  const [randomQuestions, setRandomQuestions] = useState<Question[]>([]);
  const [randomIndex, setRandomIndex] = useState(0);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [showResult, setShowResult] = useState(false);
  const [examSession, setExamSession] = useState(loadExamSession);
  const [mode, setMode] = useState<'practice' | 'exam'>(() => examSession ? 'exam' : 'practice');
  const [wrongRecords, setWrongRecords] = useState(loadWrongRecords);
  const [wrongFilter, setWrongFilter] = useState<WrongBookFilter>('all');
  const [selectedFavoriteIds, setSelectedFavoriteIds] = useState<string[]>([]);
  const [selectedChapter, setSelectedChapter] = useState<number | null>(null);
  const [showChapterPicker, setShowChapterPicker] = useState(false);
  const autoNextTimerRef = useRef<number | null>(null);
  const waitingForExplanationRef = useRef(false);
  const [previousQuestionKey, setPreviousQuestionKey] = useState('');

  useEffect(() => {
    let active = true;
    fetch(questionDataUrl)
      .then(async (response) => {
        if (!response.ok) throw new Error(`题库请求失败（${response.status}）`);
        const data: unknown = await response.json();
        if (!Array.isArray(data)) throw new Error('题库文件格式无效');
        return data as Question[];
      })
      .then((data) => {
        if (!active) return;
        setQuestionData(data);
        setQuestionBankStatus('ready');
      })
      .catch((error: unknown) => {
        if (!active) return;
        setQuestionBankError(error instanceof Error ? error.message : '未知错误');
        setQuestionBankStatus('error');
      });

    return () => {
      active = false;
    };
  }, [questionBankRetry]);

  const questions = useMemo(
    () => filterQuestionsByLicense(questionData, progress.category),
    [progress.category, questionData],
  );

  const wrongIds = useMemo(() => getWrongIds(wrongRecords), [wrongRecords]);
  const practiceQuestions = useMemo(() => {
    if (practiceMode === 'wrong') {
      const wrongQuestions = filterQuestionsByIds(questions, wrongIds);
      return wrongFilter === 'all'
        ? wrongQuestions
        : wrongQuestions.filter((question) => question.type === wrongFilter);
    }
    if (practiceMode === 'favorite') {
      return filterQuestionsByIds(questions, progress.favoriteIds);
    }
    if (practiceMode === 'random') {
      return randomQuestions;
    }
    if (practiceMode === 'special') {
      return filterQuestionsByType(questions, specialQuestionType);
    }
    if (practiceMode === 'chapter' && selectedChapter !== null) {
      return questions.filter((question) => question.chapter === selectedChapter);
    }
    return questions;
  }, [
    practiceMode,
    progress.favoriteIds,
    questions,
    randomQuestions,
    selectedChapter,
    specialQuestionType,
    wrongFilter,
    wrongIds,
  ]);

  const requestedIndex = practiceMode === 'random'
    ? randomIndex
    : practiceMode === 'special'
      ? specialIndex
      : practiceMode === 'wrong'
        ? wrongIndex
        : practiceMode === 'favorite'
          ? favoriteIndex
          : progress.currentIndex;
  const activeIndex = practiceQuestions.length === 0
    ? 0
    : Math.min(requestedIndex, practiceQuestions.length - 1);
  const currentQuestion = practiceQuestions[Math.min(activeIndex, practiceQuestions.length - 1)];
  const removableWrongId = currentQuestion?.id ?? null;
  const isFavorite = currentQuestion ? progress.favoriteIds.includes(currentQuestion.id) : false;
  const hasExplanationAudio = useMemo(
    () => questionData.some((question) => question.media.explanationAudio),
    [questionData],
  );
  const specialQuestionCounts = useMemo(() => {
    const counts: Record<QuestionType, number> = { single: 0, multiple: 0, judgment: 0 };
    for (const question of questions) counts[question.type] += 1;
    return counts;
  }, [questions]);

  const chapterQuestionCounts = useMemo(() => {
    const counts = new Map<number, number>();
    for (const question of questions) {
      counts.set(question.chapter, (counts.get(question.chapter) ?? 0) + 1);
    }
    return counts;
  }, [questions]);

  const wrongBookCounts = useMemo(() => {
    const wrongQuestions = filterQuestionsByIds(questions, wrongIds);
    const counts: Record<WrongBookFilter, number> = {
      all: wrongQuestions.length,
      single: 0,
      multiple: 0,
      judgment: 0,
    };
    for (const question of wrongQuestions) counts[question.type] += 1;
    return counts;
  }, [questions, wrongIds]);

  useEffect(() => {
    saveProgress(progress);
  }, [progress]);

  useEffect(() => {
    saveSettings(settings);
  }, [settings]);

  useEffect(() => {
    saveExamHistory(examHistory);
  }, [examHistory]);

  useEffect(() => {
    saveWrongRecords(wrongRecords);
  }, [wrongRecords]);

  const cancelAutoNext = useCallback(() => {
    waitingForExplanationRef.current = false;
    if (autoNextTimerRef.current !== null) {
      window.clearTimeout(autoNextTimerRef.current);
      autoNextTimerRef.current = null;
    }
  }, []);

  const advanceToNextQuestion = useCallback(() => {
    if (activeIndex >= practiceQuestions.length - 1) return;
    if (practiceMode === 'random') {
      setRandomIndex((index) => Math.min(index + 1, practiceQuestions.length - 1));
    } else if (practiceMode === 'special') {
      setSpecialIndex((index) => Math.min(index + 1, practiceQuestions.length - 1));
    } else if (practiceMode === 'wrong') {
      setWrongIndex(activeIndex + 1);
    } else if (practiceMode === 'favorite') {
      setFavoriteIndex(activeIndex + 1);
    } else {
      setProgress((current) => updateCurrentProgressIndex(
        current,
        Math.min(current.currentIndex + 1, practiceQuestions.length - 1),
      ));
    }
  }, [activeIndex, practiceMode, practiceQuestions.length]);

  const scheduleAutoNext = useCallback(() => {
    if (autoNextTimerRef.current !== null) window.clearTimeout(autoNextTimerRef.current);
    autoNextTimerRef.current = window.setTimeout(() => {
      autoNextTimerRef.current = null;
      advanceToNextQuestion();
    }, 900);
  }, [advanceToNextQuestion]);

  const finishExplanationPlayback = useCallback(() => {
    if (!waitingForExplanationRef.current) return;
    waitingForExplanationRef.current = false;
    scheduleAutoNext();
  }, [scheduleAutoNext]);

  useEffect(() => () => cancelAutoNext(), [cancelAutoNext]);

  useEffect(() => {
    if (settings.autoPlayExplanation || !waitingForExplanationRef.current) return;
    waitingForExplanationRef.current = false;
    scheduleAutoNext();
  }, [scheduleAutoNext, settings.autoPlayExplanation]);

  if (questionBankStatus === 'loading') {
    return (
      <main className="study-shell">
        <section className="empty-state-card" role="status">正在加载题库…</section>
      </main>
    );
  }

  if (questionBankStatus === 'error') {
    return (
      <main className="study-shell">
        <section className="empty-state-card question-bank-error" role="alert">
          <div>
            <strong>题库加载失败</strong>
            <p>{questionBankError}</p>
            <button
              type="button"
              onClick={() => {
                setQuestionBankError('');
                setQuestionBankStatus('loading');
                setQuestionBankRetry((retry) => retry + 1);
              }}
            >
              重试
            </button>
          </div>
        </section>
      </main>
    );
  }

  function chooseCategory(category: LearningCategory) {
    cancelAutoNext();
    if (practiceMode === 'random') {
      const nextQuestions = filterQuestionsByLicense(questionData, category);
      setRandomQuestions(pickRandomQuestions(nextQuestions, RANDOM_PRACTICE_COUNT));
      setRandomIndex(0);
    }
    setProgress((current) => switchProgressCategory(current, category));
    setSpecialIndex(0);
    setWrongIndex(0);
    setFavoriteIndex(0);
    setSelectedIds([]);
    setShowResult(false);
  }

  function startRandomPractice() {
    cancelAutoNext();
    setRandomQuestions(pickRandomQuestions(questions, RANDOM_PRACTICE_COUNT));
    setRandomIndex(0);
    setPracticeMode('random');
    setMode('practice');
  }

  function showPracticeList(list: Exclude<PracticeList, 'random'>) {
    cancelAutoNext();
    if (list === 'special') setSpecialIndex(0);
    if (list === 'wrong') setWrongIndex(0);
    if (list === 'favorite') setFavoriteIndex(0);
    if (list === 'favorite') setSelectedFavoriteIds([]);
    if (list === 'chapter') setShowChapterPicker(selectedChapter === null);
    setPracticeMode(list);
    setMode('practice');
  }

  function chooseSpecialQuestionType(questionType: QuestionType) {
    cancelAutoNext();
    setSpecialQuestionType(questionType);
    setSpecialIndex(0);
    setSelectedIds([]);
    setShowResult(false);
    setPracticeMode('special');
    setMode('practice');
  }

  function toggleOption(optionId: string) {
    if (showResult || !currentQuestion) return;

    setSelectedIds((current) => {
      if (currentQuestion.type === 'single' || currentQuestion.type === 'judgment') {
        return [optionId];
      }
      return current.includes(optionId)
        ? current.filter((id) => id !== optionId)
        : [...current, optionId];
    });
  }

  function submitAnswer() {
    if (!currentQuestion || selectedIds.length === 0) return;
    cancelAutoNext();
    setShowResult(true);

    const answerIsCorrect = isQuestionAnswerCorrect(currentQuestion, selectedIds);
    if (!answerIsCorrect) {
      setWrongRecords((current) => recordWrongAnswers(current, [{ id: currentQuestion.id }]));
    } else if (practiceMode === 'wrong') {
      setWrongRecords((current) => removeWrongRecords(current, [currentQuestion.id]));
      if (settings.autoNextOnCorrect && activeIndex < practiceQuestions.length - 1) {
        const hasExplanation = Boolean(currentQuestion.media.explanationAudio || currentQuestion.explanation.trim());
        if (settings.autoPlayExplanation && hasExplanation) {
          waitingForExplanationRef.current = true;
        } else {
          scheduleAutoNext();
        }
      }
    } else if (settings.autoNextOnCorrect && activeIndex < practiceQuestions.length - 1) {
      const hasExplanation = Boolean(currentQuestion.media.explanationAudio || currentQuestion.explanation.trim());
      if (settings.autoPlayExplanation && hasExplanation) {
        waitingForExplanationRef.current = true;
      } else {
        scheduleAutoNext();
      }
    }
  }

  function moveQuestion(offset: number) {
    cancelAutoNext();
    if (practiceMode === 'random') {
      setRandomIndex((index) => Math.max(0, Math.min(index + offset, practiceQuestions.length - 1)));
      return;
    }
    if (practiceMode === 'special') {
      setSpecialIndex((index) => Math.max(0, Math.min(index + offset, practiceQuestions.length - 1)));
      return;
    }
    if (practiceMode === 'wrong') {
      setWrongIndex(Math.max(0, Math.min(activeIndex + offset, practiceQuestions.length - 1)));
      return;
    }
    if (practiceMode === 'favorite') {
      setFavoriteIndex(Math.max(0, Math.min(activeIndex + offset, practiceQuestions.length - 1)));
      return;
    }
    setProgress((current) => updateCurrentProgressIndex(
      current,
      Math.max(0, Math.min(currentIndexForOffset(current.currentIndex, offset), practiceQuestions.length - 1)),
    ));
  }

  function currentIndexForOffset(currentIndex: number, offset: number) {
    return currentIndex + offset;
  }

  function toggleFavorite() {
    if (!currentQuestion) return;
    setProgress((current) => ({
      ...current,
      favoriteIds: current.favoriteIds.includes(currentQuestion.id)
        ? current.favoriteIds.filter((id) => id !== currentQuestion.id)
        : [...current.favoriteIds, currentQuestion.id],
    }));
  }

  function clearLearningData() {
    const confirmed = window.confirm('确定清空本地练习进度、错题、收藏和考试记录吗？此操作无法撤销。');
    if (!confirmed) return;

    cancelAutoNext();
    setProgress((current) => updateCurrentProgressIndex({
      ...current,
      favoriteIds: [],
      currentIndexByCategory: {},
    }, 0));
    setWrongRecords({});
    setExamHistory([]);
    clearExamSession();
    setExamSession(null);
    setPracticeMode('sequence');
    setRandomQuestions([]);
    setRandomIndex(0);
    setSpecialIndex(0);
    setSelectedIds([]);
    setSelectedFavoriteIds([]);
    setShowResult(false);
    setMode('practice');
    setShowSettings(false);
  }

  function clearFavorites() {
    if (mode === 'exam') return;
    if (!window.confirm('确定清空当前分类的收藏夹吗？此操作无法撤销。')) return;
    setProgress((current) => ({ ...current, favoriteIds: [] }));
    setSelectedFavoriteIds([]);
    setShowSettings(false);
  }

  function toggleFavoriteSelection(id: string) {
    setSelectedFavoriteIds((current) =>
      current.includes(id) ? current.filter((item) => item !== id) : [...current, id],
    );
  }

  function toggleSelectAllFavorites() {
    setSelectedFavoriteIds((current) =>
      current.length === favoriteQuestions.length ? [] : favoriteQuestions.map((question) => question.id),
    );
  }

  function removeSelectedFavorites() {
    setProgress((current) => ({
      ...current,
      favoriteIds: current.favoriteIds.filter((id) => !selectedFavoriteIds.includes(id)),
    }));
    setFavoriteIndex(0);
    setSelectedFavoriteIds([]);
  }

  function startExam() {
    cancelAutoNext();
    setMode('exam');
  }

  const isCorrect = currentQuestion
    ? isQuestionAnswerCorrect(currentQuestion, selectedIds)
    : false;
  const answerLabel = currentQuestion?.answers.join('、') ?? '';
  const favoriteQuestions = filterQuestionsByIds(questionData, progress.favoriteIds);
  const questionKey = [
    progress.category,
    practiceMode,
    currentQuestion?.id ?? '',
    specialQuestionType,
    selectedChapter ?? '',
    wrongFilter,
  ].join('|');

  if (previousQuestionKey !== questionKey) {
    setPreviousQuestionKey(questionKey);
    setSelectedIds([]);
    setShowResult(false);
  }

  return (
    <main className="study-shell">
      <div className="aurora" aria-hidden="true">
        <span className="aurora-blob aurora-blob-a" />
        <span className="aurora-blob aurora-blob-b" />
        <span className="aurora-blob aurora-blob-c" />
      </div>
      <header className="top-bar">
        <div className="brand">
          <span className="brand-mark" aria-hidden="true">驾</span>
          <div>
            <p className="eyebrow">驾驶员学习系统</p>
            <h1>驾考通</h1>
          </div>
        </div>
        <PracticeNavigation
          mode={mode}
          practiceMode={practiceMode}
          wrongCount={wrongIds.length}
          favoriteCount={progress.favoriteIds.length}
          onSelectPractice={showPracticeList}
          onSelectRandom={startRandomPractice}
          onSelectExam={startExam}
        />
        <div className="top-actions">
          <GlassButton
            size="md"
            material="tinted"
            className="settings-toggle bg-white text-neutral-700"
            icon={<SettingsIcon />}
            iconPosition="start"
            onClick={() => setShowSettings((current) => !current)}
            aria-expanded={showSettings}
            aria-controls="practice-settings"
          >
            <span className="sr-only">设置</span>
          </GlassButton>
        </div>
      </header>

      {showSettings && (
        <SettingsPanel
          category={progress.category}
          settings={settings}
          theme={theme}
          examHistory={examHistory}
          isExamActive={mode === 'exam'}
          hasExplanationAudio={hasExplanationAudio}
          onClose={() => setShowSettings(false)}
          onSelectCategory={chooseCategory}
          onSettingChange={(changes) => setSettings((current) => ({ ...current, ...changes }))}
          onThemeChange={(themePreference) => setSettings((current) => ({ ...current, theme: themePreference }))}
          onClearExamHistory={() => setExamHistory([])}
          onClearFavorites={clearFavorites}
          onClearLearningData={clearLearningData}
        />
      )}

      {mode === 'exam' ? (
        <ExamScreen
          questions={questions}
          category={progress.category}
          autoReadQuestion={settings.autoReadQuestion}
          initialSession={examSession}
          onSessionChange={setExamSession}
          onExit={() => {
            clearExamSession();
            setExamSession(null);
            setMode('practice');
          }}
          onWrongRecorded={(wrongAnswerIds) => setWrongRecords((current) =>
            recordWrongAnswers(current, wrongAnswerIds.map((id) => ({ id, count: 1 }))))}
          onExamRecorded={(record) => setExamHistory((current) => [record, ...current].slice(0, 20))}
          onReviewWrong={() => {
            clearExamSession();
            setExamSession(null);
            setMode('practice');
            setPracticeMode('wrong');
          }}
        />
      ) : currentQuestion ? (
        <>
          {practiceMode === 'special' && (
            <SpecialPracticePicker
              selectedType={specialQuestionType}
              counts={specialQuestionCounts}
              onSelect={chooseSpecialQuestionType}
            />
          )}
          {practiceMode === 'chapter' && showChapterPicker && (
            <ChapterPicker
              counts={chapterQuestionCounts}
              selectedChapter={selectedChapter}
              onSelect={(chapter) => {
                setSelectedChapter(chapter);
                setWrongIndex(0);
                setSelectedIds([]);
                setShowResult(false);
                if (chapter !== null) setShowChapterPicker(false);
              }}
            />
          )}
          {practiceMode === 'favorite' && (
            <FavoriteManager
              questions={favoriteQuestions}
              selectedIds={selectedFavoriteIds}
              onToggle={toggleFavoriteSelection}
              onSelectAll={toggleSelectAllFavorites}
              onClearSelected={removeSelectedFavorites}
            />
          )}
          {practiceMode === 'wrong' && (
            <WrongBookPanel
              totalCount={wrongBookCounts.all}
              selectedFilter={wrongFilter}
              counts={wrongBookCounts}
              currentRecord={removableWrongId ? wrongRecords[removableWrongId] : undefined}
              onFilterChange={(filter) => {
                setWrongFilter(filter);
                setWrongIndex(0);
                setSelectedIds([]);
                setShowResult(false);
              }}
              onRemoveCurrent={() => removableWrongId && setWrongRecords((current) => removeWrongRecords(current, [removableWrongId]))}
            />
          )}
          <section className="progress-row" aria-label="练习进度">
            <span>
              {practiceMode === 'random'
                ? '随机练习'
                : practiceMode === 'wrong'
                  ? '错题本'
                  : practiceMode === 'favorite'
                    ? '收藏夹'
                    : practiceMode === 'special'
                      ? `专项练习 · ${questionTypeOptions.find((option) => option.type === specialQuestionType)?.label}`
                      : practiceMode === 'chapter'
                        ? selectedChapter === null
                          ? '章节练习'
                          : `章节练习 · 第 ${selectedChapter} 章`
                      : '顺序练习'}
            </span>
            <strong>{activeIndex + 1} / {practiceQuestions.length}</strong>
            {practiceMode === 'chapter' && selectedChapter !== null && !showChapterPicker && (
              <button
                type="button"
                className="change-chapter-button"
                onClick={() => setShowChapterPicker(true)}
              >
                换章节
              </button>
            )}
            <span className="progress-track">
              <span
                className="progress-fill"
                style={{ width: `${((activeIndex + 1) / practiceQuestions.length) * 100}%` }}
              />
            </span>
          </section>

          <GlassCard className="question-card" aria-live="polite">
        <div className="question-heading">
          <span className="question-kind">
            {currentQuestion.type === 'judgment' ? '判断题' : currentQuestion.type === 'multiple' ? '多选题' : '单选题'}
          </span>
          <button type="button" className={isFavorite ? 'favorite active' : 'favorite'} onClick={toggleFavorite} aria-pressed={isFavorite}>
            {isFavorite ? '★ 已收藏' : '☆ 收藏'}
          </button>
        </div>

        <h2>{currentQuestion.stem}</h2>

        {currentQuestion.media.stemImage && (
          <img className="question-image" src={currentQuestion.media.stemImage} alt="题目配图" />
        )}

        <AudioPlayer
          src={currentQuestion.media.narrationAudio}
          label="题目朗读"
          autoPlay={settings.autoReadQuestion}
          playKey={currentQuestion.id}
          stopPlayback={showResult}
        />

        <QuestionOptions
          question={currentQuestion}
          selectedIds={selectedIds}
          ariaLabel="答案选项"
          showResult={showResult}
          onSelect={toggleOption}
        />
        {!showResult ? (
          <GlassButton
            size="lg"
            material="tinted"
            className={`submit-button bg-blue-600 text-white${selectedIds.length > 0 ? ' ready' : ''}`}
            icon={<CheckIcon />}
            iconPosition="start"
            onClick={submitAnswer}
            disabled={selectedIds.length === 0}
          >
            确认答案
          </GlassButton>
        ) : (
          <aside className={isCorrect ? 'answer-feedback correct-feedback' : 'answer-feedback wrong-feedback'}>
            <strong>{isCorrect ? '回答正确' : '回答错误'}</strong>
            <p>正确答案：{answerLabel}</p>
            <p>{currentQuestion.explanation}</p>
            <AudioPlayer
              src={currentQuestion.media.explanationAudio}
              label={currentQuestion.media.explanationAudio ? '讲解音频' : '讲解朗读'}
              autoPlay={settings.autoPlayExplanation}
              playKey={`${currentQuestion.id}-${showResult}`}
              speechText={currentQuestion.explanation}
              onAutoPlayComplete={finishExplanationPlayback}
            />
          </aside>
        )}
          </GlassCard>

          <nav className="question-nav" aria-label="题目导航">
            <GlassButton
              material="tinted"
              className="question-nav-button bg-slate-700 text-white"
              onClick={() => moveQuestion(-1)}
              disabled={activeIndex === 0}
            >
              上一题
            </GlassButton>
            <GlassButton
              material="tinted"
              className="question-nav-button bg-slate-700 text-white"
              onClick={() => moveQuestion(1)}
              disabled={activeIndex >= practiceQuestions.length - 1}
            >
              下一题
            </GlassButton>
          </nav>
        </>
      ) : (
        <>
          {practiceMode === 'special' && (
            <SpecialPracticePicker
              selectedType={specialQuestionType}
              counts={specialQuestionCounts}
              onSelect={chooseSpecialQuestionType}
            />
          )}
          {practiceMode === 'chapter' && showChapterPicker && (
            <ChapterPicker
              counts={chapterQuestionCounts}
              selectedChapter={selectedChapter}
              onSelect={(chapter) => {
                setSelectedChapter(chapter);
                setWrongIndex(0);
                setSelectedIds([]);
                setShowResult(false);
                if (chapter !== null) setShowChapterPicker(false);
              }}
            />
          )}
          {practiceMode === 'favorite' && (
            <FavoriteManager
              questions={favoriteQuestions}
              selectedIds={selectedFavoriteIds}
              onToggle={toggleFavoriteSelection}
              onSelectAll={toggleSelectAllFavorites}
              onClearSelected={removeSelectedFavorites}
            />
          )}
          {practiceMode === 'wrong' && (
            <WrongBookPanel
              totalCount={wrongBookCounts.all}
              selectedFilter={wrongFilter}
              counts={wrongBookCounts}
              onFilterChange={(filter) => {
                setWrongFilter(filter);
                setWrongIndex(0);
                setSelectedIds([]);
                setShowResult(false);
              }}
              onRemoveCurrent={() => removableWrongId && setWrongRecords((current) => removeWrongRecords(current, [removableWrongId]))}
            />
          )}
          <section className="empty-state-card">
            {practiceMode === 'wrong'
              ? '错题本暂为空，答错题目后会自动加入。'
              : practiceMode === 'favorite'
                ? '收藏夹暂为空，请先收藏需要复习的题目。'
                : practiceMode === 'special'
                  ? '当前题型暂无题目，请选择其他专项题型。'
                  : '当前学习分类暂无题目，请选择其他分类。'}
          </section>
        </>
      )}
    </main>
  );
}

export default App;
