import { useEffect, useState } from 'react';
import type { ThemePreference } from '@/lib/storage';

export type ResolvedTheme = 'light' | 'dark';

function preferredTheme(): ResolvedTheme {
  return window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

/**
 * 跟随偏好或覆盖为固定明暗，并把结果写到 <html data-theme>，
 * 供 App.css 的令牌与玻璃组件的暗色 fallback 使用。
 */
export function useTheme(preference: ThemePreference) {
  const [systemTheme, setSystemTheme] = useState<ResolvedTheme>(preferredTheme);

  useEffect(() => {
    const media = window.matchMedia?.('(prefers-color-scheme: dark)');
    if (!media) return;
    const onChange = () => setSystemTheme(media.matches ? 'dark' : 'light');
    media.addEventListener('change', onChange);
    return () => media.removeEventListener('change', onChange);
  }, []);

  const theme: ResolvedTheme = preference === 'auto' ? systemTheme : preference;

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
  }, [theme]);

  return theme;
}
