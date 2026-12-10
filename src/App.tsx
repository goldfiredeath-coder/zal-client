import { useEffect } from 'react';
import { connect, disconnect } from './yjs';
import Calendar from './Calendar';

function getRoomId(): string {
  const hash = window.location.hash.slice(1);
  return hash || 'sync';
}

export default function App() {
  const roomId = getRoomId();

  useEffect(() => {
    connect(roomId);
    return () => disconnect();
  }, [roomId]);

  return (
    <div className="app">
      <h1 className="title">Когда в зал?</h1>
      <p className="subtitle">Выбери дату тренировки с шизом</p>
      <Calendar roomId={roomId} />
    </div>
  );
}
