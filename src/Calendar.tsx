import { memo, useEffect, useLayoutEffect, useRef, useState, useCallback } from 'react';
import type { MouseEvent as ReactMouseEvent } from 'react';
import { getDayData, saveDayData, saveHistoryData, hasDayData, clearDayData, getBookedDates, isBusyDate, toggleBusyDate } from './yjs';
import type { DayData } from './yjs';
import WeightChart from './WeightChart';
import StrengthView from './StrengthView';
import StrengthEditor from './StrengthEditor';
import MonthPicker from './MonthPicker';

interface CalendarProps {
  roomId: string;
}

const MONTHS_RU = [
  'Январь', 'Февраль', 'Март', 'Апрель', 'Май', 'Июнь',
  'Июль', 'Август', 'Сентябрь', 'Октябрь', 'Ноябрь', 'Декабрь'
];

const DAYS_RU = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'];

const DAY_MS = 24 * 60 * 60 * 1000;
const MAX_DAYS_AHEAD = 7;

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

function startOfDay(d: Date): number {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
}

function isToday(d: Date): boolean {
  const today = new Date();
  return d.getFullYear() === today.getFullYear() &&
    d.getMonth() === today.getMonth() &&
    d.getDate() === today.getDate();
}

function isPastDate(d: Date): boolean {
  return startOfDay(d) < startOfDay(new Date());
}

function isTooFarDate(d: Date): boolean {
  return startOfDay(d) - startOfDay(new Date()) > MAX_DAYS_AHEAD * DAY_MS;
}

