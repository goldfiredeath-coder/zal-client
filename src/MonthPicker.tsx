import { useLayoutEffect, useRef, useState } from 'react';

const MONTHS_RU = [
  'Январь', 'Февраль', 'Март', 'Апрель', 'Май', 'Июнь',
  'Июль', 'Август', 'Сентябрь', 'Октябрь', 'Ноябрь', 'Декабрь',
];

const ITEM_H = 36;
const VISIBLE_ROWS = 5;

function hapticTick() {
  try {
    const tg = (window as unknown as { Telegram?: { WebApp?: { HapticFeedback?: { selectionChanged?: () => void } } } }).Telegram;
    if (tg?.WebApp?.HapticFeedback?.selectionChanged) {
      tg.WebApp.HapticFeedback.selectionChanged();
      return;
    }
  } catch {
    // ignore
  }
  try {
    if (typeof navigator.vibrate === 'function') navigator.vibrate(6);
  } catch {
    // ignore
  }
}

interface MonthPickerProps {
  years: number[];
  startYear: number;
  startMonth: number;
  initialYear: number;
  initialMonth: number;
  onConfirm: (year: number, month: number) => void;
  onClose: () => void;
}

export default function MonthPicker({
  years,
  startYear,
  startMonth,
  initialYear,
  initialMonth,
  onConfirm,
  onClose,
}: MonthPickerProps) {
  const normalizedInitialMonth = initialYear === startYear && initialMonth < startMonth
    ? startMonth
    : initialMonth;

  const [year, setYear] = useState(initialYear);
  const [month, setMonth] = useState(normalizedInitialMonth);
  const monthRef = useRef<HTMLDivElement>(null);
  const yearRef = useRef<HTMLDivElement>(null);
  const lastTickRef = useRef(0);

  const monthsForYear = (value: number) => {
    const options = MONTHS_RU.map((name, index) => ({ name, index }));
    return value === startYear ? options.filter(option => option.index >= startMonth) : options;
  };

  const scrollCol = (el: HTMLDivElement | null, index: number, smooth = false) => {
    if (!el) return;
    el.scrollTo({ top: index * ITEM_H, behavior: smooth ? 'smooth' : 'auto' });
  };

  useLayoutEffect(() => {
    const options = monthsForYear(initialYear);
    const monthIdx = Math.max(options.findIndex(option => option.index === normalizedInitialMonth), 0);
    scrollCol(monthRef.current, monthIdx);
    scrollCol(yearRef.current, Math.max(years.indexOf(initialYear), 0));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const tick = () => {
    const now = Date.now();
    if (now - lastTickRef.current < 30) return;
    lastTickRef.current = now;
    hapticTick();
  };

  const handleMonthScroll = () => {
    const el = monthRef.current;
    if (!el) return;
    const options = monthsForYear(year);
    const idx = Math.min(options.length - 1, Math.max(0, Math.round(el.scrollTop / ITEM_H)));
    const actual = options[idx]?.index;
    if (actual === undefined) return;
    if (actual !== month) {
      setMonth(actual);
      tick();
    }
  };

  const handleYearScroll = () => {
    const el = yearRef.current;
    if (!el) return;
    const idx = Math.min(years.length - 1, Math.max(0, Math.round(el.scrollTop / ITEM_H)));
    const nextYear = years[idx];
    if (nextYear === undefined || nextYear === year) return;

    setYear(nextYear);
    tick();

    const nextOptions = monthsForYear(nextYear);
    if (!nextOptions.some(option => option.index === month)) {
      const nextMonth = nextOptions[0].index;
      setMonth(nextMonth);
      requestAnimationFrame(() => {
        scrollCol(monthRef.current, 0);
      });
    }
  };

  const pickMonth = (scrollIndex: number, actualMonth: number) => {
    setMonth(actualMonth);
    scrollCol(monthRef.current, scrollIndex, true);
    tick();
  };

  const pickYear = (index: number) => {
    const nextYear = years[index];
    setYear(nextYear);
    scrollCol(yearRef.current, index, true);
    tick();

    const nextOptions = monthsForYear(nextYear);
    if (!nextOptions.some(option => option.index === month)) {
      const nextMonth = nextOptions[0].index;
      setMonth(nextMonth);
      requestAnimationFrame(() => {
        scrollCol(monthRef.current, 0);
      });
    }
  };

  const monthOptions = monthsForYear(year);

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal month-picker" onClick={e => e.stopPropagation()}>
        <div className="modal-header">
          <h3>Выбор месяца</h3>
          <button className="modal-close" onClick={onClose}>✕</button>
        </div>

        <div className="picker-wheels" style={{ height: ITEM_H * VISIBLE_ROWS }}>
          <div className="picker-highlight" />
          <div className="picker-col picker-col-month" ref={monthRef} onScroll={handleMonthScroll}>
            <div className="picker-spacer" />
            {monthOptions.map((option, index) => (
              <button
                key={option.name}
                type="button"
                className={`picker-item${month === option.index ? ' active' : ''}`}
                onClick={() => pickMonth(index, option.index)}
              >
                {option.name}
              </button>
            ))}
            <div className="picker-spacer" />
          </div>
          <div className="picker-col picker-col-year" ref={yearRef} onScroll={handleYearScroll}>
            <div className="picker-spacer" />
            {years.map((value, index) => (
              <button
                key={value}
                type="button"
                className={`picker-item${year === value ? ' active' : ''}`}
                onClick={() => pickYear(index)}
              >
                {value}
              </button>
            ))}
            <div className="picker-spacer" />
          </div>
        </div>

        <div className="modal-actions">
          <button className="btn-cancel" onClick={onClose}>Отмена</button>
          <button className="btn-save" onClick={() => onConfirm(year, month)}>Выбрать</button>
        </div>
      </div>
    </div>
  );
}
