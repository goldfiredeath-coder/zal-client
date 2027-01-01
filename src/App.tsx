import { Fragment, useEffect, useState, useCallback, useRef } from 'react';
import type { CSSProperties } from 'react';
import { connect, disconnect, getUserName, setUserName, clearUserName, getSyncState, forceSync, getBookedDates, getDayData } from './yjs';
import Calendar from './Calendar';
import { declineAccusativeText } from './declension';

function getRoomId(): string {
  const hash = window.location.hash.slice(1);
  return hash || 'sync';
}

const TITLE_ANIMS = [
  'title-anim-fade-up',
  'title-anim-fade-down',
  'title-anim-grow',
  'title-anim-left',
  'title-anim-right',
  'title-anim-soft-fade',
  'title-anim-soft-bounce',
];

function pickTitleAnim(): string {
  return TITLE_ANIMS[Math.floor(Math.random() * TITLE_ANIMS.length)];
}

const MAIN_TITLE = 'Когда в зал?';

type LetterStyle = CSSProperties & { [key: `--${string}`]: string | number };

const MONTHS_RU_GEN = [
  'января', 'февраля', 'марта', 'апреля', 'мая', 'июня',
  'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря',
];
const DAY_MS = 24 * 60 * 60 * 1000;

function startOfDay(date: Date): number {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
}

function parseDateStr(str: string): Date {
  const [y, m, d] = str.split('-').map(Number);
  return new Date(y, m - 1, d);
}

function pickNextTrainingTitle(): string {
  const today = startOfDay(new Date());
  const upcoming = getBookedDates()
    .filter(str => startOfDay(parseDateStr(str)) >= today)
    .sort();

  if (!upcoming.length) return 'выбери дату шиз';

  if (Math.random() < 0.16) return 'крякнешь?';

  const dateStr = upcoming[0];
  const date = parseDateStr(dateStr);
  const diff = Math.round((startOfDay(date) - today) / DAY_MS);
  const data = getDayData(dateStr);
  const when = diff === 0
    ? 'сегодня'
    : diff === 1
      ? 'завтра'
      : `${date.getDate()} ${MONTHS_RU_GEN[date.getMonth()]}`;

  if (data.bet === 'yes') {
    const stake = declineAccusativeText(data.betText.trim()) || 'спор';
    return `готов проебать ${stake} ${when}?`;
  }

  if (diff === 0) {
    return Math.random() < 0.5 ? 'сегодня ебашим?' : 'готов хуярить?';
  }
  if (diff === 1) {
    return Math.random() < 0.5 ? 'завтра ебашим?' : 'завтра хуярим?';
  }
  return `${date.getDate()} ${MONTHS_RU_GEN[date.getMonth()]} хуярим?`;
}

type Theme = 'dark' | 'light';

function getInitialTheme(): Theme {
  try {
    const saved = localStorage.getItem('zal-theme');
    if (saved === 'light' || saved === 'dark') return saved;
  } catch {
    // ignore storage errors
  }
  return 'dark';
}

