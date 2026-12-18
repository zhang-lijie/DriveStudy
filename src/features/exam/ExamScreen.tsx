import { useCallback, useEffect, useMemo, useState } from 'react';
import { AudioPlayer } from '../../components/AudioPlayer';
import { QuestionOptions } from '../../components/QuestionOptions';
import { GlassButton, GlassCard } from '@/components/liquid-glass';
import { getExamRule } from '../../data/examRules';
import { calculateScore, getCategoryLabel, getExamConfig, isExamRuleConfirmed, isPassed, summarizeExamAnswers } from '../../domain/exam';
import { pickRandomQuestions } from '../../domain/practice';
import type { LearningCategory, Question } from '../../domain/question';
import type { ExamHistoryRecord, ExamResult } from '../../lib/storage';
import { clearExamSession, saveExamSession } from './examSession';
import type { ExamSession } from '../../data/examRules';

export function ExamScreen({
  questions,
  category,
  autoReadQuestion,
  initialSession,
  onSessionChange,
  onExit,
  onWrongRecorded,
  onExamRecorded,
  onReviewWrong,
}: {
  questions: Question[];
  category: LearningCategory;
  autoReadQuestion: boolean;
  initialSession: ExamSession | null;
  onSessionChange: (session: ExamSession | null) => void;
  onExit: () => void;
  onWrongRecorded: (wrongIds: string[]) => void;
  onExamRecorded: (record: ExamHistoryRecord) => void;
  onReviewWrong: () => void;
}) {
  const examRule = getExamRule(category);
  const examConfig = getExamConfig(category);
  const durationMinutes = examRule.durationMinutes;
  const passScore = examRule.passScore;
  const restoredQuestions = useMemo(() => {
    if (!initialSession || initialSession.category !== category) return null;
    const byId = new Map(questions.map((question) => [question.id, question]));
    const restored = initialSession.questionIds
      .map((id) => byId.get(id))
      .filter((question): question is Question => Boolean(question));
    return restored.length === initialSession.questionIds.length ? restored : null;
  }, [initialSession, category, questions]);
  const [examQuestions, setExamQuestions] = useState(() =>
    restoredQuestions ?? pickRandomQuestions(questions, examRule.questionCount),
  );
  const [answers, setAnswers] = useState<Record<string, string[]>>(() => initialSession?.answers ?? {});
  const [currentIndex, setCurrentIndex] = useState(0);
  const [markedIds, setMarkedIds] = useState<string[]>(() => initialSession?.markedIds ?? []);
  const [deadline, setDeadline] = useState(() => initialSession?.deadline ?? Date.now() + durationMinutes * 60 * 1000);
  const [remainingSeconds, setRemainingSeconds] = useState(() =>
    Math.max(0, Math.ceil(((initialSession?.deadline ?? Date.now() + durationMinutes * 60 * 1000) - Date.now()) / 1000)),
  );
  const [result, setResult] = useState<ExamResult | null>(null);
  const [showSubmitConfirm, setShowSubmitConfirm] = useState(false);
  const examSummary = useMemo(
    () => summarizeExamAnswers(examQuestions, answers),
    [answers, examQuestions],
  );

  useEffect(() => {
    if (result) return;
    saveExamSession({
      category,
      questionIds: examQuestions.map((question) => question.id),
      answers,
      markedIds,
      deadline,
      durationSeconds: durationMinutes * 60,
      updatedAt: new Date().toISOString(),
    });
  }, [answers, deadline, durationMinutes, examQuestions, category, markedIds, result]);

  const finishExam = useCallback((reason: ExamResult['reason']) => {
    const score = calculateScore(examSummary.correctAnswers, examConfig.questionWeights);
    const examResult: ExamResult = {
      score,
      passScore,
      correctCount: examSummary.correctCount,
      wrongCount: examSummary.wrongCount,
      unansweredCount: examSummary.unansweredCount,
      elapsedSeconds: reason === 'timeout'
        ? durationMinutes * 60
        : durationMinutes * 60 - remainingSeconds,
      reason,
    };
    setResult(examResult);
    clearExamSession();
    onSessionChange(null);
    onWrongRecorded(examSummary.wrongIds);
    onExamRecorded({
      id: crypto.randomUUID(),
      category,
      ...examResult,
      createdAt: new Date().toISOString(),
    });
  }, [durationMinutes, examConfig.questionWeights, examSummary, category, onExamRecorded, onSessionChange, onWrongRecorded, passScore, remainingSeconds]);

  useEffect(() => {
    const timer = window.setInterval(() => {
      const nextRemainingSeconds = Math.max(0, Math.ceil((deadline - Date.now()) / 1000));
      setRemainingSeconds(nextRemainingSeconds);
      if (nextRemainingSeconds === 0 && !result) finishExam('timeout');
    }, 1000);
    return () => window.clearInterval(timer);
  }, [deadline, finishExam, result]);

  if (examQuestions.length === 0) {
    return <main className="empty-state">当前学习分类暂无题目，无法开始模拟考试。</main>;
  }

  function requestSubmitExam() {
    if (examSummary.unansweredCount > 0) {
      setShowSubmitConfirm(true);
      return;
    }
    finishExam('submitted');
  }

  function toggleAnswer(optionId: string) {
    if (result) return;
    const question = examQuestions[currentIndex];
    setAnswers((current) => {
      const selected = current[question.id] ?? [];
      if (question.type === 'single' || question.type === 'judgment') {
        return { ...current, [question.id]: [optionId] };
      }
      const next = selected.includes(optionId)
        ? selected.filter((id) => id !== optionId)
        : [...selected, optionId];
      return { ...current, [question.id]: next };
    });
  }

  function restartExam() {
    setExamQuestions(pickRandomQuestions(questions, examRule.questionCount));
    setAnswers({});
    setMarkedIds([]);
    setCurrentIndex(0);
    setDeadline(Date.now() + durationMinutes * 60 * 1000);
    setRemainingSeconds(durationMinutes * 60);
    setResult(null);
    clearExamSession();
    onSessionChange(null);
  }

  if (showSubmitConfirm) {
    return (
      <section className="exam-confirm" role="alertdialog" aria-labelledby="submit-confirm-title">
        <h2 id="submit-confirm-title">确认交卷？</h2>
        <p>还有 {examSummary.unansweredCount} 道题未作答。</p>
        <div className="result-actions">
          <GlassButton
            material="tinted"
            className="bg-slate-500 text-white"
            onClick={() => setShowSubmitConfirm(false)}
          >
            继续答题
          </GlassButton>
          <GlassButton
            material="tinted"
            className="bg-blue-600 text-white"
            onClick={() => {
              setShowSubmitConfirm(false);
              finishExam('submitted');
            }}
          >
            确认交卷
          </GlassButton>
        </div>
      </section>
    );
  }

  if (result) {
    const passed = isPassed(result.score, result.passScore);
    return (
      <section className="exam-result">
        <div className={passed ? 'result-heading passed' : 'result-heading failed'}>
          <p>{result.reason === 'timeout' ? '考试时间到，已自动交卷' : '考试已交卷'}</p>
          <h2>{passed ? '恭喜通过模拟考试' : '继续练习，再试一次'}</h2>
          <strong>{result.score} 分</strong>
        </div>
        <dl className="result-grid">
          <div><dt>及格分</dt><dd>{result.passScore}</dd></div>
          <div><dt>答对</dt><dd>{result.correctCount}</dd></div>
          <div><dt>答错</dt><dd>{result.wrongCount}</dd></div>
          <div><dt>未答</dt><dd>{result.unansweredCount}</dd></div>
        </dl>
        <div className="result-actions">
          <GlassButton material="tinted" className="bg-slate-500 text-white" onClick={onExit}>
            返回练习
          </GlassButton>
          {result.wrongCount > 0 && (
            <GlassButton material="tinted" className="bg-blue-600 text-white" onClick={onReviewWrong}>
              查看错题本
            </GlassButton>
          )}
          <GlassButton material="tinted" className="bg-slate-500 text-white" onClick={restartExam}>
            重新考试
          </GlassButton>
        </div>
      </section>
    );
  }

  const question = examQuestions[currentIndex];
  const selectedIds = answers[question.id] ?? [];
  const minutes = Math.floor(remainingSeconds / 60);
  const seconds = remainingSeconds % 60;

  return (
    <section className="exam-layout">
      <div className="exam-main">
        <div className="exam-status">
          <span>学习分类：{getCategoryLabel(category)}</span>
          {!isExamRuleConfirmed(category) && <span className="exam-rule-note">考试规则待确认</span>}
          <strong className={remainingSeconds <= 300 ? 'time warning' : 'time'}>
            剩余 {String(minutes).padStart(2, '0')}:{String(seconds).padStart(2, '0')}
          </strong>
        </div>
        <GlassCard className="question-card">
          <div className="question-heading">
            <span className="question-kind">第 {currentIndex + 1} 题</span>
            <button
              type="button"
              className={markedIds.includes(question.id) ? 'favorite active' : 'favorite'}
              onClick={() => setMarkedIds((current) =>
                current.includes(question.id)
                  ? current.filter((id) => id !== question.id)
                  : [...current, question.id],
              )}
            >
              {markedIds.includes(question.id) ? '⚑ 已标记' : '⚐ 标记'}
            </button>
          </div>
          <h2>{question.stem}</h2>
          {question.media.stemImage && (
            <img className="question-image" src={question.media.stemImage} alt="题目配图" />
          )}
          <AudioPlayer
            src={question.media.narrationAudio}
            label="题目朗读"
            autoPlay={autoReadQuestion}
            playKey={question.id}
          />
          <QuestionOptions
            question={question}
            selectedIds={selectedIds}
            ariaLabel="考试答案选项"
            onSelect={toggleAnswer}
          />
        </GlassCard>
        <div className="exam-navigation">
          <GlassButton
            material="tinted"
            className="exam-nav-button bg-slate-700 text-white"
            onClick={() => setCurrentIndex((index) => Math.max(0, index - 1))}
            disabled={currentIndex === 0}
          >
            上一题
          </GlassButton>
          <GlassButton
            material="tinted"
            className="exam-nav-button bg-slate-700 text-white"
            onClick={() => setCurrentIndex((index) => Math.min(examQuestions.length - 1, index + 1))}
            disabled={currentIndex === examQuestions.length - 1}
          >
            下一题
          </GlassButton>
        </div>
      </div>

      <aside className="exam-sidebar">
        <div className="exam-submit-info">
          <strong>{examSummary.answeredCount} / {examQuestions.length}</strong>
          <span>已作答题目</span>
        </div>
        <div className="question-grid" aria-label="考试题目导航">
          {examQuestions.map((item, index) => (
            <button
              type="button"
              key={item.id}
              className={[
                index === currentIndex ? 'current' : '',
                answers[item.id]?.length ? 'answered' : '',
                markedIds.includes(item.id) ? 'marked' : '',
              ].filter(Boolean).join(' ')}
              onClick={() => setCurrentIndex(index)}
            >
              {index + 1}
            </button>
          ))}
        </div>
        <GlassButton
          material="tinted"
          className="submit-exam bg-blue-600 text-white"
          onClick={requestSubmitExam}
        >
          交卷
        </GlassButton>
      </aside>
    </section>
  );
}
