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
  'title-anim-blur',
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
    if (meta) meta.setAttribute('content', theme === 'light' ? '#f3f4f8' : '#0a0a0f');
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
          <button className="user-chip" onClick={logout}>
            👤 {name}
          </button>
          <button
            type="button"
            className={`sync-indicator${synced ? ' online' : ''}`}
            title={synced ? 'Синхронизировано (нажми, чтобы переподключиться)' : 'Нет связи с сервером (нажми, чтобы переподключиться)'}
            onClick={forceSync}
          >
            {synced ? 'синхронизировано' : 'переподключение…'}
          </button>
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