export default function App() {
  const roomId = getRoomId();
  const [name, setName] = useState<string>(() => getUserName());
  const [code, setCode] = useState('');
  const [error, setError] = useState('');
  const [checking, setChecking] = useState(false);
  const [synced, setSynced] = useState(false);
  const [titleAnim] = useState(pickTitleAnim);
  const [entranceDone, setEntranceDone] = useState(false);
  const [theme, setTheme] = useState<Theme>(getInitialTheme);
  const [phrase, setPhrase] = useState<string | null>(null);
  const [titleSwitching, setTitleSwitching] = useState(false);
  const [cycleSignal, setCycleSignal] = useState(0);
  const [glinting, setGlinting] = useState(false);
  const [glintReverse, setGlintReverse] = useState(false);
  const [glitching, setGlitching] = useState(false);
  const [glitchVars, setGlitchVars] = useState<LetterStyle[]>([]);
  const [glitchBars, setGlitchBars] = useState<LetterStyle[]>([]);
  const [glitchMagenta, setGlitchMagenta] = useState('#ff00ff');
  const switchingRef = useRef(false);
  const nextIsPhraseRef = useRef(true);
  const switchTimeoutRef = useRef(0);
  const glintTimeoutRef = useRef(0);
  const glitchTimeoutRef = useRef(0);
  const glitchSwitchRef = useRef(0);
  const nextSwitchAtRef = useRef(Number.POSITIVE_INFINITY);
  const clickCountRef = useRef(0);
  const lastClickAtRef = useRef(0);
  const lockUntilRef = useRef(0);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    try {
      localStorage.setItem('zal-theme', theme);
    } catch {
      // ignore storage errors
    }
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', theme === 'light' ? '#d9dbe5' : '#0a0a0f');
  }, [theme]);

  useEffect(() => {
    if (!name) return;
    connect(roomId);

    const updateSyncState = () => setSynced(getSyncState());
    updateSyncState();
    window.addEventListener('yjs-status', updateSyncState);

    return () => {
      window.removeEventListener('yjs-status', updateSyncState);
      disconnect();
    };
  }, [roomId, name]);

  const login = useCallback(async () => {
    const trimmed = code.trim();
    if (!trimmed) {
      setError('Введите код');
      return;
    }

    setChecking(true);
    setError('');

    try {
      const res = await fetch('/api/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code: trimmed }),
      });

      if (!res.ok) {
        setError('Неверный код');
        return;
      }

      const data = await res.json();
      if (!data || typeof data.name !== 'string' || !data.name) {
        setError('Неверный код');
        return;
      }

      setUserName(data.name);
      setName(data.name);
      setCode('');
    } catch {
      setError('Нет связи с сервером');
    } finally {
      setChecking(false);
    }
  }, [code]);

  useEffect(() => {
    if (!name) return;

    let startX: number | null = null;
    let startY: number | null = null;
    let pulling = false;
    let syncTimer = 0;

    const cancelGesture = () => {
      startX = null;
      startY = null;
      pulling = false;
    };

    const onTouchStart = (e: TouchEvent) => {
      if (e.touches.length !== 1 || window.scrollY > 0) {
        cancelGesture();
        return;
      }
      startX = e.touches[0].clientX;
      startY = e.touches[0].clientY;
      pulling = false;
    };

    const onTouchMove = (e: TouchEvent) => {
      if (startY === null || startX === null) return;
      if (e.touches.length !== 1) {
        cancelGesture();
        return;
      }
      const dx = e.touches[0].clientX - startX;
      const dy = e.touches[0].clientY - startY;

      if (!pulling) {
        if (Math.max(Math.abs(dx), Math.abs(dy)) < 8) return;
        // Only a vertical downward drag from the top counts as the sync gesture.
        if (Math.abs(dx) >= Math.abs(dy) || dy < 0) {
          cancelGesture();
          return;
        }
        pulling = true;
      }
    };

    const onTouchEnd = (e: TouchEvent) => {
      if (startY === null) {
        cancelGesture();
        return;
      }
      const endY = e.changedTouches[0]?.clientY ?? startY;
      const dy = endY - startY;
      const wasPulling = pulling;
      cancelGesture();

      if (wasPulling && dy > 80) {
        window.clearTimeout(syncTimer);
        // Wait until the native bounce animation settles.
        syncTimer = window.setTimeout(() => forceSync(), 480);
      }
    };

    window.addEventListener('touchstart', onTouchStart, { passive: true });
    window.addEventListener('touchmove', onTouchMove, { passive: true });
    window.addEventListener('touchend', onTouchEnd, { passive: true });
    window.addEventListener('touchcancel', cancelGesture, { passive: true });

    return () => {
      window.removeEventListener('touchstart', onTouchStart);
      window.removeEventListener('touchmove', onTouchMove);
      window.removeEventListener('touchend', onTouchEnd);
      window.removeEventListener('touchcancel', cancelGesture);
      window.clearTimeout(syncTimer);
    };
  }, [name]);

  useEffect(() => {
    const timer = window.setTimeout(() => setEntranceDone(true), 2000);
    return () => window.clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (!name) {
      window.clearTimeout(switchTimeoutRef.current);
      window.clearTimeout(glintTimeoutRef.current);
      switchingRef.current = false;
      nextIsPhraseRef.current = true;
      nextSwitchAtRef.current = Number.POSITIVE_INFINITY;
      clickCountRef.current = 0;
      lastClickAtRef.current = 0;
      lockUntilRef.current = 0;
      setGlinting(false);
      setPhrase(null);
      setTitleSwitching(false);
    }
  }, [name]);

  const triggerGlitch = useCallback(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return false;

    const vars: LetterStyle[] = [];
    const sliceShift = () => `${((Math.random() < 0.5 ? -1 : 1) * (5 + Math.random() * 14)).toFixed(1)}px`;
    const rnd = (amp: number) => (Math.random() * 2 - 1) * amp;

    for (let i = 0; i < 64; i++) {
      if (Math.random() < 0.15) {
        vars.push({ '--gdelay': '10s' });
        continue;
      }
      vars.push({
        '--gdelay': `${(Math.random() * 0.07).toFixed(3)}s`,
        '--gdur': `${(0.14 + Math.random() * 0.08).toFixed(2)}s`,
        '--gx1': sliceShift(),
        '--gx2': sliceShift(),
        '--gx3': sliceShift(),
        '--gcx1': sliceShift(),
        '--gcy1': `${rnd(2).toFixed(1)}px`,
        '--gcx2': sliceShift(),
        '--gcy2': `${rnd(2).toFixed(1)}px`,
      });
    }

    const palette = ['#00ffff', '#00ffff', '#ff00ff', '#b026ff', '#b026ff', '#39ff14'];
    const bars: LetterStyle[] = Array.from({ length: 4 }, () => ({
      top: `${(8 + Math.random() * 82).toFixed(1)}%`,
      left: `${(Math.random() * 80).toFixed(1)}%`,
      width: `${(12 + Math.random() * 45).toFixed(1)}%`,
      height: `${Math.random() < 0.75 ? 1.5 : 3}px`,
      background: palette[Math.floor(Math.random() * palette.length)],
      '--bar-delay': `${(Math.random() * 0.08).toFixed(3)}s`,
      '--bar-shift': `${((Math.random() < 0.5 ? -1 : 1) * (4 + Math.random() * 10)).toFixed(1)}px`,
    }));

    setGlitchVars(vars);
    setGlitchBars(bars);
    setGlitchMagenta(Math.random() < 0.5 ? '#ff00ff' : '#b026ff');
    setGlitching(true);
    window.clearTimeout(glitchTimeoutRef.current);
    glitchTimeoutRef.current = window.setTimeout(() => setGlitching(false), 330);
    return true;
  }, []);

  useEffect(() => {
    if (name) return;
    const timer = window.setTimeout(() => triggerGlitch(), 500);
    return () => window.clearTimeout(timer);
  }, [name, triggerGlitch]);

  useEffect(() => {
    if (!name) return;
    const timer = window.setTimeout(() => triggerGlitch(), 300);
    return () => window.clearTimeout(timer);
  }, [name, triggerGlitch]);

  const stopGlint = useCallback(() => {
    window.clearTimeout(glintTimeoutRef.current);
    setGlinting(false);
  }, []);

  const performSwitch = useCallback(() => {
    if (switchingRef.current) return;
    stopGlint();
    switchingRef.current = true;
    setTitleSwitching(true);

    const showPhrase = nextIsPhraseRef.current;
    nextIsPhraseRef.current = !nextIsPhraseRef.current;

    window.clearTimeout(switchTimeoutRef.current);
    switchTimeoutRef.current = window.setTimeout(() => {
      setPhrase(showPhrase ? pickNextTrainingTitle() : null);
      switchingRef.current = false;
      setTitleSwitching(false);
    }, 280);
  }, [stopGlint]);

  const switchTextNow = useCallback(() => {
    if (!name) return;
    stopGlint();
    window.clearTimeout(switchTimeoutRef.current);
    switchingRef.current = false;
    setTitleSwitching(false);
    const showPhrase = nextIsPhraseRef.current;
    nextIsPhraseRef.current = !nextIsPhraseRef.current;
    setPhrase(showPhrase ? pickNextTrainingTitle() : null);
    setCycleSignal(s => s + 1);
  }, [name, stopGlint]);

  useEffect(() => {
    if (!name) {
      nextSwitchAtRef.current = Number.POSITIVE_INFINITY;
      return;
    }
    let timer = 0;
    const schedule = (ms: number) => {
      nextSwitchAtRef.current = performance.now() + ms;
      timer = window.setTimeout(tick, ms);
    };
    const tick = () => {
      if (!document.hidden) performSwitch();
      schedule(17500);
    };
    schedule(17500);
    return () => window.clearTimeout(timer);
  }, [name, cycleSignal, performSwitch]);

  useEffect(() => {
    let glintTimer = 0;
    const runGlint = () => {
      if (document.hidden) {
        glintTimer = window.setTimeout(runGlint, 20000);
        return;
      }
      const now = performance.now();
      if (!switchingRef.current && now + 2600 <= nextSwitchAtRef.current) {
        setGlintReverse(Math.random() < 0.5);
        setGlinting(true);
        window.clearTimeout(glintTimeoutRef.current);
        glintTimeoutRef.current = window.setTimeout(() => setGlinting(false), 2250);
        glintTimer = window.setTimeout(runGlint, 20000);
      } else {
        const wait = Math.max(500, nextSwitchAtRef.current - now + 600);
        glintTimer = window.setTimeout(runGlint, wait);
      }
    };
    glintTimer = window.setTimeout(runGlint, 20000);

    const glitchInterval = window.setInterval(() => {
      if (document.hidden) return;
      if (!triggerGlitch()) return;
      window.clearTimeout(glitchSwitchRef.current);
      glitchSwitchRef.current = window.setTimeout(() => switchTextNow(), 140);
    }, 35000);

    return () => {
      window.clearTimeout(glintTimer);
      window.clearInterval(glitchInterval);
      window.clearTimeout(glintTimeoutRef.current);
      window.clearTimeout(glitchTimeoutRef.current);
      window.clearTimeout(glitchSwitchRef.current);
    };
  }, [triggerGlitch, switchTextNow]);

  const handleTitleClick = useCallback(() => {
    if (!name) return;
    const now = Date.now();
    if (now < lockUntilRef.current) return;

    if (now - lastClickAtRef.current > 3000) clickCountRef.current = 0;
    lastClickAtRef.current = now;
    clickCountRef.current += 1;

    if (clickCountRef.current >= 5) {
      clickCountRef.current = 0;
      lockUntilRef.current = now + 10000;
      stopGlint();
      window.clearTimeout(switchTimeoutRef.current);
      switchingRef.current = false;
      setTitleSwitching(false);
      setPhrase('в очко себе потыкай');
      setCycleSignal(s => s + 1);
      return;
    }

    performSwitch();
    setCycleSignal(s => s + 1);
  }, [name, performSwitch, stopGlint]);

  const renderLetters = (text: string) => {
    const words = text.split(' ');
    const total = words.reduce((sum, w) => sum + [...w].length, 0);
    const step = total > 1 ? Math.min(0.045, 0.9 / (total - 1)) : 0;
    let charIndex = 0;

    return words.map((word, wi) => {
      const letters = [...word].map((ch, ci) => {
        const idx = charIndex++;
        const order = glintReverse ? total - 1 - idx : idx;
        const style: LetterStyle = {
          ...(glitchVars[idx] || {}),
          '--glint-delay': `${(order * step).toFixed(3)}s`,
        };
        return (
          <span key={ci} className="title-letter" data-char={ch} style={style}>
            {ch}
          </span>
        );
      });
      return (
        <Fragment key={wi}>
          {wi > 0 ? ' ' : null}
          <span className="title-word">{letters}</span>
        </Fragment>
      );
    });
  };

  const renderArtifacts = () => (
    <span className="title-artifacts" aria-hidden="true">
      {glitchBars.map((style, i) => (
        <i key={i} className="title-artifact" style={style} />
      ))}
    </span>
  );

  const renderTitle = (clickable: boolean) => {
    const fxClasses = `${glinting ? ' title-glinting' : ''}${glitching ? ' title-glitching' : ''}`;
    const titleStyle = { '--glitch-magenta': glitchMagenta } as LetterStyle;

    return (
      <div className={`title-wrap${titleSwitching ? ' switching' : ''}`}>
        {phrase ? (
          <h1
            key={`phrase-${phrase}`}
            className={`title title-phrase${clickable ? ' title-clickable' : ''}${fxClasses}`}
            style={titleStyle}
            onClick={clickable ? handleTitleClick : undefined}
          >
            {renderLetters(phrase)}
            {renderArtifacts()}
          </h1>
        ) : (
          <h1
            className={`title${!entranceDone ? ` ${titleAnim}` : ''}${clickable ? ' title-clickable' : ''}${fxClasses}`}
            style={titleStyle}
            onClick={clickable ? handleTitleClick : undefined}
            role={clickable ? 'button' : undefined}
            tabIndex={clickable ? 0 : undefined}
          >
            {renderLetters(MAIN_TITLE)}
            {renderArtifacts()}
          </h1>
        )}
      </div>
    );
  };

  const logout = useCallback(() => {
    if (!window.confirm('Выйти и ввести другой код?')) return;
    clearUserName();
    setName('');
    setCode('');
    setError('');
    setPhrase(null);
  }, []);

  if (!name) {
    return (
      <div className="app">
        {renderTitle(false)}

        <div className="login-card">
          <h3 className="login-title">🔒 Введите код</h3>
          <input
            type="password"
            value={code}
            onChange={e => setCode(e.target.value)}
            onKeyDown={e => {
              if (e.key === 'Enter') login();
            }}
            placeholder="Код доступа"
            className="modal-input login-input"
            autoFocus
          />
          {error && <p className="login-error">{error}</p>}
          <button
            className="btn-save login-btn"
            onClick={login}
            disabled={checking || !code.trim()}
          >
            {checking ? 'Проверяем…' : 'Войти'}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="app">
      {renderTitle(true)}

      <div className="calendar-wrap">
        <div className="user-row">
          <div className="user-left">
            <span
              className={`sync-status${synced ? ' online' : ''}`}
              role="status"
              title={synced ? 'Синхронизировано' : 'Подключение…'}
              aria-label={synced ? 'Синхронизировано' : 'Подключение'}
            />
            <button className="user-chip" onClick={logout}>
              {name}
            </button>
          </div>
          <button
            type="button"
            className={`theme-switch${theme === 'light' ? ' light' : ''}`}
            title={theme === 'light' ? 'Переключить на тёмную тему' : 'Переключить на светлую тему'}
            aria-label="Переключить тему"
            aria-pressed={theme === 'light'}
            onClick={() => setTheme(t => (t === 'light' ? 'dark' : 'light'))}
          >
            <span className="theme-switch-knob">
              <span key={theme} className="theme-switch-icon">
                {theme === 'light' ? '☀️' : '🌙'}
              </span>
            </span>
          </button>
        </div>

        <Calendar roomId={roomId} />
      </div>
    </div>
  );
}
