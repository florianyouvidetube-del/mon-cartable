const DAYS_SHORT = ['Dim', 'Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam'];
const DAYS_LONG = ['Dimanche', 'Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi'];
const MONTHS = [
  'janvier', 'février', 'mars', 'avril', 'mai', 'juin',
  'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre',
];

export function toYMD(date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function parseYMD(ymd) {
  const [y, m, d] = ymd.split('-').map(Number);
  return new Date(y, m - 1, d);
}

/**
 * After 16h, students usually pack their bag for tomorrow.
 * If tomorrow is Saturday/Sunday, jump to Monday automatically.
 */
export function getDefaultBagDateYMD() {
  const now = new Date();
  const target = new Date(now);
  if (now.getHours() >= 16) {
    target.setDate(target.getDate() + 1);
  }
  // If Saturday (6) or Sunday (0), advance to Monday
  if (target.getDay() === 6) target.setDate(target.getDate() + 2);
  else if (target.getDay() === 0) target.setDate(target.getDate() + 1);
  return toYMD(target);
}

export function formatFrenchDate(ymd) {
  const d = parseYMD(ymd);
  const today = toYMD(new Date());
  const tomorrowDate = new Date();
  tomorrowDate.setDate(tomorrowDate.getDate() + 1);
  const tomorrow = toYMD(tomorrowDate);

  const label = `${DAYS_LONG[d.getDay()]} ${d.getDate()} ${MONTHS[d.getMonth()]}`;
  if (ymd === today) return `Aujourd’hui · ${label}`;
  if (ymd === tomorrow) return `Demain · ${label}`;
  return label;
}

export function getUpcomingDays(count = 7) {
  const days = [];
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  for (let i = 0; i < count; i++) {
    const d = new Date(today.getTime() + i * 86400000);
    days.push({
      ymd: toYMD(d),
      shortDay: DAYS_SHORT[d.getDay()],
      dayNum: d.getDate(),
      isWeekend: d.getDay() === 0 || d.getDay() === 6,
      isToday: i === 0,
      isTomorrow: i === 1,
    });
  }
  return days;
}

export const WEEKDAY_NAMES = [
  { id: 1, label: 'Lundi' },
  { id: 2, label: 'Mardi' },
  { id: 3, label: 'Mercredi' },
  { id: 4, label: 'Jeudi' },
  { id: 5, label: 'Vendredi' },
  { id: 6, label: 'Samedi' },
];
