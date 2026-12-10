import { useEffect, useRef, useState, useCallback } from 'react';
import { getYMap, getDayData, saveDayData, hasDayData, clearDayData, setSelectedDate } from './yjs';
import type { DayData } from './yjs';

interface CalendarProps {
  roomId: string;
}

const MONTHS_RU = [
  'Январь', 'Февраль', 'Март', 'Апрель', 'Май', 'Июнь',
  'Июль', 'Август', 'Сентябрь', 'Октябрь', 'Ноябрь', 'Декабрь'
];

const DAYS_RU = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'];

function formatDate(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function parseDate(str: string): Date {
  const [y, m, d] = str.split('-').map(Number);
  return new Date(y, m - 1, d);
}

function isToday(d: Date): boolean {
  const today = new Date();
  return d.getFullYear() === today.getFullYear() &&
    d.getMonth() === today.getMonth() &&
    d.getDate() === today.getDate();
}

function getDaysInMonth(year: number, month: number): { date: Date; otherMonth: boolean }[] {
  const days: { date: Date; otherMonth: boolean }[] = [];
  const firstDay = new Date(year, month, 1);
  let dayOfWeek = (firstDay.getDay() + 6) % 7;

  for (let i = dayOfWeek - 1; i >= 0; i--) {
    days.push({ date: new Date(year, month, -i), otherMonth: true });
  }

  const date = new Date(year, month, 1);
  while (date.getMonth() === month) {
    days.push({ date: new Date(date), otherMonth: false });
    date.setDate(date.getDate() + 1);
  }

  const remaining = 42 - days.length;
  for (let i = 1; i <= remaining; i++) {
    days.push({ date: new Date(year, month + 1, i), otherMonth: true });
  }

  return days;
}

function getTimeMinutes(time: string): number {
  const match = time.match(/^(\d{1,2}):(\d{2})$/);
  if (!match) return -1;
  return parseInt(match[1]) * 60 + parseInt(match[2]);
}

function getDateColor(dayData: DayData): 'default' | 'red' | 'green' {
  if (dayData.bet === 'no') return 'green';
  if (dayData.bet === 'yes') return 'red';

  const minutes = getTimeMinutes(dayData.time);
  if (minutes >= 0) {
    if (minutes < 15 * 60 || minutes > 19 * 60) {
      return 'red';
    }
  }

  return 'default';
}

export default function Calendar({ roomId }: CalendarProps) {
  const [selectedDate, setSelectedDateState] = useState<string>('');
  const selectedDateRef = useRef('');
  const [currentMonth, setCurrentMonth] = useState(new Date().getMonth());
  const [currentYear, setCurrentYear] = useState(new Date().getFullYear());
  const [users, setUsers] = useState<Map<number, string>>(new Map());
  const [, setTick] = useState(0);

  const [modalOpen, setModalOpen] = useState(false);
  const [modalDate, setModalDate] = useState<string>('');
  const [form, setForm] = useState<DayData>({ time: '16:00', place: '', bet: '', betText: '', milk: '', milkBuyer: '' });

  const openModal = useCallback((dateStr: string) => {
    setSelectedDate(dateStr);
    setModalDate(dateStr);
    setForm(getDayData(dateStr));
    setModalOpen(true);
  }, []);

  const closeModal = useCallback(() => {
    setModalOpen(false);
    setModalDate('');
  }, []);

  const saveAndClose = useCallback(() => {
    saveDayData(modalDate, form);
    closeModal();
  }, [modalDate, form, closeModal]);

  const cancelTraining = useCallback(() => {
    clearDayData(modalDate);
    closeModal();
  }, [modalDate, closeModal]);

  useEffect(() => {
    if (modalOpen && modalDate) {
      setForm(getDayData(modalDate));
    }
  }, [modalOpen, modalDate]);

  useEffect(() => {
    const handleChange = () => {
      const next = getYMap()?.get('selectedDate')?.toString() || '';
      if (next !== selectedDateRef.current) {
        selectedDateRef.current = next;
        setSelectedDateState(next);
        if (next) {
          const d = parseDate(next);
          setCurrentMonth(d.getMonth());
          setCurrentYear(d.getFullYear());
        }
      }
      setTick(t => t + 1);
    };

    window.addEventListener('yjs-change', handleChange);
    handleChange();

    return () => {
      window.removeEventListener('yjs-change', handleChange);
    };
  }, []);

  const prevMonth = () => {
    if (currentMonth === 0) {
      setCurrentMonth(11);
      setCurrentYear(y => y - 1);
    } else {
      setCurrentMonth(m => m - 1);
    }
  };

  const nextMonth = () => {
    if (currentMonth === 11) {
      setCurrentMonth(0);
      setCurrentYear(y => y + 1);
    } else {
      setCurrentMonth(m => m + 1);
    }
  };

  const days = getDaysInMonth(currentYear, currentMonth);
  const selectedDateObj = selectedDate ? parseDate(selectedDate) : null;
  const isSameDay = (d: Date) =>
    selectedDateObj &&
    d.getFullYear() === selectedDateObj.getFullYear() &&
    d.getMonth() === selectedDateObj.getMonth() &&
    d.getDate() === selectedDateObj.getDate();

  const adjustTime = (delta: number) => {
    const match = form.time.match(/^(\d{1,2}):(\d{2})$/);
    if (!match) return;
    let h = parseInt(match[1]);
    let m = parseInt(match[2]);
    m += delta * 30;
    while (m < 0) { m += 60; h--; }
    while (m >= 60) { m -= 60; h++; }
    h = Math.max(0, Math.min(23, h));
    setForm(f => ({ ...f, time: `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}` }));
  };

  const handleTimeBlur = () => {
    const match = form.time.match(/^(\d{1,2}):?(\d{0,2})$/);
    if (match) {
      let h = parseInt(match[1]);
      let m = match[2] ? parseInt(match[2]) : 0;
      h = Math.max(0, Math.min(23, h));
      m = Math.max(0, Math.min(59, m));
      setForm(f => ({ ...f, time: `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}` }));
    }
  };

  return (
    <div className="calendar-container">
      <div className="calendar-header">
        <button className="nav-btn" onClick={prevMonth}>◀</button>
        <h2 className="calendar-title">
          {MONTHS_RU[currentMonth]} {currentYear}
        </h2>
        <button className="nav-btn" onClick={nextMonth}>▶</button>
      </div>

      <div className="calendar-weekdays">
        {DAYS_RU.map(day => (
          <div key={day} className="weekday">{day}</div>
        ))}
      </div>

      <div className="calendar-grid">
        {days.map((item, i) => {
          const dateStr = formatDate(item.date);
          const today = isToday(item.date);
          const selected = isSameDay(item.date);
          const otherMonth = item.otherMonth;
          const dayData = getDayData(dateStr);
          const color = getDateColor(dayData);
          const booked = hasDayData(dateStr);

          return (
            <button
              key={i}
              className={`calendar-day${selected ? ' selected' : ''}${today ? ' today' : ''}${otherMonth ? ' other-month' : ''}${booked ? ' day-booked' : ''}${color === 'red' ? ' day-red' : ''}${color === 'green' ? ' day-green' : ''}`}
              onClick={() => !otherMonth && openModal(dateStr)}
              disabled={otherMonth}
            >
              {item.date.getDate()}
              {selected && (
                <span className="selected-dot">✓</span>
              )}
            </button>
          );
        })}
      </div>

      {selectedDate && (
        <div className="selected-info">
          <p className="selected-text">
            📅 Выбрано: <strong>{selectedDateObj?.getDate()} {MONTHS_RU[selectedDateObj!.getMonth()]} {selectedDateObj!.getFullYear()}</strong>
          </p>
        </div>
      )}

      {users.size > 0 && (
        <div className="users-info">
          <p className="users-text">
            👥 В сети: {users.size}
          </p>
        </div>
      )}

      {modalOpen && (
        <div className="modal-overlay" onClick={closeModal}>
          <div className="modal" onClick={e => e.stopPropagation()}>
            <div className="modal-header">
              <h3>{modalDate ? parseDate(modalDate).getDate() + ' ' + MONTHS_RU[parseDate(modalDate).getMonth()] + ' ' + parseDate(modalDate).getFullYear() : ''}</h3>
              <button className="modal-close" onClick={closeModal}>✕</button>
            </div>

            <div className="modal-section">
              <label className="modal-label">⏰ Время встречи для поездки в зал</label>
              <div className="time-input">
                <button className="time-btn" onClick={() => adjustTime(-1)}>▼</button>
                <input
                  type="text"
                  value={form.time}
                  onChange={e => setForm(f => ({ ...f, time: e.target.value }))}
                  onBlur={handleTimeBlur}
                  className="time-field"
                />
                <button className="time-btn" onClick={() => adjustTime(1)}>▲</button>
              </div>
            </div>

            <div className="modal-section">
              <label className="modal-label">📍 Место встречи</label>
              <input
                type="text"
                value={form.place}
                onChange={e => setForm(f => ({ ...f, place: e.target.value }))}
                placeholder="Введите место..."
                className="modal-input"
              />
              <div className="quick-buttons">
                {['Щерба', 'Дунайская 92', 'Шинка'].map(name => (
                  <button
                    key={name}
                    className={`quick-btn${form.place === name ? ' active' : ''}`}
                    onClick={() => setForm(f => ({ ...f, place: name }))}
                  >
                    {name}
                  </button>
                ))}
              </div>
            </div>

            <div className="modal-section">
              <label className="modal-label">🤼 Спор кто опоздает</label>
              <div className="radio-group">
                <button
                  className={`radio-btn${form.bet === 'yes' ? ' active' : ''}`}
                  onClick={() => setForm(f => ({ ...f, bet: 'yes', betText: f.bet === 'yes' ? f.betText : '' }))}
                >
                  Да
                </button>
                <button
                  className={`radio-btn${form.bet === 'no' ? ' active' : ''}`}
                  onClick={() => setForm(f => ({ ...f, bet: 'no', betText: '' }))}
                >
                  Нет
                </button>
              </div>
              {form.bet === 'yes' && (
                <div className="modal-section">
                  <label className="modal-label">💰 Спор на что</label>
                  <input
                    type="text"
                    value={form.betText}
                    onChange={e => setForm(f => ({ ...f, betText: e.target.value }))}
                    placeholder="Напишите условие..."
                    className="modal-input"
                  />
                </div>
              )}
            </div>

            <div className="modal-section">
              <label className="modal-label">🥛 Покупаем молоко</label>
              <div className="radio-group">
                <button
                  className={`radio-btn${form.milk === 'yes' ? ' active' : ''}`}
                  onClick={() => setForm(f => ({ ...f, milk: 'yes', milkBuyer: f.milk === 'yes' ? f.milkBuyer : '' }))}
                >
                  Да
                </button>
                <button
                  className={`radio-btn${form.milk === 'no' ? ' active' : ''}`}
                  onClick={() => setForm(f => ({ ...f, milk: 'no', milkBuyer: '' }))}
                >
                  Нет
                </button>
              </div>
              {form.milk === 'yes' && (
                <div className="modal-section">
                  <label className="modal-label">🛒 Кто покупает</label>
                  <div className="radio-group">
                    {['Женя', 'Женя'].map((name, i) => (
                      <button
                        key={i}
                        className={`radio-btn${form.milkBuyer === name ? ' active' : ''}`}
                        onClick={() => setForm(f => ({ ...f, milkBuyer: name }))}
                      >
                        {name}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {hasDayData(modalDate) && (
              <button className="btn-clear" onClick={cancelTraining}>
                🗑️ Отменить тренировку
              </button>
            )}

            <div className="modal-actions">
              <button className="btn-cancel" onClick={closeModal}>Отмена</button>
              <button className="btn-save" onClick={saveAndClose}>Сохранить</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
