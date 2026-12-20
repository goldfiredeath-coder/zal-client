import { useEffect, useState } from 'react';
import { connect, disconnect, getUserName, setUserName } from './yjs';
import Calendar from './Calendar';

function getRoomId(): string {
  const hash = window.location.hash.slice(1);
  return hash || 'sync';
}

export default function App() {
  const roomId = getRoomId();
  const [name, setName] = useState<string>(() => getUserName());
  const [pickerOpen, setPickerOpen] = useState(false);
  const [draft, setDraft] = useState('');

  useEffect(() => {
    connect(roomId);
    return () => disconnect();
  }, [roomId]);

  const openPicker = () => {
    setDraft(name);
    setPickerOpen(true);
  };

  const chooseName = (value: string) => {
    const trimmed = value.trim();
    if (!trimmed) return;
    setUserName(trimmed);
    setName(trimmed);
    setPickerOpen(false);
  };

  return (
    <div className="app">
      <h1 className="title">Когда в зал?</h1>
      <p className="subtitle">Выбери дату тренировки с шизом</p>

      {name && (
        <button className="user-chip" onClick={openPicker}>
          👤 {name}
        </button>
      )}

      <Calendar roomId={roomId} />

      {(!name || pickerOpen) && (
        <div className="modal-overlay" onClick={() => name && setPickerOpen(false)}>
          <div className="modal name-modal" onClick={e => e.stopPropagation()}>
            <div className="modal-header">
              <h3>Как тебя зовут?</h3>
              {name && (
                <button className="modal-close" onClick={() => setPickerOpen(false)}>✕</button>
              )}
            </div>

            <p className="name-hint">Имя будет видно в уведомлениях о тренировках</p>

            <div className="radio-group name-quick">
              {['Рома', 'Женя'].map(option => (
                <button
                  key={option}
                  className={`radio-btn${draft === option ? ' active' : ''}`}
                  onClick={() => setDraft(option)}
                >
                  {option}
                </button>
              ))}
            </div>

            <input
              type="text"
              value={draft}
              onChange={e => setDraft(e.target.value)}
              onKeyDown={e => {
                if (e.key === 'Enter') chooseName(draft);
              }}
              placeholder="Или впиши своё имя..."
              className="modal-input"
            />

            <div className="modal-actions">
              <button
                className="btn-save"
                onClick={() => chooseName(draft)}
                disabled={!draft.trim()}
              >
                Сохранить
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
