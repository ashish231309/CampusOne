export const TIMETABLE_DAYS = Object.freeze([
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
]);

export const DAY_ORDER = Object.freeze(
  Object.fromEntries(TIMETABLE_DAYS.map((day, index) => [day, index])),
);

export const TIME_24H_REGEX = /^([01]\d|2[0-3]):([0-5]\d)$/;

/** Converts a valid `HH:MM` string into minutes since midnight. */
export const timeToMinutes = (time) => {
  const match = String(time ?? '').match(TIME_24H_REGEX);
  if (!match) return null;
  return Number(match[1]) * 60 + Number(match[2]);
};

/**
 * Half-open interval overlap check: `[startA, endA)` overlaps `[startB, endB)`
 * iff `startA < endB && endA > startB`.
 * Adjacent slots (e.g., 09:00-10:00 and 10:00-11:00) do not overlap.
 */
export const doTimeRangesOverlap = (startA, endA, startB, endB) => {
  const a1 = timeToMinutes(startA);
  const a2 = timeToMinutes(endA);
  const b1 = timeToMinutes(startB);
  const b2 = timeToMinutes(endB);

  if (a1 === null || a2 === null || b1 === null || b2 === null) return false;
  return a1 < b2 && a2 > b1;
};

export const normaliseRoom = (room) => String(room ?? '').trim().toLowerCase();
