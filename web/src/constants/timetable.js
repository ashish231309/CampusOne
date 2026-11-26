export const TIMETABLE_DAYS = Object.freeze([
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
]);

export const DAY_SHORT_LABELS = Object.freeze({
  Monday: 'Mon',
  Tuesday: 'Tue',
  Wednesday: 'Wed',
  Thursday: 'Thu',
  Friday: 'Fri',
  Saturday: 'Sat',
});

export const TIME_24H_REGEX = /^([01]\d|2[0-3]):([0-5]\d)$/;

export const timeToMinutes = (time) => {
  const match = String(time ?? '').match(TIME_24H_REGEX);
  if (!match) return null;
  return Number(match[1]) * 60 + Number(match[2]);
};

export const formatTimeRange = (start, end) => `${start} – ${end}`;
