export interface Exercise {
  id: string;
  name: string;
  multiplier: number;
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
      { id: 'hammer-curl', name: 'Молотки с гантелями', multiplier: 2 },
      { id: 'overhead-db-triceps', name: 'Жим гантели из-за головы на трицепс', multiplier: 2 },
      { id: 'french-press-ez', name: 'Французкий жим Z грифа', multiplier: 1 },
      { id: 'bicep-cable-rope', name: 'Подъем на бицепс каната в кроссовере', multiplier: 1 },
      { id: 'triceps-cable-rope', name: 'Жим на трицепс каната в кроссовере', multiplier: 1 },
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

export function calcE1RM(exercise: Exercise, entry: { weight: string; reps: string }): number | null {
  const weight = parseNumber(entry.weight);
  const reps = parseNumber(entry.reps);
  if (weight === null || reps === null || reps < 1) return null;

  const effective = weight * exercise.multiplier;
  return reps <= 1 ? effective : effective * (1 + reps / 30);
}

export function isValidWeight(value: string): boolean {
  return /^\d+([.,]\d+)?$/.test((value || '').trim());
}

export function isValidCount(value: string): boolean {
  return /^\d+$/.test((value || '').trim());
}
