import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';

export function AudioPlayer({
  src,
  label,
  autoPlay,
  playKey,
  speechText,
  onAutoPlayComplete,
  stopPlayback = false,
}: {
  src?: string;
  label: string;
  autoPlay: boolean;
  playKey: string;
  speechText?: string;
  onAutoPlayComplete?: () => void;
  stopPlayback?: boolean;
}) {
  const audioRef = useRef<HTMLAudioElement>(null);
  const [playbackMessage, setPlaybackMessage] = useState('');
  const [playbackKey, setPlaybackKey] = useState(playKey);

  useLayoutEffect(() => {
    if (stopPlayback) audioRef.current?.pause();
  }, [stopPlayback]);

  const speakText = useCallback((text: string, onComplete?: () => void) => {
    if (!('speechSynthesis' in window) || typeof SpeechSynthesisUtterance === 'undefined') {
      setPlaybackMessage('当前浏览器不支持语音朗读。');
      onComplete?.();
      return;
    }

    const speech = window.speechSynthesis;
    speech.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = 'zh-CN';
    const chineseVoice = speech.getVoices().find((voice) => /^zh(-|_)/i.test(voice.lang));
    if (chineseVoice) utterance.voice = chineseVoice;
    utterance.onstart = () => setPlaybackMessage('正在朗读讲解…');
    utterance.onend = () => {
      setPlaybackMessage('');
      onComplete?.();
    };
    utterance.onerror = (event) => {
      if (event.error === 'canceled' || event.error === 'interrupted') return;
      setPlaybackMessage(
        event.error === 'not-allowed'
          ? '浏览器阻止了自动朗读，请点击“朗读讲解”尝试。'
          : '语音朗读失败，请检查浏览器或系统语音服务。',
      );
      onComplete?.();
    };
    speech.speak(utterance);
  }, []);

  useEffect(() => {
    const audio = audioRef.current;

    if (src) {
      if (!audio) return;
      if (!autoPlay || stopPlayback) {
        if (stopPlayback) audio.pause();
        return () => {
          audio.pause();
        };
      }

      let active = true;
      void audio.play().catch((error: unknown) => {
        if (!active || (error instanceof DOMException && error.name === 'AbortError')) return;
        setPlaybackMessage('无法自动播放，请使用播放器手动播放。');
        onAutoPlayComplete?.();
      });

      // 用户手动播放（含被拦截后点播放按钮）时清掉提示。
      const onPlay = () => setPlaybackMessage('');
      audio.addEventListener('play', onPlay);

      return () => {
        active = false;
        audio.removeEventListener('play', onPlay);
        audio.pause();
      };
    }

    if (!speechText?.trim()) return;
    return () => {
      if ('speechSynthesis' in window) window.speechSynthesis.cancel();
    };
  }, [autoPlay, onAutoPlayComplete, playKey, speakText, speechText, src, stopPlayback]);

  const shouldAutoSpeak = !src && Boolean(speechText?.trim()) && autoPlay;
  const needsAutoSpeech = shouldAutoSpeak && playbackKey !== playKey;
  if (needsAutoSpeech) {
    setPlaybackKey(playKey);
    setPlaybackMessage('');
    speakText(speechText?.trim() ?? '', onAutoPlayComplete);
  }
  // 音频路径没有 needsAutoSpeech 那一次清理：换题（playKey 变化）时
  // 同步清掉上一题留下的提示（如"无法自动播放"），避免挂到新题下面。
  if (playbackKey !== playKey && !shouldAutoSpeak) {
    setPlaybackKey(playKey);
    setPlaybackMessage('');
  }

  if (!src && !speechText?.trim()) return null;

  return (
    <div className="audio-row">
      <span>{label}</span>
      <div>
        {src ? (
          <audio
            ref={audioRef}
            controls
            preload="none"
            src={src}
            onEnded={onAutoPlayComplete}
            onError={() => {
              setPlaybackMessage('讲解音频播放失败。');
              onAutoPlayComplete?.();
            }}
          />
        ) : (
          <button
            type="button"
            className="speech-play-button"
            onClick={() => speakText(speechText?.trim() ?? '', onAutoPlayComplete)}
          >
            朗读讲解
          </button>
        )}
        {playbackMessage && <small role="status">{playbackMessage}</small>}
      </div>
    </div>
  );
}
