export const ROLES = Object.freeze({
  STUDENT: 'student',
  FACULTY: 'faculty',
  AUTHORITY: 'authority',
  ADMIN: 'admin',
});

export const ROLE_LABELS = Object.freeze({
  [ROLES.STUDENT]: 'Student',
  [ROLES.FACULTY]: 'Faculty',
  [ROLES.AUTHORITY]: 'Higher Authority',
  [ROLES.ADMIN]: 'Administrator',
});

export const ROLE_DESCRIPTIONS = Object.freeze({
  [ROLES.STUDENT]: 'View your personal weekly timetable and academic records.',
  [ROLES.FACULTY]: 'Review your teaching schedule and assigned lecture rooms.',
  [ROLES.AUTHORITY]: 'Coordinate schedules and department academics within your assigned scope.',
  [ROLES.ADMIN]: 'Configure campus-wide schedules, departments, courses, and user accounts.',
});
