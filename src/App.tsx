import { useEffect, useState, useCallback } from 'react';
import { connect, disconnect, getUserName, setUserName, clearUserName } from './yjs';
import Calendar from './Calendar';

function getRoomId(): string {
  const hash = window.location.hash.slice(1);
  return hash || 'sync';
}

export default function App() {
  const roomId = getRoomId();
  const [name, setName] = useState<string>(() => getUserName());
  const [code, setCode] = useState('');
  const [error, setError] = useState('');
  const [checking, setChecking] = useState(false);

  useEffect(() => {
    if (!name) return;
    connect(roomId);
    return () => disconnect();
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
        <h1 className="title">Когда в зал?</h1>
        <p className="subtitle">Выбери дату тренировки с шизом</p>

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
      <h1 className="title">Когда в зал?</h1>
      <p className="subtitle">Выбери дату тренировки с шизом</p>

      <button className="user-chip" onClick={logout}>
        👤 {name}
      </button>

      <Calendar roomId={roomId} />
    </div>
  );
}