function formatUpdated(ts?: number): string {
  if (!ts) return '—';
  return new Date(ts).toLocaleString('ru-RU', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function formatWeight(value: string): string {
  const trimmed = (value || '').trim();
  if (!trimmed) return '—';
  const numeric = Number(trimmed.replace(',', '.'));
  return Number.isFinite(numeric) ? `${trimmed} кг` : trimmed;
}

function toNumber(value: string): number | null {
  const match = (value || '').replace(',', '.').match(/-?\d+(?:\.\d+)?/);
  if (!match) return null;
  const numeric = Number(match[0]);
  return Number.isFinite(numeric) ? numeric : null;
}

function getMonthCells(year: number, month: number): Date[] {
  const first = new Date(year, month, 1);
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const lead = (first.getDay() + 6) % 7;
  const cells: Date[] = [];

  for (let i = lead; i > 0; i--) {
    cells.push(new Date(year, month, 1 - i));
  }
  for (let day = 1; day <= daysInMonth; day++) {
    cells.push(new Date(year, month, day));
  }

  let nextDay = 1;
  while (cells.length % 7 !== 0) {
    cells.push(new Date(year, month + 1, nextDay++));
  }

  return cells;
}

const calendarToday = new Date();
const CALENDAR_START_YEAR = 2026;
const CALENDAR_START_MONTH = 11; // Декабрь 2026
const CALENDAR_END_YEAR = Math.max(calendarToday.getFullYear() + 2, CALENDAR_START_YEAR + 2);
const CALENDAR_YEARS: number[] = [];
for (let year = CALENDAR_START_YEAR; year <= CALENDAR_END_YEAR; year++) {
  CALENDAR_YEARS.push(year);
}
const CALENDAR_MONTHS: { year: number; month: number; key: string }[] = [];
for (const year of CALENDAR_YEARS) {
  const startMonth = year === CALENDAR_START_YEAR ? CALENDAR_START_MONTH : 0;
  for (let month = startMonth; month < 12; month++) {
    CALENDAR_MONTHS.push({ year, month, key: `${year}-${month}` });
  }
}

function monthIndex(year: number, month: number): number {
  return CALENDAR_MONTHS.findIndex(item => item.year === year && item.month === month);
}

interface MonthSectionProps {
  year: number;
  month: number;
  revision: number;
  busyMode: boolean;
  onOpenPicker: (year: number, month: number) => void;
  onDayClick: (dateStr: string, date: Date) => void;
  onBusyClick: (dateStr: string, date: Date) => void;
}

const MonthSection = memo(function MonthSection({
  year,
  month,
  revision,
  busyMode,
  onOpenPicker,
  onDayClick,
  onBusyClick,
}: MonthSectionProps) {
  void revision;

  return (
    <section className="month-section">
      <button
        type="button"
        className="month-title"
        onClick={() => onOpenPicker(year, month)}
      >
        {MONTHS_RU[month]} {year}
      </button>

      <div className="calendar-weekdays">
        {DAYS_RU.map(day => (
          <div key={day} className="weekday">{day}</div>
        ))}
      </div>

      <div className="calendar-grid">
        {getMonthCells(year, month).map((date, i) => {
          const dateStr = formatDate(date);
          const otherMonth = date.getMonth() !== month;
          const past = isPastDate(date);
          const booked = hasDayData(dateStr);
          const bookedPast = booked && past;
          const busy = !past && isBusyDate(dateStr);
          const warning = booked && !past && getDayData(dateStr).bet === 'yes';
          const disabled = past && !booked;

          const className = [
            'calendar-day',
            otherMonth ? 'other-month' : '',
            isToday(date) ? 'today' : '',
            booked && !past ? 'day-booked' : '',
            warning ? 'day-warning' : '',
            bookedPast ? 'day-past' : '',
            busy ? 'day-busy' : '',
          ].filter(Boolean).join(' ');

          return (
            <button
              key={i}
              className={className}
              onClick={() => (busyMode ? onBusyClick(dateStr, date) : onDayClick(dateStr, date))}
              disabled={disabled}
            >
              {date.getDate()}
              {warning && <span className="warn-marks">!!!</span>}
            </button>
          );
        })}
      </div>
    </section>
  );
});

export default function Calendar({ roomId }: CalendarProps) {
  void roomId;
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const suppressClickRef = useRef(false);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [busyMode, setBusyMode] = useState(false);
  const [positioned, setPositioned] = useState(false);
  const [pickerStart, setPickerStart] = useState<{ year: number; month: number }>(() => ({
    year: calendarToday.getFullYear(),
    month: calendarToday.getMonth(),
  }));
  const [users] = useState<Map<number, string>>(new Map());
  const [tick, setTick] = useState(0);

  const [modalOpen, setModalOpen] = useState(false);
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [chartOpen, setChartOpen] = useState(false);
  const [strengthViewOpen, setStrengthViewOpen] = useState(false);
  const [strengthEditorOpen, setStrengthEditorOpen] = useState(false);
  const [modalDate, setModalDate] = useState<string>('');
  const [form, setForm] = useState<DayData>({ time: '16:00', place: '', workout: [], bet: '', betText: '', milk: '', milkBuyer: '', historyRoma: '', historyZhenya: '', weightRoma: '', weightZhenya: '' });
  const [notice, setNotice] = useState<string>('');

  const openModal = useCallback((dateStr: string) => {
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

  const closeDetails = useCallback(() => {
    setDetailsOpen(false);
    setConfirmOpen(false);
    setModalDate('');
  }, []);

  const editFromDetails = useCallback(() => {
    setDetailsOpen(false);
    setForm(getDayData(modalDate));
    setModalOpen(true);
  }, [modalDate]);

  const confirmCancelTraining = useCallback(() => {
    clearDayData(modalDate);
    setConfirmOpen(false);
    setDetailsOpen(false);
    setModalOpen(false);
    setModalDate('');
  }, [modalDate]);

  const saveHistory = useCallback(() => {
    if (!modalDate || !isToday(parseDate(modalDate))) {
      setHistoryOpen(false);
      return;
    }
    saveHistoryData(modalDate, {
      historyRoma: form.historyRoma,
      historyZhenya: form.historyZhenya,
      weightRoma: form.weightRoma,
      weightZhenya: form.weightZhenya,
    });
    setHistoryOpen(false);
  }, [modalDate, form.historyRoma, form.historyZhenya, form.weightRoma, form.weightZhenya]);

  const handleDayClick = useCallback((dateStr: string, date: Date) => {
    if (isTooFarDate(date)) {
      setNotice('РАНО СТАВИТЬ ЭТОТ ДЕНЬ');
      return;
    }

    const booked = hasDayData(dateStr);

    if (isPastDate(date)) {
      if (booked) {
        setModalDate(dateStr);
        setForm(getDayData(dateStr));
        setHistoryOpen(true);
      }
      return;
    }

    if (booked) {
      setModalDate(dateStr);
      setForm(getDayData(dateStr));
      setDetailsOpen(true);
      return;
    }

    openModal(dateStr);
  }, [openModal]);

  const handleBusyClick = useCallback((dateStr: string, date: Date) => {
    if (isPastDate(date)) return;
    if (isTooFarDate(date)) {
      setNotice('РАНО СТАВИТЬ ЭТОТ ДЕНЬ');
      return;
    }
    toggleBusyDate(dateStr);
  }, []);

  useEffect(() => {
    if (modalOpen && modalDate) {
      setForm(getDayData(modalDate));
    }
  }, [modalOpen, modalDate]);

  useEffect(() => {
    let timer = 0;
    const handleChange = () => {
      if (timer) return;
      timer = window.setTimeout(() => {
        timer = 0;
        setTick(t => t + 1);
      }, 60);
    };

    window.addEventListener('yjs-change', handleChange);
    handleChange();

    return () => {
      window.removeEventListener('yjs-change', handleChange);
      window.clearTimeout(timer);
    };
  }, []);

  useLayoutEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    const now = new Date();
    const index = monthIndex(now.getFullYear(), now.getMonth());
    if (index < 0) {
      setPositioned(true);
      return;
    }

    let settled = false;
    let started = false;
    let resizeObserver: ResizeObserver | null = null;
    let retryTimer = 0;
    let raf1 = 0;
    let raf2 = 0;

    const cleanupPositioning = () => {
      resizeObserver?.disconnect();
      resizeObserver = null;
      window.clearTimeout(retryTimer);
    };

    const finish = () => {
      el.style.scrollSnapType = '';
      el.style.scrollBehavior = '';
      cleanupPositioning();
      setPositioned(true);
    };

    const targetLeft = () => index * el.clientWidth;

    const verifyAndShow = () => {
      if (settled) return;
      const target = targetLeft();
      if (el.clientWidth > 0 && Math.abs(el.scrollLeft - target) > 1) {
        el.scrollLeft = target;
      }
      settled = true;
      cleanupPositioning();
      setPositioned(true);
    };

    const apply = () => {
      if (settled || started) return;
      const width = el.clientWidth;
      if (width <= 0) return;

      started = true;
      el.style.scrollSnapType = 'none';
      el.style.scrollBehavior = 'auto';
      el.scrollLeft = index * width;

      raf1 = window.requestAnimationFrame(() => {
        if (settled) return;
        const w = el.clientWidth;
        if (w > 0) el.scrollLeft = index * w;
        el.style.scrollSnapType = '';
        el.style.scrollBehavior = '';
        raf2 = window.requestAnimationFrame(verifyAndShow);
      });
    };

    apply();

    if (!started) {
      if (typeof ResizeObserver !== 'undefined') {
        resizeObserver = new ResizeObserver(apply);
        resizeObserver.observe(el);
      }
      retryTimer = window.setTimeout(apply, 150);
    }

    const onUserInteract = () => {
      if (settled) return;
      settled = true;
      if (raf1) window.cancelAnimationFrame(raf1);
      if (raf2) window.cancelAnimationFrame(raf2);
      finish();
    };

    el.addEventListener('pointerdown', onUserInteract, { passive: true });
    el.addEventListener('touchstart', onUserInteract, { passive: true });
    el.addEventListener('wheel', onUserInteract, { passive: true });

    return () => {
      settled = true;
      if (raf1) window.cancelAnimationFrame(raf1);
      if (raf2) window.cancelAnimationFrame(raf2);
      cleanupPositioning();
      el.removeEventListener('pointerdown', onUserInteract);
      el.removeEventListener('touchstart', onUserInteract);
      el.removeEventListener('wheel', onUserInteract);
    };
  }, []);

  const openMonthPicker = useCallback((year: number, month: number) => {
    setPickerStart({ year, month });
    setPickerOpen(true);
  }, []);

  const scrollToMonth = (year: number, month: number) => {
    const el = scrollRef.current;
    if (!el) return;
    const index = monthIndex(year, month);
    if (index >= 0) {
      el.scrollTo({ left: index * el.clientWidth, behavior: 'smooth' });
    }
  };

  const handleMonthsWheel = (event: { deltaX: number; deltaY: number }) => {
    const el = scrollRef.current;
    if (!el) return;
    if (Math.abs(event.deltaY) > Math.abs(event.deltaX)) {
      el.scrollLeft += event.deltaY;
    }
  };

  const handleMonthsMouseDown = (event: ReactMouseEvent<HTMLDivElement>) => {
    if (event.button !== 0) return;
    const el = scrollRef.current;
    if (!el) return;

    const startX = event.clientX;
    const startLeft = el.scrollLeft;
    let moved = false;

    const onMove = (ev: MouseEvent) => {
      const dx = ev.clientX - startX;
      if (!moved && Math.abs(dx) > 4) moved = true;
      if (!moved) return;
      ev.preventDefault();
      el.scrollLeft = startLeft - dx;
    };

    const onUp = () => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
      if (moved) {
        suppressClickRef.current = true;
        window.setTimeout(() => { suppressClickRef.current = false; }, 50);
      }
    };

    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
  };

  const handleMonthsClickCapture = (event: ReactMouseEvent<HTMLDivElement>) => {
    if (suppressClickRef.current) {
      suppressClickRef.current = false;
      event.preventDefault();
      event.stopPropagation();
    }
  };

  const weightPoints = chartOpen
    ? getBookedDates()
        .sort()
        .map(str => {
          const data = getDayData(str);
          return { date: str, roma: toNumber(data.weightRoma), zhenya: toNumber(data.weightZhenya) };
        })
        .filter(point => point.roma !== null || point.zhenya !== null)
    : [];

  const detailsData = detailsOpen && modalDate ? getDayData(modalDate) : null;
  const historyReadOnly = modalDate ? !isToday(parseDate(modalDate)) : true;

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
      <div
        className={`months-scroll${positioned ? '' : ' positioning'}`}
        ref={scrollRef}
        onWheel={handleMonthsWheel}
        onMouseDown={handleMonthsMouseDown}
        onClickCapture={handleMonthsClickCapture}
      >
        {CALENDAR_MONTHS.map(({ year, month, key }) => (
          <MonthSection
            key={key}
            year={year}
            month={month}
            revision={tick}
            busyMode={busyMode}
            onOpenPicker={openMonthPicker}
            onDayClick={handleDayClick}
            onBusyClick={handleBusyClick}
          />
        ))}
      </div>

      {users.size > 0 && (
        <div className="users-info">
          <p className="users-text">
            👥 В сети: {users.size}
          </p>
        </div>
      )}

      <div className="calendar-actions">
        <button
          type="button"
          className={`busy-toggle-btn${busyMode ? ' active' : ''}`}
          onClick={() => setBusyMode(v => !v)}
        >
          {busyMode ? '✓ Занят' : '🚫 Занят'}
        </button>

        <button className="chart-btn" onClick={() => setStrengthViewOpen(true)}>
          🏋️ Сила
        </button>

        <button className="chart-btn" onClick={() => setChartOpen(true)}>
          📈 Вес
        </button>
      </div>

      {busyMode && (
        <p className="busy-hint">
          Нажми на дни в течение недели, когда не сможешь прийти — цифра станет красной. Повторный клик убирает отметку.
        </p>
      )}

      {chartOpen && (
        <div className="modal-overlay" onClick={() => setChartOpen(false)}>
          <div className="modal modal-wide" onClick={e => e.stopPropagation()}>
            <div className="modal-header">
              <h3>📈 График веса</h3>
              <button className="modal-close" onClick={() => setChartOpen(false)}>✕</button>
            </div>
            <WeightChart points={weightPoints} />
          </div>
        </div>
      )}

      {strengthViewOpen && <StrengthView onClose={() => setStrengthViewOpen(false)} />}

      {pickerOpen && (
        <MonthPicker
          years={CALENDAR_YEARS}
          startYear={CALENDAR_START_YEAR}
          startMonth={CALENDAR_START_MONTH}
          initialYear={pickerStart.year}
          initialMonth={pickerStart.month}
          onConfirm={(year, month) => {
            setPickerOpen(false);
            scrollToMonth(year, month);
          }}
          onClose={() => setPickerOpen(false)}
        />
      )}

      {notice && (
        <div className="modal-overlay" onClick={() => setNotice('')}>
          <div className="notice" onClick={e => e.stopPropagation()}>
            <p className="notice-text">{notice}</p>
            <button className="btn-save notice-ok" onClick={() => setNotice('')}>Понятно</button>
          </div>
        </div>
      )}

      {detailsOpen && detailsData && (
        <div className="modal-overlay" onClick={closeDetails}>
          <div className="modal" onClick={e => e.stopPropagation()}>
            <div className="modal-header">
              <h3>{modalDate ? parseDate(modalDate).getDate() + ' ' + MONTHS_RU[parseDate(modalDate).getMonth()] + ' ' + parseDate(modalDate).getFullYear() : ''}</h3>
              <button className="modal-close" onClick={closeDetails}>✕</button>
            </div>

            <div className="details-list">
              <div className="details-row">
                <span className="details-label">⏰ Время</span>
                <span className="details-value">{detailsData.time}</span>
              </div>
              <div className="details-row">
                <span className="details-label">📍 Место встречи</span>
                <span className="details-value">{detailsData.place || '—'}</span>
              </div>
              <div className="details-row">
                <span className="details-label">🏋️ Что треним</span>
                <span className="details-value">{detailsData.workout.length ? detailsData.workout.join(', ') : '—'}</span>
              </div>
              <div className="details-row">
                <span className="details-label">🤼 Спор кто опоздает</span>
                <span className="details-value">
                  {detailsData.bet === 'yes'
                    ? `Да${detailsData.betText ? ` — ${detailsData.betText}` : ''}`
                    : 'Нет'}
                </span>
              </div>
              <div className="details-row">
                <span className="details-label">🥛 Покупаем молоко</span>
                <span className="details-value">
                  {detailsData.milk === 'yes'
                    ? `Да${detailsData.milkBuyer ? ` — ${detailsData.milkBuyer}` : ''}`
                    : 'Нет'}
                </span>
              </div>
            </div>

            <p className="details-updated">Изменено: {formatUpdated(detailsData.updatedAt)}</p>

            {!historyReadOnly && (
              <button className="history-btn" onClick={() => setHistoryOpen(true)}>
                📓 История тренировки
              </button>
            )}

            <button className="btn-clear" onClick={() => setConfirmOpen(true)}>
              🗑️ Отменить треню
            </button>

            <div className="modal-actions">
              <button className="btn-cancel" onClick={closeDetails}>Закрыть</button>
              <button className="btn-save" onClick={editFromDetails}>✏️ Изменить</button>
            </div>
          </div>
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
                {['Щерба', 'Дунайская 92', 'Шинка', 'Метро Ботаника'].map(name => (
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
              <label className="modal-label">🏋️ Что треним?</label>
              <div className="quick-buttons">
                {['Сиськи', 'Ноги', 'Спина', 'Руки', 'Плечи'].map(name => (
                  <button
                    key={name}
                    className={`quick-btn${form.workout.includes(name) ? ' active' : ''}`}
                    onClick={() => setForm(f => ({
                      ...f,
                      workout: f.workout.includes(name)
                        ? f.workout.filter(w => w !== name)
                        : [...f.workout, name],
                    }))}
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
              <button className="btn-clear" onClick={() => setConfirmOpen(true)}>
                🗑️ Отменить тренировку
              </button>
            )}

            {!historyReadOnly && (
              <button className="history-btn" onClick={() => setStrengthEditorOpen(true)}>
                🏋️ Силовые
              </button>
            )}

            {!historyReadOnly && (
              <button className="history-btn" onClick={() => setHistoryOpen(true)}>
                📓 История тренировки
              </button>
            )}

            <div className="modal-actions">
              <button className="btn-cancel" onClick={closeModal}>Отмена</button>
              <button className="btn-save" onClick={saveAndClose}>Сохранить</button>
            </div>
          </div>
        </div>
      )}

      {strengthEditorOpen && (
        <StrengthEditor date={modalDate} onClose={() => setStrengthEditorOpen(false)} />
      )}

      {historyOpen && (
        <div className="modal-overlay" onClick={() => setHistoryOpen(false)}>
          <div className="modal" onClick={e => e.stopPropagation()}>
            <div className="modal-header">
              <h3>📓 История тренировки</h3>
              <button className="modal-close" onClick={() => setHistoryOpen(false)}>✕</button>
            </div>

            <div className="history-card">
              <div className="history-card-head">
                <span className="history-name">Рома</span>
                {historyReadOnly ? (
                  <span className="history-weight-value">{formatWeight(form.weightRoma)}</span>
                ) : (
                  <input
                    type="text"
                    inputMode="decimal"
                    value={form.weightRoma}
                    onChange={e => setForm(f => ({ ...f, weightRoma: e.target.value }))}
                    placeholder="Вес, кг"
                    className="modal-input history-weight-inline"
                  />
                )}
              </div>
              {historyReadOnly ? (
                <p className="history-text">{form.historyRoma || '—'}</p>
              ) : (
                <textarea
                  value={form.historyRoma}
                  onChange={e => setForm(f => ({ ...f, historyRoma: e.target.value }))}
                  placeholder="Что сделал Рома..."
                  rows={4}
                  className="modal-input history-field"
                />
              )}
            </div>

            <div className="history-card">
              <div className="history-card-head">
                <span className="history-name">Женя</span>
                {historyReadOnly ? (
                  <span className="history-weight-value">{formatWeight(form.weightZhenya)}</span>
                ) : (
                  <input
                    type="text"
                    inputMode="decimal"
                    value={form.weightZhenya}
                    onChange={e => setForm(f => ({ ...f, weightZhenya: e.target.value }))}
                    placeholder="Вес, кг"
                    className="modal-input history-weight-inline"
                  />
                )}
              </div>
              {historyReadOnly ? (
                <p className="history-text">{form.historyZhenya || '—'}</p>
              ) : (
                <textarea
                  value={form.historyZhenya}
                  onChange={e => setForm(f => ({ ...f, historyZhenya: e.target.value }))}
                  placeholder="Что сделал Женя..."
                  rows={4}
                  className="modal-input history-field"
                />
              )}
            </div>

            <div className="modal-actions">
              {historyReadOnly ? (
                <button className="btn-cancel" onClick={() => setHistoryOpen(false)}>Закрыть</button>
              ) : (
                <button className="btn-save" onClick={saveHistory}>Готово</button>
              )}
            </div>
          </div>
        </div>
      )}

      {confirmOpen && (
        <div className="modal-overlay" onClick={() => setConfirmOpen(false)}>
          <div className="notice" onClick={e => e.stopPropagation()}>
            <p className="notice-text">Ты уверен, хуйло?</p>
            <div className="notice-actions">
              <button className="btn-cancel" onClick={() => setConfirmOpen(false)}>Нет</button>
              <button className="btn-danger" onClick={confirmCancelTraining}>Да</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
