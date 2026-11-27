import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  Bell,
  CalendarDays,
  CheckCircle2,
  CreditCard,
  Radio,
  UserCheck,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';

import { Badge } from '../../components/ui/Badge.jsx';
import { Button } from '../../components/ui/Button.jsx';
import { Card } from '../../components/ui/Card.jsx';
import { PageHeader } from '../../components/layout/PageHeader.jsx';
import { Skeleton } from '../../components/ui/Skeleton.jsx';
import { StatCard } from '../../components/ui/StatCard.jsx';
import { useAuth } from '../../context/authContext.js';
import { useSocket } from '../../context/SocketContext.jsx';
import { useDocumentTitle } from '../../hooks/useDocumentTitle.js';
import { paths } from '../../routes/paths.js';
import { attendanceService } from '../../services/attendanceService.js';
import { financeService } from '../../services/financeService.js';
import { noticeService } from '../../services/noticeService.js';
import { timetableService } from '../../services/timetableService.js';

const PIE_COLORS = ['#10B981', '#F59E0B', '#EF4444'];
const TODAY_NAME = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'][
  new Date().getDay()
];

export default function StudentDashboardPage() {
  useDocumentTitle('Student Dashboard — CampusOne');
  const { user } = useAuth();
  const { connected, subscribe } = useSocket();

  const [loading, setLoading] = useState(true);
  const [attendance, setAttendance] = useState(null);
  const [feesData, setFeesData] = useState({ fees: [], summary: {} });
  const [finesData, setFinesData] = useState({ fines: [], summary: {} });
  const [noticesData, setNoticesData] = useState({ notices: [], unreadCount: 0 });
  const [slots, setSlots] = useState([]);

  const loadAll = useCallback(async () => {
    try {
      const [att, feeRes, fineRes, notRes, ttRes] = await Promise.all([
        attendanceService.getSummary(),
        financeService.listFees(),
        financeService.listFines(),
        noticeService.list(),
        timetableService.list(),
      ]);
      setAttendance(att);
      setFeesData(feeRes ?? { fees: [], summary: {} });
      setFinesData(fineRes ?? { fines: [], summary: {} });
      setNoticesData(notRes ?? { notices: [], unreadCount: 0 });
      setSlots(ttRes ?? []);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  useEffect(() => {
    const u1 = subscribe('notice:new', () => loadAll());
    const u2 = subscribe('attendance:marked', () => loadAll());
    const u3 = subscribe('fine:imposed', () => loadAll());
    return () => {
      u1();
      u2();
      u3();
    };
  }, [subscribe, loadAll]);

  const overall = attendance?.overall ?? { present: 0, late: 0, absent: 0, total: 0, percentage: 0 };
  const pieData = [
    { name: 'Present', value: overall.present },
    { name: 'Late', value: overall.late },
    { name: 'Absent', value: overall.absent },
  ].filter((d) => d.value > 0);

  const todaySlots = slots.filter((s) => s.day === TODAY_NAME);

  return (
    <div>
      <PageHeader
        eyebrow="Student Portal"
        title={`Welcome back, ${user?.name?.split(' ')[0] ?? 'Student'}`}
        description={
          attendance?.student
            ? `${attendance.student.roll_no} · ${attendance.student.course} (${attendance.student.department}) · Section ${attendance.student.section}`
            : 'Real-time academic progress, attendance, fee balance, and campus alerts.'
        }
        actions={
          <div className="flex items-center gap-2">
            <Badge variant={connected ? 'success' : 'neutral'} dot>
              <Radio className="mr-1 h-3 w-3" />
              {connected ? 'Live alerts connected' : 'Connecting…'}
            </Badge>
            <Button as={Link} to={paths.studentProfile} variant="secondary" size="sm">
              My profile
            </Button>
          </div>
        }
      />

      {loading ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-28 w-full" />
          ))}
        </div>
      ) : (
        <>
          <div className="mb-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <StatCard
              label="Overall attendance"
              value={`${overall.percentage}%`}
              hint={`${overall.attended ?? 0}/${overall.total} sessions · ${
                overall.percentage >= 75 ? 'Eligible (≥75%)' : 'Below 75% warning'
              }`}
              icon={UserCheck}
              tone={overall.percentage >= 75 ? 'success' : 'danger'}
            />
            <StatCard
              label="Pending fee balance"
              value={`₹${(feesData.summary?.pendingAmount ?? 0).toLocaleString('en-IN')}`}
              hint={`Paid ₹${(feesData.summary?.paidAmount ?? 0).toLocaleString('en-IN')}`}
              icon={CreditCard}
              tone={(feesData.summary?.pendingAmount ?? 0) > 0 ? 'warning' : 'success'}
            />
            <StatCard
              label="Active fines"
              value={`₹${(finesData.summary?.totalUnpaid ?? 0).toLocaleString('en-IN')}`}
              hint={`${finesData.summary?.countUnpaid ?? 0} unpaid fine(s)`}
              icon={AlertTriangle}
              tone={(finesData.summary?.countUnpaid ?? 0) > 0 ? 'danger' : 'success'}
            />
            <StatCard
              label="Unread notices"
              value={noticesData.unreadCount ?? 0}
              hint={`${noticesData.notices?.length ?? 0} total campus notices`}
              icon={Bell}
              tone={(noticesData.unreadCount ?? 0) > 0 ? 'primary' : 'neutral'}
            />
          </div>

          <div className="mb-6 grid gap-6 lg:grid-cols-12">
            {/* Attendance Pie Chart */}
            <Card className="p-6 lg:col-span-5">
              <div className="mb-4 flex items-center justify-between">
                <div>
                  <h2 className="text-[15px] font-semibold text-stone-900">Attendance split</h2>
                  <p className="text-[12.5px] text-stone-500">
                    Biometric + faculty lecture attendance across courses
                  </p>
                </div>
                <Button as={Link} to={paths.studentAttendance} variant="ghost" size="sm">
                  Drill down
                </Button>
              </div>
              {pieData.length === 0 ? (
                <p className="py-12 text-center text-[13px] text-stone-500">
                  No attendance sessions recorded yet.
                </p>
              ) : (
                <div className="h-56">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={pieData}
                        dataKey="value"
                        nameKey="name"
                        cx="50%"
                        cy="50%"
                        innerRadius={52}
                        outerRadius={82}
                        paddingAngle={3}
                      >
                        {pieData.map((entry, idx) => (
                          <Cell key={entry.name} fill={PIE_COLORS[idx % PIE_COLORS.length]} />
                        ))}
                      </Pie>
                      <Tooltip />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
              )}
              <div className="mt-2 flex justify-center gap-4 text-[12px] text-stone-600">
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-full bg-emerald-500" />
                  Present ({overall.present})
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-full bg-amber-500" />
                  Late ({overall.late})
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-full bg-red-500" />
                  Absent ({overall.absent})
                </span>
              </div>
            </Card>

            {/* Subject Attendance Bar Chart */}
            <Card className="p-6 lg:col-span-7">
              <div className="mb-4 flex items-center justify-between">
                <div>
                  <h2 className="text-[15px] font-semibold text-stone-900">
                    Subject-wise attendance (%)
                  </h2>
                  <p className="text-[12.5px] text-stone-500">Minimum 75% required per subject</p>
                </div>
                <Badge variant={overall.percentage >= 75 ? 'success' : 'danger'}>
                  {overall.percentage >= 75 ? 'On track' : 'Action needed'}
                </Badge>
              </div>
              {(attendance?.byCourse ?? []).length === 0 ? (
                <p className="py-12 text-center text-[13px] text-stone-500">
                  No subject records available yet.
                </p>
              ) : (
                <div className="h-64">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={attendance.byCourse}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#E7E5E4" />
                      <XAxis dataKey="code" tick={{ fontSize: 12 }} />
                      <YAxis domain={[0, 100]} tick={{ fontSize: 12 }} unit="%" />
                      <Tooltip formatter={(val) => `${val}%`} />
                      <Bar dataKey="percentage" fill="#4F46E5" radius={[6, 6, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
            </Card>
          </div>

          <div className="grid gap-6 lg:grid-cols-12">
            {/* Today's Classes */}
            <Card className="p-6 lg:col-span-6">
              <div className="mb-4 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <CalendarDays className="h-4 w-4 text-indigo-600" />
                  <h2 className="text-[15px] font-semibold text-stone-900">
                    Schedule for {TODAY_NAME}
                  </h2>
                </div>
                <Button as={Link} to={paths.studentTimetable} variant="ghost" size="sm">
                  Full week
                </Button>
              </div>
              {todaySlots.length === 0 ? (
                <p className="py-6 text-[13px] text-stone-500">
                  No classes scheduled for {TODAY_NAME}. Open the full weekly timetable to review
                  upcoming lectures.
                </p>
              ) : (
                <div className="space-y-2.5">
                  {todaySlots.map((slot) => (
                    <div
                      key={slot.id}
                      className="flex items-center justify-between rounded-xl border border-stone-200/80 bg-stone-50/70 px-3.5 py-2.5"
                    >
                      <div>
                        <p className="text-[13.5px] font-semibold text-stone-900">
                          {slot.course?.code} — {slot.course?.name}
                        </p>
                        <p className="text-[12px] text-stone-500">
                          {slot.faculty?.user?.name} · Room {slot.room}
                        </p>
                      </div>
                      <Badge variant="primary">
                        {slot.start_time} – {slot.end_time}
                      </Badge>
                    </div>
                  ))}
                </div>
              )}
            </Card>

            {/* Latest Notices */}
            <Card className="p-6 lg:col-span-6">
              <div className="mb-4 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Bell className="h-4 w-4 text-indigo-600" />
                  <h2 className="text-[15px] font-semibold text-stone-900">
                    Recent notices &amp; live alerts
                  </h2>
                </div>
                <Button as={Link} to={paths.studentNotices} variant="ghost" size="sm">
                  View all
                </Button>
              </div>
              {(noticesData.notices ?? []).length === 0 ? (
                <p className="py-6 text-[13px] text-stone-500">No campus notices posted yet.</p>
              ) : (
                <div className="space-y-2.5">
                  {noticesData.notices.slice(0, 4).map((notice) => (
                    <div
                      key={notice.id}
                      className="rounded-xl border border-stone-200/80 bg-white p-3.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-[13.5px] font-semibold text-stone-900">
                          {!notice.is_read ? (
                            <span className="mr-1.5 inline-block h-2 w-2 rounded-full bg-indigo-600" />
                          ) : null}
                          {notice.title}
                        </p>
                        <Badge
                          variant={
                            notice.type === 'alert'
                              ? 'danger'
                              : notice.type === 'reschedule'
                                ? 'warning'
                                : 'primary'
                          }
                        >
                          {notice.type}
                        </Badge>
                      </div>
                      <p className="mt-1 line-clamp-2 text-[12.5px] text-stone-600">
                        {notice.content}
                      </p>
                    </div>
                  ))}
                </div>
              )}
              <div className="mt-4 flex flex-wrap gap-2 border-t border-stone-100 pt-3">
                <Button as={Link} to={paths.studentFees} variant="secondary" size="sm">
                  <CreditCard className="mr-1.5 h-3.5 w-3.5" />
                  Fees &amp; receipts
                </Button>
                <Button as={Link} to={paths.studentFines} variant="secondary" size="sm">
                  <CheckCircle2 className="mr-1.5 h-3.5 w-3.5" />
                  Fines status
                </Button>
              </div>
            </Card>
          </div>
        </>
      )}
    </div>
  );
}
