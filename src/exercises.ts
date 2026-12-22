export interface Exercise {
  id: string;
  name: string;
  multiplier: number;
  bodyweight?: 'only' | 'plus';
  timed?: boolean;
}

export interface ExerciseCategory {
  id: string;
  title: string;
  exercises: Exercise[];
}

export const EXERCISE_CATEGORIES: ExerciseCategory[] = [
  {
    id: 'base',
    title: 'База',
    exercises: [
      { id: 'squat', name: 'Присед', multiplier: 1 },
      { id: 'bench-press', name: 'Жим штанги', multiplier: 1 },
      { id: 'deadlift', name: 'Становая тяга', multiplier: 1 },
    ],
  },
  {
    id: 'arms',
    title: 'Руки',
    exercises: [
      { id: 'bicep-ez-bar', name: 'Подъем на бицепс Z гриф', multiplier: 1 },
      { id: 'bicep-scott-ez', name: 'Подъем на бицепс Z гриф на скамье Скота', multiplier: 1 },
      { id: 'hammer-curl', name: 'Молотки с гантелями', multiplier: 1 },
      { id: 'overhead-db-triceps', name: 'Жим гантели из-за головы на трицепс', multiplier: 1 },
      { id: 'french-press-ez', name: 'Французкий жим Z грифа', multiplier: 1 },
      { id: 'bicep-cable-rope', name: 'Подъем на бицепс каната в кроссовере', multiplier: 1 },
      { id: 'triceps-cable-rope', name: 'Жим на трицепс каната в кроссовере', multiplier: 1 },
    ],
  },
  {
    id: 'shoulders',
    title: 'Плечи',
    exercises: [
      { id: 'lateral-raises', name: 'Махи в стороны', multiplier: 1 },
      { id: 'upright-row', name: 'Тяга штанги, гири к подбородку', multiplier: 1 },
    ],
  },
  {
    id: 'kettlebells',
    title: 'Гири',
    exercises: [
      { id: 'kettlebell-jerk', name: 'Толчок гири', multiplier: 1 },
      { id: 'kettlebell-clean', name: 'Подъем гири на попа', multiplier: 1 },
    ],
  },
  {
    id: 'pulls',
    title: 'Тяги',
    exercises: [
      { id: 'barbell-row', name: 'Тяга штанги к поясу в наклоне', multiplier: 1 },
      { id: 'hammer-horizontal-row', name: 'Горизонтальная тяга хаммера сидя', multiplier: 1 },
      { id: 'vertical-pull', name: 'Вертикальная тяга', multiplier: 1 },
      { id: 't-bar-row', name: 'Тяга Т штанги', multiplier: 1 },
    ],
  },
  {
    id: 'presses',
    title: 'Жимы',
    exercises: [
      { id: 'db-bench-incline', name: 'Жим гантелей на скамье 45°', multiplier: 1 },
      { id: 'bb-bench-incline', name: 'Жим штанги на скамье 45°', multiplier: 1 },
      { id: 'military-press', name: 'Армейский жим стоя', multiplier: 1 },
      { id: 'military-press-db', name: 'Армейский жим гантелей сидя', multiplier: 1 },
      { id: 'pec-deck', name: 'Бабочка', multiplier: 1 },
    ],
  },
  {
    id: 'calisthenics',
    title: 'Калистеника',
    exercises: [
      { id: 'pullups', name: 'Подтягивания', multiplier: 1, bodyweight: 'only' },
      { id: 'dips', name: 'Брусья', multiplier: 1, bodyweight: 'only' },
      { id: 'pushups', name: 'Отжимания', multiplier: 1, bodyweight: 'only' },
      { id: 'hanging-leg-raises', name: 'Поднос ног к перекладине', multiplier: 1, bodyweight: 'only' },
      { id: 'plank', name: 'Планка', multiplier: 1, timed: true },
      { id: 'chair', name: 'Стульчик', multiplier: 1, timed: true },
    ],
  },
  {
    id: 'calisthenics-weighted',
    title: 'Калистеника с доп. весом',
    exercises: [
      { id: 'pullups-weighted', name: 'Подтягивания', multiplier: 1, bodyweight: 'plus' },
      { id: 'dips-weighted', name: 'Брусья', multiplier: 1, bodyweight: 'plus' },
    ],
  },
  {
    id: 'legs',
    title: 'Ноги',
    exercises: [
      { id: 'leg-press', name: 'Жим платформы 45°', multiplier: 1 },
      { id: 'lunges', name: 'Выпады', multiplier: 1 },
      { id: 'calves-smith', name: 'Икры в смите', multiplier: 1 },
    ],
  },
];

