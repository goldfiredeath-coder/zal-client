import { useEffect, useState } from 'react';
import { EXERCISE_CATEGORIES, getExerciseById, calcE1RM, isValidWeight, isValidCount, isValidTime, formatTime } from './exercises';
import { getStrengthData, saveStrengthEntry, deleteStrengthEntry, getBodyWeightForDate } from './yjs';

const MONTHS_RU_GEN = [
  'января', 'февраля', 'марта', 'апреля', 'мая', 'июня',
  'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря',
];

function formatDateShort(dateStr: string): string {
  const [, m, d] = dateStr.split('-').map(Number);
  if (!m || !d) return dateStr;
  return `${d} ${MONTHS_RU_GEN[m - 1]}`;
}

export default function StrengthEditor({ date, onClose }: { date: string; onClose: () => void }) {
  const [person, setPerson] = useState<'roma' | 'zhenya'>('roma');
  const [categoryId, setCategoryId] = useState(EXERCISE_CATEGORIES[0].id);
  const [exerciseId, setExerciseId] = useState(EXERCISE_CATEGORIES[0].exercises[0].id);
  const [weight, setWeight] = useState('');
  const [sets, setSets] = useState('');
  const [reps, setReps] = useState('');
  const [duration, setDuration] = useState('');
  const [status, setStatus] = useState('');

  const category = EXERCISE_CATEGORIES.find(cat => cat.id === categoryId) || EXERCISE_CATEGORIES[0];
  const exercise = getExerciseById(exerciseId) || category.exercises[0];
  const dayData = getStrengthData(date);
  const personData = dayData[person];
  const existing = personData[exercise.id];

  useEffect(() => {
    const entry = getStrengthData(date)[person][exerciseId];
    setWeight(entry ? entry.weight : '');
    setSets(entry ? entry.sets : '');
    setReps(entry ? entry.reps : '');
    setDuration(entry ? entry.time || '' : '');
    setStatus('');
  }, [date, person, exerciseId]);

  const selectCategory = (id: string) => {
    setCategoryId(id);
    const found = EXERCISE_CATEGORIES.find(cat => cat.id === id);
    if (found) setExerciseId(found.exercises[0].id);
  };

  const valid = exercise.timed
    ? isValidTime(duration)
    : (exercise.bodyweight === 'only' || isValidWeight(weight)) && isValidCount(sets) && isValidCount(reps);
  const bodyweight = exercise.bodyweight ? getBodyWeightForDate(date, person) : null;
  const preview = calcE1RM(exercise, { weight, reps, time: duration }, bodyweight);

  const save = () => {
    if (!valid) return;
    saveStrengthEntry(date, person, exercise.id, {
      weight: exercise.timed ? '' : weight.trim(),
      sets: exercise.timed ? '' : sets.trim(),
      reps: exercise.timed ? '' : reps.trim(),
      time: exercise.timed ? duration.trim() : '',
    });
    setStatus('Сохранено');
  };

  const remove = () => {
    deleteStrengthEntry(date, person, exercise.id);
    setWeight('');
    setSets('');
    setReps('');
    setDuration('');
    setStatus('Удалено');
  };

  return (
    <div className="modal-overlay strength-overlay" onClick={onClose}>
      <div className="modal strength-modal" onClick={e => e.stopPropagation()}>
        <div className="modal-header">
          <h3>🏋️ Силовые · {formatDateShort(date)}</h3>
          <button className="modal-close" onClick={onClose}>✕</button>
        </div>

        <div className="strength-modal-body">
          <div className="radio-group strength-person">
            <button
              className={`radio-btn${person === 'roma' ? ' active' : ''}`}
              onClick={() => setPerson('roma')}
            >
              Рома
            </button>
            <button
              className={`radio-btn${person === 'zhenya' ? ' active' : ''}`}
              onClick={() => setPerson('zhenya')}
            >
              Женя
            </button>
          </div>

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
                className={`quick-btn${ex.id === exercise.id ? ' active' : ''}${personData[ex.id] ? ' done' : ''}`}
                onClick={() => setExerciseId(ex.id)}
              >
                {ex.name}{personData[ex.id] ? ' ✓' : ''}
              </button>
            ))}
          </div>

          {exercise.timed ? (
            <div className="strength-fields">
              <div className="strength-field">
                <label className="modal-label">Время, сек</label>
                <input
                  type="text"
                  inputMode="numeric"
                  value={duration}
                  onChange={e => setDuration(e.target.value)}
                  placeholder="1:30 или 60"
                  className="modal-input"
                />
              </div>
            </div>
          ) : (
            <div className="strength-fields">
              {exercise.bodyweight !== 'only' && (
                <div className="strength-field">
                  <label className="modal-label">
                    {exercise.bodyweight === 'plus' ? 'Доп. вес, кг' : 'Вес, кг'}
                  </label>
                  <input
                    type="text"
                    inputMode="decimal"
                    value={weight}
                    onChange={e => setWeight(e.target.value)}
                    placeholder="140"
                    className="modal-input"
                  />
                </div>
              )}
              <div className="strength-field">
                <label className="modal-label">Подходы</label>
                <input
                  type="text"
                  inputMode="numeric"
                  value={sets}
                  onChange={e => setSets(e.target.value)}
                  placeholder="3"
                  className="modal-input"
                />
              </div>
              <div className="strength-field">
                <label className="modal-label">Повторы</label>
                <input
                  type="text"
                  inputMode="numeric"
                  value={reps}
                  onChange={e => setReps(e.target.value)}
                  placeholder="3"
                  className="modal-input"
                />
              </div>
            </div>
          )}

          {exercise.bodyweight === 'only' && (
            <p className="strength-e1rm">
              Вес тела: {bodyweight !== null ? `${bodyweight} кг (из истории)` : 'не указан в истории за этот день'}
            </p>
          )}

          {preview !== null && (
            <p className="strength-e1rm">
              {exercise.timed ? formatTime(duration) : `≈ ${preview.toFixed(1)} кг 1ПМ`}
            </p>
          )}
          {status && <p className="strength-status">{status}</p>}
        </div>

        <div className="modal-actions strength-modal-footer">
          {existing && (
            <button className="btn-cancel" onClick={remove}>Удалить</button>
          )}
          <button className="btn-save" onClick={save} disabled={!valid}>Сохранить</button>
        </div>
      </div>
    </div>
  );
}
