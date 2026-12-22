import { useState } from 'react';
import WeightChart from './WeightChart';
import { EXERCISE_CATEGORIES, getExerciseById, calcE1RM, formatStrengthEntry } from './exercises';
import { getAllStrength, getBodyWeightForDate } from './yjs';

const MONTHS_RU_GEN = [
  'января', 'февраля', 'марта', 'апреля', 'мая', 'июня',
  'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря',
];

function formatDateShort(dateStr: string): string {
  const [, m, d] = dateStr.split('-').map(Number);
  if (!m || !d) return dateStr;
  return `${d} ${MONTHS_RU_GEN[m - 1]}`;
}

export default function StrengthView({ onClose }: { onClose: () => void }) {
  const [categoryId, setCategoryId] = useState(EXERCISE_CATEGORIES[0].id);
  const [exerciseId, setExerciseId] = useState(EXERCISE_CATEGORIES[0].exercises[0].id);

  const category = EXERCISE_CATEGORIES.find(cat => cat.id === categoryId) || EXERCISE_CATEGORIES[0];
  const exercise = getExerciseById(exerciseId) || category.exercises[0];

  const allStrength = getAllStrength();
  const points = Object.keys(allStrength)
    .sort()
    .map(date => {
      const day = allStrength[date];
      const romaEntry = day.roma[exercise.id];
      const zhenyaEntry = day.zhenya[exercise.id];
      const bwRoma = exercise.bodyweight ? getBodyWeightForDate(date, 'roma') : null;
      const bwZhenya = exercise.bodyweight ? getBodyWeightForDate(date, 'zhenya') : null;
      return {
        date,
        roma: romaEntry ? calcE1RM(exercise, romaEntry, bwRoma) : null,
        zhenya: zhenyaEntry ? calcE1RM(exercise, zhenyaEntry, bwZhenya) : null,
      };
    })
    .filter(point => point.roma !== null || point.zhenya !== null);

  const selectCategory = (id: string) => {
    setCategoryId(id);
    const found = EXERCISE_CATEGORIES.find(cat => cat.id === id);
    if (found) setExerciseId(found.exercises[0].id);
  };

  return (
    <div className="modal-overlay strength-overlay" onClick={onClose}>
      <div className="modal modal-wide strength-modal" onClick={e => e.stopPropagation()}>
        <div className="modal-header">
          <h3>🏋️ Силовые</h3>
          <button className="modal-close" onClick={onClose}>✕</button>
        </div>

        <div className="strength-modal-body">
          <div className="strength-chips">
            {EXERCISE_CATEGORIES.map(cat => (
              <button
                key={cat.id}
                className={`quick-btn${cat.id === category.id ? ' active' : ''}`}
                onClick={() => selectCategory(cat.id)}
              >
                {cat.title}
              </button>
            ))}
          </div>

          <div className="strength-chips">
            {category.exercises.map(ex => (
              <button
                key={ex.id}
                className={`quick-btn${ex.id === exercise.id ? ' active' : ''}`}
                onClick={() => setExerciseId(ex.id)}
              >
                {ex.name}
              </button>
            ))}
          </div>

          <div className="strength-chart">
            {points.length > 0 ? (
              <WeightChart
                points={points}
                kgStep={5}
                emptyText="Пока нет записей по этому упражнению."
              />
            ) : (
              <p className="chart-empty">Пока нет записей по этому упражнению.</p>
            )}
          </div>

          {points.length > 0 && (
            <div className="strength-entries">
              {points.map(({ date }) => {
                const day = allStrength[date];
                const roma = day.roma[exercise.id];
                const zhenya = day.zhenya[exercise.id];
                return (
                  <div className="strength-entry-row" key={date}>
                    <span className="strength-entry-date">{formatDateShort(date)}</span>
                    <span>Рома: {roma ? formatStrengthEntry(exercise, roma) : '—'}</span>
                    <span>Женя: {zhenya ? formatStrengthEntry(exercise, zhenya) : '—'}</span>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