export function getExerciseById(id: string): Exercise | null {
  for (const category of EXERCISE_CATEGORIES) {
    const found = category.exercises.find(exercise => exercise.id === id);
    if (found) return found;
  }
  return null;
}

export function parseNumber(value: string): number | null {
  const match = (value || '').replace(',', '.').match(/-?\d+(?:\.\d+)?/);
  if (!match) return null;
  const num = Number(match[0]);
  return Number.isFinite(num) ? num : null;
}

export function parseTimeToSeconds(value: string): number | null {
  const trimmed = (value || '').trim();
  if (!trimmed) return null;

  if (trimmed.includes(':')) {
    const parts = trimmed.split(':');
    if (parts.length !== 2) return null;
    const [mStr, sStr] = parts;
    if (!/^\d+$/.test(mStr) || !/^\d{1,2}$/.test(sStr)) return null;
    const minutes = Number(mStr);
    const seconds = Number(sStr);
    if (seconds >= 60) return null;
    return minutes * 60 + seconds;
  }

  if (!/^\d+$/.test(trimmed)) return null;
  return Number(trimmed);
}

export function isValidTime(value: string): boolean {
  const seconds = parseTimeToSeconds(value);
  return seconds !== null && seconds > 0;
}

export function formatTime(value: string): string {
  const seconds = parseTimeToSeconds(value);
  if (seconds === null) return `${value} сек`;
  if (seconds >= 60 || (value || '').includes(':')) {
    const minutes = Math.floor(seconds / 60);
    const rest = seconds % 60;
    return `${minutes}:${String(rest).padStart(2, '0')}`;
  }
  return `${seconds} сек`;
}

export function calcE1RM(
  exercise: Exercise,
  entry: { weight: string; reps: string; time?: string },
  bodyweight?: number | null,
): number | null {
  if (exercise.timed) {
    const time = parseTimeToSeconds(entry.time || '');
    return time !== null && time > 0 ? time : null;
  }

  const reps = parseNumber(entry.reps);
  if (reps === null || reps < 1) return null;

  let effective: number | null = null;

  if (exercise.bodyweight === 'only') {
    if (bodyweight === undefined || bodyweight === null) return null;
    effective = bodyweight;
  } else if (exercise.bodyweight === 'plus') {
    if (bodyweight === undefined || bodyweight === null) return null;
    const added = parseNumber(entry.weight) ?? 0;
    effective = bodyweight + added;
  } else {
    const weight = parseNumber(entry.weight);
    if (weight === null) return null;
    effective = weight * exercise.multiplier;
  }

  return reps <= 1 ? effective : effective * (1 + reps / 30);
}

export function isValidWeight(value: string): boolean {
  return /^\d+([.,]\d+)?$/.test((value || '').trim());
}

export function isValidCount(value: string): boolean {
  return /^\d+$/.test((value || '').trim());
}

export function formatStrengthEntry(
  exercise: Exercise,
  entry: { weight: string; sets: string; reps: string; time?: string },
): string {
  if (exercise.timed) return formatTime(entry.time || '');
  const setsReps = `${entry.sets}×${entry.reps}`;
  if (exercise.bodyweight === 'only') return setsReps;
  if (exercise.bodyweight === 'plus') return `+${entry.weight || '0'} кг · ${setsReps}`;
  return `${entry.weight} кг · ${setsReps}`;
}
