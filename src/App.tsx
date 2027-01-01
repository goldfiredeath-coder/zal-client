import { useEffect, useState, useCallback } from 'react';
import { connect, disconnect, getUserName, setUserName, clearUserName, getSyncState, forceSync } from './yjs';
import Calendar from './Calendar';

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
    let moveRaf = 0;
    let resetTimer = 0;
    let syncTimer = 0;
    let fallbackSyncTimer = 0;
    let unblockTimer = 0;
    let pendingDy = 0;
    let transitionHandler: ((ev: TransitionEvent) => void) | null = null;

    const root = document.getElementById('root');

    const blockClick = (ev: MouseEvent) => {
      ev.preventDefault();
      ev.stopPropagation();
    };

    const onTouchStart = (e: TouchEvent) => {
      if (e.touches.length !== 1 || window.scrollY > 0) {
        startX = null;
        startY = null;
        return;
      }
      startX = e.touches[0].clientX;
      startY = e.touches[0].clientY;
      pulling = false;
    };

    const rubberBand = (dy: number) => {
      if (dy <= 0) return 0;
      const limit = Math.max(window.innerHeight, 520);
      return (dy * limit) / (dy + limit);
    };

    const resetRoot = (durationMs = 320) => {
      if (!root) return;
      window.clearTimeout(resetTimer);
      root.style.transition = `transform ${durationMs}ms cubic-bezier(0.22, 1, 0.36, 1)`;
      root.style.transform = '';
      resetTimer = window.setTimeout(() => {
        if (!root) return;
        root.style.transition = '';
        root.style.willChange = '';
      }, durationMs + 40);
    };

    const applyTransform = () => {
      moveRaf = 0;
      if (!root) return;
      root.style.transform = `translateY(${rubberBand(pendingDy)}px)`;
    };

    const triggerSyncAfterReturn = () => {
      window.clearTimeout(syncTimer);
      window.clearTimeout(fallbackSyncTimer);
      let fired = false;
      const run = () => {
        if (fired) return;
        fired = true;
        if (root && transitionHandler) {
          root.removeEventListener('transitionend', transitionHandler);
        }
        transitionHandler = null;
        window.clearTimeout(fallbackSyncTimer);
        window.clearTimeout(syncTimer);
        syncTimer = window.setTimeout(() => forceSync(), 60);
      };
      transitionHandler = (ev: TransitionEvent) => {
        if (ev.target === root && ev.propertyName === 'transform') run();
      };
      if (root) root.addEventListener('transitionend', transitionHandler);
      fallbackSyncTimer = window.setTimeout(run, 800);
    };

    const cancelGesture = () => {
      startX = null;
      startY = null;
    };

    const onTouchMove = (e: TouchEvent) => {
      if (startY === null || startX === null) return;
      if (e.touches.length !== 1) {
        if (pulling) {
          if (moveRaf) {
            window.cancelAnimationFrame(moveRaf);
            moveRaf = 0;
          }
          resetRoot();
          pulling = false;
        }
        cancelGesture();
        return;
      }
      const dx = e.touches[0].clientX - startX;
      const dy = e.touches[0].clientY - startY;

      if (!pulling) {
        if (Math.max(Math.abs(dx), Math.abs(dy)) < 8) return;
        // Horizontal swipes (months scroller) and upward scrolls stay native.
        if (Math.abs(dx) >= Math.abs(dy) || dy < 0) {
          cancelGesture();
          return;
        }
        pulling = true;
        if (root) {
          root.style.transition = 'none';
          root.style.willChange = 'transform';
        }
      }

      if (e.cancelable) e.preventDefault();
      pendingDy = dy;
      if (!moveRaf) moveRaf = window.requestAnimationFrame(applyTransform);
    };

    const finishPull = (e: TouchEvent, allowSync: boolean) => {
      if (startY === null) return;
      const endY = e.changedTouches[0]?.clientY ?? startY;
      const dy = endY - startY;
      if (pulling) {
        if (moveRaf) {
          window.cancelAnimationFrame(moveRaf);
          moveRaf = 0;
        }
        const duration = Math.round(Math.min(560, 300 + rubberBand(Math.max(0, dy)) * 0.35));
        resetRoot(duration);
        window.addEventListener('click', blockClick, true);
        window.clearTimeout(unblockTimer);
        unblockTimer = window.setTimeout(() => {
          window.removeEventListener('click', blockClick, true);
        }, 80);
        if (allowSync && dy > 80) {
          triggerSyncAfterReturn();
        }
      }
      cancelGesture();
      pulling = false;
    };

    const onTouchEnd = (e: TouchEvent) => finishPull(e, true);
    const onTouchCancel = (e: TouchEvent) => finishPull(e, false);

    window.addEventListener('touchstart', onTouchStart, { passive: true });
    window.addEventListener('touchmove', onTouchMove, { passive: false });
    window.addEventListener('touchend', onTouchEnd, { passive: true });
    window.addEventListener('touchcancel', onTouchCancel, { passive: true });

    return () => {
      window.removeEventListener('touchstart', onTouchStart);
      window.removeEventListener('touchmove', onTouchMove);
      window.removeEventListener('touchend', onTouchEnd);
      window.removeEventListener('touchcancel', onTouchCancel);
      window.removeEventListener('click', blockClick, true);
      if (moveRaf) window.cancelAnimationFrame(moveRaf);
      window.clearTimeout(resetTimer);
      window.clearTimeout(syncTimer);
      window.clearTimeout(fallbackSyncTimer);
      window.clearTimeout(unblockTimer);
      if (root && transitionHandler) {
        root.removeEventListener('transitionend', transitionHandler);
      }
      if (root) {
        root.style.transition = '';
        root.style.transform = '';
        root.style.willChange = '';
      }
    };
  }, [name]);

  const logout = useCallback(() => {
    if (!window.confirm('Выйти и ввести другой код?')) return;
    clearUserName();
    setName('');
    setCode('');
    setError('');
  }, []);

  if (!name) {
    return (
      <div className="app">
        <h1 className={`title ${titleAnim}`}>Когда в зал?</h1>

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
      <h1 className={`title ${titleAnim}`}>Когда в зал?</h1>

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
