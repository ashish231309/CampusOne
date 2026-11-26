import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  BookOpen,
  CalendarClock,
  CalendarDays,
  MapPin,
  RefreshCw,
  ShieldCheck,
} from 'lucide-react';

import { PageHeader } from '../components/layout/PageHeader.jsx';
import { Badge, StatusPill } from '../components/ui/Badge.jsx';
import { Button } from '../components/ui/Button.jsx';
import { buttonClasses } from '../components/ui/buttonStyles.js';
import { Card, CardBody, CardFooter, CardHeader } from '../components/ui/Card.jsx';
import { Skeleton } from '../components/ui/Skeleton.jsx';
import { StatCard } from '../components/ui/StatCard.jsx';
import { ErrorState } from '../components/ui/States.jsx';
import { ROLE_DESCRIPTIONS, ROLE_LABELS, ROLES } from '../constants/roles.js';
import { formatTimeRange } from '../constants/timetable.js';
import { useAuth } from '../context/authContext.js';
import { useDocumentTitle } from '../hooks/useDocumentTitle.js';
import { timetableService } from '../services/timetableService.js';
import { describeLoadError } from '../utils/apiErrors.js';

export default function RoleDashboardPage() {
  useDocumentTitle();
  const { user, role, departmentScope, timetablePath } = useAuth();

  const [slots, setSlots] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [loadError, setLoadError] = useState(null);

  useEffect(() => {
    const controller = new AbortController();

    timetableService
      .list({}, { signal: controller.signal })
      .then((fetched) => {
        setSlots(fetched ?? []);
        setLoadError(null);
      })
      .catch((error) => {
        if (!error?.isCancelled && !controller.signal.aborted) {
          setLoadError(describeLoadError(error));
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setIsLoading(false);
        }
      });

    return () => controller.abort();
  }, []);

  const reloadSummary = useCallback(async ({ silent = false } = {}) => {
    if (silent) {
      setIsRefreshing(true);
    } else {
      setIsLoading(true);
    }
    setLoadError(null);

    try {
      const fetched = await timetableService.list();
      setSlots(fetched ?? []);
    } catch (error) {
      if (!error?.isCancelled) {
        setLoadError(describeLoadError(error));
      }
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  }, []);

  const metrics = useMemo(() => {
    const courses = new Set(slots.map((s) => s.course_id));
    const days = new Set(slots.map((s) => s.day));
    const rooms = new Set(slots.map((s) => s.room));
    return {
      totalSlots: slots.length,
      courseCount: courses.size,
      activeDays: days.size,
      roomCount: rooms.size,
    };
  }, [slots]);

  const upcomingSlots = useMemo(() => slots.slice(0, 5), [slots]);
  const roleLabel = ROLE_LABELS[role] ?? 'Workspace';
  const canManageTimetable = role === ROLES.AUTHORITY || role === ROLES.ADMIN;

  return (
    <div>
      <PageHeader
        title={`Welcome back, ${user?.name ?? 'User'}`}
        description={ROLE_DESCRIPTIONS[role] ?? 'CampusOne role-scoped workspace.'}
        aside={
          <div className="flex flex-wrap items-center gap-2">
            <Badge tone="beige">{roleLabel}</Badge>
            {departmentScope ? <Badge tone="info">Scope: {departmentScope}</Badge> : null}
            <StatusPill status={user?.status === 'active' ? 'active' : 'danger'} />
          </div>
        }
        actions={
          <>
            <Button
              variant="secondary"
              size="sm"
              icon={RefreshCw}
              isLoading={isRefreshing}
              onClick={() => reloadSummary({ silent: true })}
            >
              Refresh
            </Button>
            <Link to={timetablePath} className={buttonClasses({ size: 'sm' })}>
              {canManageTimetable ? 'Manage timetable' : 'Open weekly timetable'}
              <ArrowRight className="size-4" aria-hidden="true" />
            </Link>
          </>
        }
      />

      {isLoading ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[0, 1, 2, 3].map((idx) => (
            <Card key={idx} className="p-5 space-y-3">
              <Skeleton className="h-4 w-24" />
              <Skeleton className="h-9 w-16" />
              <Skeleton className="h-3.5 w-36" />
            </Card>
          ))}
        </div>
      ) : loadError ? (
        <ErrorState
          title="Could not load workspace summary"
          description={loadError.message}
          onRetry={() => reloadSummary()}
        />
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <StatCard
              label="Weekly slots"
              value={metrics.totalSlots}
              caption={canManageTimetable ? 'In your managed scope' : 'Scheduled this week'}
              icon={CalendarDays}
              to={timetablePath}
            />
            <StatCard
              label="Courses"
              value={metrics.courseCount}
              caption="Distinct subjects on schedule"
              icon={BookOpen}
              to={timetablePath}
            />
            <StatCard
              label="Active days"
              value={metrics.activeDays}
              caption="Days with classes (Mon–Sat)"
              icon={CalendarClock}
              to={timetablePath}
            />
            <StatCard
              label="Rooms assigned"
              value={metrics.roomCount}
              caption="Lecture halls and labs"
              icon={MapPin}
              to={timetablePath}
            />
          </div>

          <div className="mt-6 grid gap-6 lg:grid-cols-[1.45fr_1fr]">
            <Card>
              <CardHeader
                eyebrow="Schedule preview"
                title="Upcoming timetable entries"
                description={
                  canManageTimetable
                    ? 'A snapshot of active slots in your scope. Open the Timetable Manager to add or adjust slots.'
                    : 'Your scheduled weekly lectures loaded directly from the CampusOne API.'
                }
                icon={CalendarDays}
                action={
                  <Link
                    to={timetablePath}
                    className={buttonClasses({ variant: 'secondary', size: 'sm' })}
                  >
                    Full grid
                  </Link>
                }
              />

              <CardBody>
                {upcomingSlots.length === 0 ? (
                  <p className="py-6 text-center text-label text-muted">
                    No timetable entries are available in your scope yet.
                  </p>
                ) : (
                  <ul className="divide-y divide-line/60">
                    {upcomingSlots.map((slot) => (
                      <li
                        key={slot.id}
                        className="flex flex-wrap items-center justify-between gap-3 py-3 first:pt-0 last:pb-0"
                      >
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <Badge tone="beige">{slot.course?.code}</Badge>
                            <span className="truncate text-body font-semibold text-ink">
                              {slot.course?.name}
                            </span>
                          </div>
                          <p className="mt-1 text-meta text-muted">
                            {slot.faculty?.user?.name ?? 'Assigned faculty'} · Room {slot.room} ·
                            Section {slot.section}
                          </p>
                        </div>

                        <div className="text-right">
                          <p className="text-label font-semibold text-ink">{slot.day}</p>
                          <p className="text-meta text-muted tabular-nums">
                            {formatTimeRange(slot.start_time, slot.end_time)}
                          </p>
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </CardBody>

              <CardFooter className="justify-between">
                <span className="text-meta text-muted">
                  Showing {upcomingSlots.length} of {slots.length} weekly slots
                </span>
                <Link
                  to={timetablePath}
                  className="text-label font-semibold text-ink hover:underline hover:underline-offset-4"
                >
                  Open timetable →
                </Link>
              </CardFooter>
            </Card>

            <Card tone="surface">
              <CardHeader
                eyebrow="Access & scope"
                title="Role permissions"
                description="Verified from your signed JWT and live PostgreSQL account record."
                icon={ShieldCheck}
              />
              <CardBody className="space-y-3">
                <div className="rounded-card border border-line/60 bg-surface-muted p-3.5">
                  <p className="eyebrow">Signed in as</p>
                  <p className="mt-1 text-body font-semibold text-ink">{user?.name}</p>
                  <p className="text-meta text-muted">{user?.email}</p>
                </div>

                <div className="rounded-card border border-line/60 bg-surface-muted p-3.5">
                  <p className="eyebrow">Timetable access</p>
                  <p className="mt-1 text-label text-ink">
                    {canManageTimetable
                      ? 'Create, edit and delete timetable slots with live faculty and room conflict validation.'
                      : 'Read-only access to your assigned weekly timetable grid.'}
                  </p>
                </div>

                {user?.student_profile ? (
                  <div className="rounded-card border border-line/60 bg-surface-muted p-3.5">
                    <p className="eyebrow">Student enrolment</p>
                    <p className="mt-1 text-label font-semibold text-ink">
                      {user.student_profile.roll_no} · {user.student_profile.course}
                    </p>
                    <p className="text-meta text-muted">
                      {user.student_profile.department} · Year {user.student_profile.year} · Section{' '}
                      {user.student_profile.section}
                    </p>
                  </div>
                ) : null}

                {user?.faculty_profile ? (
                  <div className="rounded-card border border-line/60 bg-surface-muted p-3.5">
                    <p className="eyebrow">Faculty assignment</p>
                    <p className="mt-1 text-label font-semibold text-ink">
                      {user.faculty_profile.designation}
                    </p>
                    <p className="text-meta text-muted">
                      Department of {user.faculty_profile.department}
                    </p>
                  </div>
                ) : null}
              </CardBody>
            </Card>
          </div>
        </>
      )}
    </div>
  );
}
