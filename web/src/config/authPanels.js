import { paths } from '../routes/paths.js';

export const authPanels = {
  [paths.login]: {
    eyebrow: 'Campus sign in',
    heading: 'One calm workspace across every campus role.',
    intro:
      'Sign in with your institutional CampusOne credentials. Access, department visibility and actions are enforced server-side for your role.',
    highlights: [
      'Role-separated workspaces for Students, Faculty, Higher Authority and Admins.',
      'Short-lived access tokens paired with rotating httpOnly refresh sessions.',
      'Department-scoped administration with immutable audit logging.',
    ],
    back: { to: paths.home, label: 'Back to home', short: 'Home' },
  },
};
