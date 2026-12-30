import { useLayoutEffect, useRef, useState } from 'react';

const MONTHS_RU = [
  'Январь', 'Февраль', 'Март', 'Апрель', 'Май', 'Июнь',
  'Июль', 'Август', 'Сентябрь', 'Октябрь', 'Ноябрь', 'Декабрь',
];

const ITEM_H = 44;

interface MonthPickerProps {
  years: number[];
  initialYear: number;
  initialMonth: number;
  onConfirm: (year: number, month: number) => void;
  onClose: () => void;
}

export default function MonthPicker({ years, initialYear, initialMonth, onConfirm, onClose }: MonthPickerProps) {
  const [year, setYear] = useState(initialYear);
  const [month, setMonth] = useState(initialMonth);
  const monthRef = useRef<HTMLDivElement>(null);
  const yearRef = useRef<HTMLDivElement>(null);

  const scrollCol = (el: HTMLDivElement | null, index: number, smooth = false) => {
    if (!el) return;
    el.scrollTo({ top: index * ITEM_H, behavior: smooth ? 'smooth' : 'auto' });
  };

  useLayoutEffect(() => {
    scrollCol(monthRef.current, initialMonth);
    const yearIndex = Math.max(years.indexOf(initialYear), 0);
    scrollCol(yearRef.current, yearIndex);
  }, [initialMonth, initialYear, years]);

  const handleMonthScroll = () => {
    const el = monthRef.current;
    if (!el) return;
    const index = Math.min(11, Math.max(0, Math.round(el.scrollTop / ITEM_H)));
    setMonth(prev => (prev === index ? prev : index));
  };

  const handleYearScroll = () => {
    const el = yearRef.current;
    if (!el) return;
    const index = Math.min(years.length - 1, Math.max(0, Math.round(el.scrollTop / ITEM_H)));
    setYear(prev => (prev === years[index] ? prev : years[index]));
  };

  const pickMonth = (index: number) => {
    setMonth(index);
    scrollCol(monthRef.current, index, true);
  };

  const pickYear = (index: number) => {
    setYear(years[index]);
    scrollCol(yearRef.current, index, true);
  };

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal month-picker" onClick={e => e.stopPropagation()}>
        <div className="modal-header">
          <h3>Выбор месяца</h3>
          <button className="modal-close" onClick={onClose}>✕</button>
        </div>

        <div className="picker-wheels">
          <div className="picker-highlight" />
          <div className="picker-col picker-col-month" ref={monthRef} onScroll={handleMonthScroll}>
            <div className="picker-spacer" />
            {MONTHS_RU.map((name, index) => (
              <button
                key={name}
                type="button"
                className={`picker-item${month === index ? ' active' : ''}`}
                onClick={() => pickMonth(index)}
              >
                {name}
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
