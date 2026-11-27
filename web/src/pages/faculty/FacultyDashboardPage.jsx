import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Bell,
  CalendarDays,
  ClipboardCheck,
  FileSpreadsheet,
  ShieldAlert,
  Users,
} from 'lucide-react';

import { PageHeader } from '../../components/layout/PageHeader.jsx';
import { Badge } from '../../components/ui/Badge.jsx';
import { Button } from '../../components/ui/Button.jsx';
import { Card } from '../../components/ui/Card.jsx';
import { Skeleton } from '../../components/ui/Skeleton.jsx';
import { StatCard } from '../../components/ui/StatCard.jsx';
import { useAuth } from '../../context/authContext.js';
import { useSocket } from '../../context/SocketContext.jsx';
import { useDocumentTitle } from '../../hooks/useDocumentTitle.js';
import { paths } from '../../routes/paths.js';
import { academicService } from '../../services/academicService.js';
import { assessmentService } from '../../services/assessmentService.js';
import { timetableService } from '../../services/timetableService.js';

export default function FacultyDashboardPage() {
  useDocumentTitle('Faculty Dashboard — CampusOne');
  const { user } = useAuth();
  const { subscribe } = useSocket();

  const [loading, setLoading] = useState(true);
  const [slots, setSlots] = useState([]);
  const [studentsCount, setStudentsCount] = useState(0);
  const [assessments, setAssessments] = useState([]);
  const [exams, setExams] = useState([]);
  const [liveFlags, setLiveFlags] = useState([]);

  useEffect(() => {
    let active = true;
    Promise.all([
      timetableService.list(),
      academicService.listStudents({ limit: 1 }),
      assessmentService.listAssessments(),
      assessmentService.listExams(),
    ])
      .then(([tt, stu, ass, ex]) => {
        if (!active) return;
        setSlots(tt ?? []);
        setStudentsCount(stu?.meta?.total ?? stu?.students?.length ?? 0);
        setAssessments(ass ?? []);
        setExams(ex ?? []);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(
    () =>
      subscribe('proctor:flag', (payload) => {
        setLiveFlags((prev) => [payload, ...prev].slice(0, 8));
      }),
    [subscribe],
  );

  return (
    <div>
      <PageHeader
        eyebrow="Faculty Desk"
        title={`Welcome, ${user?.name ?? 'Faculty'}`}
        description="Manage biometric-assisted lecture rosters, CSV bulk marks, proctored assessments, and class notices."
        actions={
          <div className="flex flex-wrap gap-2">
            <Button as={Link} to={paths.facultyAttendance} size="sm">
              <ClipboardCheck className="mr-1.5 h-4 w-4" />
              Take attendance
            </Button>
            <Button as={Link} to={paths.facultyMarks} variant="secondary" size="sm">
              <FileSpreadsheet className="mr-1.5 h-4 w-4" />
              Enter marks
            </Button>
          </div>
        }
      />

      {loading ? (
        <Skeleton className="h-44 w-full" />
      ) : (
        <>
          <div className="mb-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <StatCard
              label="Weekly lectures"
              value={slots.length}
              hint="Assigned timetable slots"
              icon={CalendarDays}
              tone="primary"
            />
            <StatCard
              label="Assigned students"
              value={studentsCount}
              hint="Active across taught sections"
              icon={Users}
              tone="success"
            />
            <StatCard
              label="Proctored assessments"
              value={assessments.length}
              hint="Active online quizzes & exams"
              icon={ShieldAlert}
              tone="warning"
            />
            <StatCard
              label="Published exams"
              value={exams.length}
              hint="Sessional / assignment / end-sem"
              icon={FileSpreadsheet}
              tone="neutral"
            />
          </div>

          <div className="grid gap-6 lg:grid-cols-12">
            <Card className="p-6 lg:col-span-7">
              <div className="mb-4 flex items-center justify-between">
                <h2 className="text-[15px] font-semibold text-stone-900">Teaching schedule</h2>
                <Button as={Link} to={paths.facultyTimetable} variant="ghost" size="sm">
                  Full grid
                </Button>
              </div>
              <div className="space-y-2.5">
                {slots.slice(0, 6).map((slot) => (
                  <div
                    key={slot.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-stone-200/80 bg-stone-50/70 px-3.5 py-2.5 text-[13px]"
                  >
                    <div>
                      <p className="font-semibold text-stone-900">
                        {slot.course?.code} — {slot.course?.name}
                      </p>
                      <p className="text-[12px] text-stone-500">
                        {slot.day} · {slot.start_time}–{slot.end_time} · Room {slot.room} · Sec{' '}
                        {slot.section}
                      </p>
                    </div>
                    <Button
                      as={Link}
                      to={`${paths.facultyAttendance}?course_id=${slot.course_id}&section=${slot.section}`}
                      size="sm"
                      variant="secondary"
                    >
                      Open roster
                    </Button>
                  </div>
                ))}
              </div>
            </Card>

            <Card className="p-6 lg:col-span-5">
              <div className="mb-4 flex items-center justify-between">
                <h2 className="text-[15px] font-semibold text-stone-900">
                  Live proctoring alerts
                </h2>
                <Button as={Link} to={paths.facultyAssessments} variant="ghost" size="sm">
                  Manage exams
                </Button>
              </div>
              {liveFlags.length === 0 ? (
                <p className="py-8 text-center text-[13px] text-stone-500">
                  Real-time tab-switch, fullscreen-exit, and auto-submit alerts stream here during
                  active assessments.
                </p>
              ) : (
                <div className="space-y-2">
                  {liveFlags.map((flag, i) => (
                    <div
                      key={`${flag.attempt_id}-${i}`}
                      className="rounded-lg border border-red-200 bg-red-50/70 p-3 text-[12.5px]"
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-semibold text-red-900">
                          {flag.student_name} ({flag.roll_no})
                        </span>
                        <Badge variant="danger">
                          Strike {flag.strikes}/{flag.strike_limit}
                        </Badge>
                      </div>
                      <p className="mt-0.5 text-red-800">
                        {flag.flag_type} · {flag.assessment_title}
                        {flag.auto_submitted ? ' — AUTO-SUBMITTED' : ''}
                      </p>
                    </div>
                  ))}
                </div>
              )}

              <div className="mt-5 flex flex-wrap gap-2 border-t border-stone-100 pt-4">
                <Button as={Link} to={paths.facultyNotices} variant="secondary" size="sm">
                  <Bell className="mr-1.5 h-3.5 w-3.5" />
                  Broadcast class notice
                </Button>
              </div>
            </Card>
          </div>
        </>
      )}
    </div>
  );
}
