import { useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import gsap from 'gsap';
import { motion, useReducedMotion } from 'motion/react';
import {
  ArrowRight,
  Building2,
  CalendarClock,
  ClipboardCheck,
  Fingerprint,
  QrCode,
  ShieldCheck,
} from 'lucide-react';

import { Logo } from '../components/branding/Logo.jsx';
import { Avatar } from '../components/ui/Avatar.jsx';
import { Badge } from '../components/ui/Badge.jsx';
import { Button } from '../components/ui/Button.jsx';
import { buttonClasses } from '../components/ui/buttonStyles.js';
import { appConfig } from '../config/app.js';
import { useAuth } from '../context/authContext.js';
import { useDocumentTitle } from '../hooks/useDocumentTitle.js';
import { paths } from '../routes/paths.js';

const CAPABILITIES = [
  {
    icon: ShieldCheck,
    title: 'Four-role RBAC & scoping',
    copy: 'Students, Faculty, Higher Authority (department or ALL scope) and Admins operate inside clearly separated boundaries.',
  },
  {
    icon: Fingerprint,
    title: 'Biometric classroom attendance',
    copy: 'Real scanner match events map directly to live classroom lectures, labs and library logs with instant roster updates.',
  },
  {
    icon: QrCode,
    title: 'Rotating QR + geofenced events',
    copy: '45-second signed QR tokens paired with server-side haversine venue verification stop remote check-ins.',
  },
  {
    icon: ClipboardCheck,
    title: 'Proctored online assessments',
    copy: 'Randomized questions, server-enforced timers, tab-switch and fullscreen monitoring with transparent proctoring logs.',
  },
  {
    icon: CalendarClock,
    title: 'Timetables, fees & notices',
    copy: 'Conflict-checked weekly grids, fee and fine ledgers, exam results and live alerts unified across web and Android.',
  },
  {
    icon: Building2,
    title: 'Immutable audit trail',
    copy: 'Every disciplinary block, fine, override and admin edit writes a traceable audit record in PostgreSQL.',
  },
];

const STEPS = [
  {
    step: '01',
    title: 'Authenticated by role',
    copy: 'Short-lived access tokens and rotating httpOnly or secure-store refresh sessions verify every request against live account status.',
  },
  {
    step: '02',
    title: 'Scoped to your campus',
    copy: 'Students see their own records, faculty manage assigned classes, and HODs or registrars view their assigned departments.',
  },
  {
    step: '03',
    title: 'Tracked & auditable',
    copy: 'Attendance, assessments, fee ledgers and disciplinary actions stay consistent across PostgreSQL, web and mobile.',
  },
];

const CAMPUS_ROLES_PREVIEW = [
  {
    id: 'role-student',
    name: 'Student Portal',
    scope: 'Own records only',
    detail: 'Attendance, timetable, fees, fines, alerts & assessments',
    badge: 'Student',
  },
  {
    id: 'role-faculty',
    name: 'Faculty Desk',
    scope: 'Assigned classes',
    detail: 'Lecture attendance, marks upload, question bank & notices',
    badge: 'Faculty',
  },
  {
    id: 'role-authority',
    name: 'Higher Authority',
    scope: 'Department / ALL',
    detail: 'Directory, fee & exam tracking, fines, blocks & analytics',
    badge: 'HOD / Dean',
  },
  {
    id: 'role-admin',
    name: 'System Admin',
    scope: 'Campus config',
    detail: 'Users, courses, rooms, devices, overrides & audit logs',
    badge: 'Admin',
  },
];

export default function LandingPage() {
  useDocumentTitle();
  const { isAuthenticated, dashboardPath } = useAuth();
  const scopeRef = useRef(null);
  const prefersReducedMotion = useReducedMotion();

  useEffect(() => {
    if (prefersReducedMotion) return undefined;

    const context = gsap.context(() => {
      const timeline = gsap.timeline({ defaults: { ease: 'power3.out', duration: 0.75 } });

      timeline
        .from('[data-hero="mark"]', { y: 18, opacity: 0 })
        .from('[data-hero="title"] span', { y: 34, opacity: 0, stagger: 0.09 }, '-=0.45')
        .from('[data-hero="copy"]', { y: 16, opacity: 0 }, '-=0.5')
        .from('[data-hero="actions"] > *', { y: 14, opacity: 0, stagger: 0.08 }, '-=0.5')
        .from('[data-hero="panel"]', { y: 26, opacity: 0, duration: 0.9 }, '-=0.7')
        .from('[data-hero="panel-row"]', { x: 18, opacity: 0, stagger: 0.07 }, '-=0.6');
    }, scopeRef);

    return () => context.revert();
  }, [prefersReducedMotion]);

  return (
    <div ref={scopeRef} className="min-h-dvh bg-canvas">
      <header className="mx-auto flex w-full max-w-[1180px] items-center justify-between gap-3 px-gutter py-5 sm:px-6 lg:px-gutter-lg">
        <Logo tagline />

        <nav className="flex items-center gap-2">
          <Link to={paths.login} className={buttonClasses({ variant: 'ghost', size: 'sm' })}>
            Sign in
          </Link>
          <Link
            to={isAuthenticated ? dashboardPath : paths.login}
            className={buttonClasses({
              variant: 'primary',
              size: 'sm',
              className: 'hidden sm:inline-flex',
            })}
          >
            {isAuthenticated ? 'Open dashboard' : 'Open portal'}
          </Link>
        </nav>
      </header>

      <main className="mx-auto w-full max-w-[1180px] px-gutter pb-20 sm:px-6 lg:px-gutter-lg">
        <section className="grid items-center gap-12 pt-10 pb-16 lg:grid-cols-[1.05fr_0.95fr] lg:pt-16">
          <div>
            <span
              data-hero="mark"
              className="inline-flex items-center gap-2 rounded-full border border-line bg-surface px-3 py-1.5 text-meta font-semibold text-charcoal shadow-card"
            >
              <span className="size-2 rounded-full bg-success" aria-hidden="true" />
              {appConfig.name} · {appConfig.tagline}
            </span>

            <h1 data-hero="title" className="mt-5 text-display font-extrabold text-ink">
              <span className="block">Every campus workflow,</span>
              <span className="block">on one calm platform.</span>
            </h1>

            <p data-hero="copy" className="mt-5 max-w-xl text-subheading leading-relaxed text-muted">
              CampusOne unifies student records, smart attendance, online assessments, fee ledgers
              and department administration across web and Android — on one calm, organised
              workspace.
            </p>

            <div data-hero="actions" className="mt-8 flex flex-wrap items-center gap-3">
              <Link
                to={isAuthenticated ? dashboardPath : paths.login}
                className={buttonClasses({ size: 'lg' })}
              >
                {isAuthenticated ? 'Open your dashboard' : 'Sign in to CampusOne'}
                <ArrowRight className="size-4" aria-hidden="true" />
              </Link>
              <a
                href="#capabilities-title"
                className={buttonClasses({ variant: 'secondary', size: 'lg' })}
              >
                Explore modules
              </a>
            </div>

            <dl className="mt-10 grid max-w-lg grid-cols-3 gap-4 border-t border-line/70 pt-6">
              {[
                { label: 'Access roles', value: '4' },
                { label: 'Core tables', value: '18' },
                { label: 'Platforms', value: 'Web + App' },
              ].map(({ label, value }) => (
                <div key={label}>
                  <dt className="eyebrow">{label}</dt>
                  <dd className="mt-1.5 text-xl font-semibold text-ink">{value}</dd>
                </div>
              ))}
            </dl>
          </div>

          <div data-hero="panel" className="relative">
            <div
              className="absolute -inset-4 -z-10 rounded-[32px] bg-beige/40"
              aria-hidden="true"
            />

            <div className="rounded-panel border border-line/70 bg-surface p-4 shadow-raised sm:p-5">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <p className="text-body font-semibold text-ink">Role architecture</p>
                  <p className="text-meta text-muted">Server-enforced RBAC & department scopes</p>
                </div>
                <Badge tone="beige">4 Roles</Badge>
              </div>

              <ul className="mt-4 space-y-2.5">
                {CAMPUS_ROLES_PREVIEW.map((item) => (
                  <li
                    key={item.id}
                    data-hero="panel-row"
                    className="flex items-center gap-3 rounded-card border border-line/60 bg-canvas/50 px-3 py-2.5"
                  >
                    <Avatar name={item.name} size="sm" />

                    <div className="min-w-0 flex-1">
                      <p className="truncate text-label font-semibold text-ink">{item.name}</p>
                      <p className="truncate text-meta text-muted">{item.detail}</p>
                    </div>

                    <span className="hidden text-meta font-medium text-muted sm:block">
                      {item.scope}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </section>

        <section aria-labelledby="capabilities-title" className="pt-6">
          <p className="eyebrow">What CampusOne covers</p>
          <h2
            id="capabilities-title"
            className="mt-2 max-w-2xl text-title font-semibold text-ink"
          >
            Built around real college operations, not a generic template
          </h2>

          <motion.ul
            initial="hidden"
            whileInView="show"
            viewport={{ once: true, amount: 0.15 }}
            variants={{ hidden: {}, show: { transition: { staggerChildren: 0.06 } } }}
            className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3"
          >
            {CAPABILITIES.map(({ icon: Icon, title, copy }) => (
              <motion.li
                key={title}
                variants={{
                  hidden: { opacity: 0, y: 16 },
                  show: {
                    opacity: 1,
                    y: 0,
                    transition: { duration: 0.45, ease: [0.22, 1, 0.36, 1] },
                  },
                }}
                whileHover={{ y: -3 }}
                className="rounded-panel border border-line/70 bg-surface p-5 shadow-card transition-shadow duration-200 hover:shadow-raised"
              >
                <span className="grid size-10 place-items-center rounded-chip bg-beige/60 text-charcoal">
                  <Icon className="size-[18px]" aria-hidden="true" />
                </span>
                <h3 className="mt-4 text-heading font-semibold text-ink">{title}</h3>
                <p className="mt-1.5 text-label leading-relaxed text-muted">{copy}</p>
              </motion.li>
            ))}
          </motion.ul>
        </section>

        <section aria-labelledby="workflow-title" className="pt-16">
          <p className="eyebrow">Security from day one</p>
          <h2 id="workflow-title" className="mt-2 max-w-2xl text-title font-semibold text-ink">
            Every request validated, scoped and accounted for
          </h2>

          <ol className="mt-5 grid gap-4 md:grid-cols-3">
            {STEPS.map(({ step, title, copy }) => (
              <li
                key={step}
                className="rounded-panel border border-line/70 bg-surface p-5 shadow-card"
              >
                <span className="text-micro font-bold tracking-[0.16em] text-muted">{step}</span>
                <h3 className="mt-3 text-heading font-semibold text-ink">{title}</h3>
                <p className="mt-1.5 text-label leading-relaxed text-muted">{copy}</p>
              </li>
            ))}
          </ol>
        </section>

        <section className="mt-16 overflow-hidden rounded-panel border border-charcoal bg-charcoal px-6 py-10 sm:px-10">
          <div className="flex flex-col items-start justify-between gap-6 lg:flex-row lg:items-center">
            <div className="max-w-xl">
              <h2 className="text-title font-semibold text-canvas">
                Ready to verify your CampusOne account?
              </h2>
              <p className="mt-2 text-body leading-relaxed text-canvas/75">
                Sign in with your institutional account to test JWT access tokens, rotating
                httpOnly refresh sessions and role-based identity verification.
              </p>
            </div>

            <div className="flex flex-wrap gap-3">
              <Link to={paths.login} className={buttonClasses({ variant: 'soft', size: 'lg' })}>
                Sign in
                <ArrowRight className="size-4" aria-hidden="true" />
              </Link>
              <Button
                variant="ghost"
                size="lg"
                className="text-canvas hover:bg-canvas/10"
                onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
              >
                Back to top
              </Button>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-line/70 bg-surface">
        <div className="mx-auto flex w-full max-w-[1180px] flex-col gap-3 px-gutter py-6 text-meta text-muted sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-gutter-lg">
          <Logo size="sm" />
          <p>© {appConfig.year} Ashish Kumar · MIT licensed</p>
        </div>
      </footer>
    </div>
  );
}
