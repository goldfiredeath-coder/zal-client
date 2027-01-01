import { useEffect, useState, useCallback } from 'react';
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

const TITLE_CHARS = [...'Когда в зал?'];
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
  const [theme, setTheme] = useState<Theme>(getInitialTheme);
  const [phrase, setPhrase] = useState('');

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
    if (!phrase) return;
    const timer = window.setTimeout(() => setPhrase(''), 8000);
    return () => window.clearTimeout(timer);
  }, [phrase]);

  const handleTitleClick = useCallback(() => {
    if (phrase) {
      setPhrase('');
      return;
    }
    setPhrase(pickNextTrainingTitle());
  }, [phrase]);

  const renderTitle = (clickable: boolean) => {
    if (phrase) {
      return (
        <h1
          key={`phrase-${phrase}`}
          className={`title title-phrase${clickable ? ' title-clickable' : ''}`}
          onClick={clickable ? handleTitleClick : undefined}
        >
          {phrase}
        </h1>
      );
    }

    return (
      <h1
        className={`title ${titleAnim}${clickable ? ' title-clickable' : ''}`}
        onClick={clickable ? handleTitleClick : undefined}
        role={clickable ? 'button' : undefined}
        tabIndex={clickable ? 0 : undefined}
      >
        {TITLE_CHARS.map((ch, i) => (
          <span
            key={i}
            className="title-letter"
            style={{ animationDelay: `${(i * 0.045).toFixed(3)}s, ${(i * 0.04).toFixed(3)}s` }}
          >
            {ch === ' ' ? '\u00A0' : ch}
          </span>
        ))}
      </h1>
    );
  };

  const logout = useCallback(() => {
    if (!window.confirm('Выйти и ввести другой код?')) return;
    clearUserName();
    setName('');
    setCode('');
    setError('');
    setPhrase('');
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
