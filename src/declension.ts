const PREPOSITIONS = new Set([
  'в', 'во', 'на', 'с', 'со', 'без', 'до', 'для', 'за', 'из', 'к', 'ко',
  'над', 'о', 'об', 'обо', 'от', 'по', 'под', 'при', 'про', 'у', 'через',
  'между', 'перед', 'около', 'после', 'вместо', 'кроме', 'ради',
]);

const SKIP_AFTER = new Set([
  'два', 'две', 'три', 'четыре', 'пять', 'шесть', 'семь', 'восемь', 'девять', 'десять',
  'одиннадцать', 'двенадцать', 'тринадцать', 'четырнадцать', 'пятнадцать', 'шестнадцать',
  'семнадцать', 'восемнадцать', 'девятнадцать', 'двадцать', 'тридцать', 'сорок',
  'пятьдесят', 'шестьдесят', 'семьдесят', 'восемьдесят', 'девяносто', 'сто',
  'двести', 'триста', 'четыреста', 'пятьсот', 'шестьсот', 'семьсот', 'восемьсот',
  'девятьсот', 'полтора', 'полторы', 'оба', 'обе',
]);

const NO_DECLINE = new Set([
  'время', 'имя', 'племя', 'семя', 'знамя', 'пламя', 'стремя', 'темя', 'бремя', 'вымя',
  'кофе', 'какао', 'метро', 'пальто', 'кино', 'такси', 'радио', 'пианино', 'домино',
  'меню', 'жюри', 'интервью', 'алоэ', 'боа', 'бра', 'маэстро', 'кенгуру', 'пони', 'какаду',
]);

const SPECIAL: Record<string, string> = {
  стая: 'стаю',
};

function preserveCase(original: string, replacement: string): string {
  if (original === original.toUpperCase()) return replacement.toUpperCase();
  return replacement;
}

function declinePlain(word: string): string {
  const lower = word.toLowerCase();
  if (!/[а-яё]$/.test(lower)) return word;
  if (NO_DECLINE.has(lower)) return word;

  const special = SPECIAL[lower];
  if (special) return preserveCase(word, special);

  let result: string | null = null;
  if (lower.endsWith('ия')) {
    result = word.slice(0, -2) + 'ию';
  } else if (lower.endsWith('ья')) {
    result = word.slice(0, -2) + 'ью';
  } else if (lower.endsWith('яя')) {
    result = word.slice(0, -2) + 'юю';
  } else if (lower.endsWith('ая')) {
    result = word.slice(0, -2) + 'ую';
  } else if (lower.endsWith('я')) {
    result = word.slice(0, -1) + 'ю';
  } else if (lower.endsWith('а')) {
    result = word.slice(0, -1) + 'у';
  }

  if (!result) return word;
  return preserveCase(word, result);
}

export function declineAccusativeWord(word: string): string {
  if (!word.includes('-')) return declinePlain(word);
  const parts = word.split('-');
  const last = parts.pop();
  if (!last) return word;
  parts.push(declinePlain(last));
  return parts.join('-');
}

export function declineAccusativeText(text: string): string {
  const tokens = text.split(/(\s+)/);
  let afterPreposition = false;

  return tokens
    .map(token => {
      if (/^\s+$/.test(token)) return token;

      const match = token.match(/^([^A-Za-zА-Яа-яЁё0-9-]*)([A-Za-zА-Яа-яЁё0-9-]+)([^A-Za-zА-Яа-яЁё0-9-]*)$/);
      if (!match) return token;

      const [, lead, core, trail] = match;
      const lower = core.toLowerCase();

      if (PREPOSITIONS.has(lower) || SKIP_AFTER.has(lower)) {
        afterPreposition = true;
        return token;
      }

      let result = token;
      if (!afterPreposition) {
        result = lead + declineAccusativeWord(core) + trail;
      }

      if (/[,;]/.test(trail)) afterPreposition = false;
      return result;
    })
    .join('');
}
