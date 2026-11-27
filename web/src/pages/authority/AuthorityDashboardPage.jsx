import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowRight,
  CreditCard,
  ShieldAlert,
  UserCheck,
  Users,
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

import { PageHeader } from '../../components/layout/PageHeader.jsx';
import { Badge } from '../../components/ui/Badge.jsx';
import { Button } from '../../components/ui/Button.jsx';
import { Card } from '../../components/ui/Card.jsx';
import { Skeleton } from '../../components/ui/Skeleton.jsx';
import { StatCard } from '../../components/ui/StatCard.jsx';
import { useAuth } from '../../context/authContext.js';
import { useDocumentTitle } from '../../hooks/useDocumentTitle.js';
import { paths } from '../../routes/paths.js';
import { authorityAdminService } from '../../services/authorityAdminService.js';

const PIE_COLORS = ['#10b981', '#f59e0b', '#6366f1', '#ef4444'];

export default function AuthorityDashboardPage() {
  useDocumentTitle('Authority Overview — CampusOne');
  const { user } = useAuth();
  const [loading, setLoading] = useState(true);
  const [overview, setOverview] = useState(null);

  useEffect(() => {
    let active = true;
    authorityAdminService
      .getAnalyticsOverview()
      .then((data) => {
        if (active) setOverview(data);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const kpis = overview?.kpis ?? {};
  const feePie = overview
    ? [
        { name: 'Paid', value: overview.feeStatusCounts.paid },
        { name: 'Partial', value: overview.feeStatusCounts.partial },
        { name: 'Pending', value: overview.feeStatusCounts.pending },
        { name: 'Overdue', value: overview.feeStatusCounts.overdue },
      ].filter((item) => item.value > 0)
    : [];

  return (
    <div>
      <PageHeader
        eyebrow={`Higher Authority · Scope: ${overview?.scope || user?.department_scope || 'ALL'}`}
        title={`Welcome, ${user?.name || 'Authority'}`}
        description="Department-scoped attendance health, fee collection analytics, exam form approvals, and disciplinary oversight."
        actions={
          <div className="flex flex-wrap gap-2">
            <Button as={Link} to={paths.authorityFinance} size="sm" variant="secondary">
              Fees & exam forms
            </Button>
            <Button as={Link} to={paths.authorityDisciplinary} size="sm">
              Disciplinary desk
            </Button>
          </div>
        }
      />

      {loading ? (
        <div className="grid gap-4 md:grid-cols-4">
          {[1, 2, 3, 4].map((i) => (
            <Skeleton key={i} className="h-28 w-full" />
          ))}
        </div>
      ) : (
        <div className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <StatCard
              label="Scoped Students"
              value={kpis.totalStudents ?? 0}
              helper={`${kpis.blockedStudents ?? 0} currently blocked`}
              icon={Users}
            />
            <StatCard
              label="Avg Lecture Attendance"
              value={`${kpis.averageAttendancePct ?? 0}%`}
              helper={`${kpis.lowAttendanceCount ?? 0} students below 75%`}
              icon={UserCheck}
              tone={kpis.averageAttendancePct >= 75 ? 'success' : 'warning'}
            />
            <StatCard
              label="Fee Collection Rate"
              value={`${kpis.feeCollectionRatePct ?? 0}%`}
              helper={`₹${(kpis.feesTotalCollected ?? 0).toLocaleString('en-IN')} / ₹${(kpis.feesTotalBilled ?? 0).toLocaleString('en-IN')}`}
              icon={CreditCard}
              tone="primary"
            />
            <StatCard
              label="Unpaid Fines & Alerts"
              value={`₹${(kpis.finesUnpaidAmount ?? 0).toLocaleString('en-IN')}`}
              helper={`${kpis.finesUnpaidCount ?? 0} unpaid · ${overview?.proctoring?.autoSubmitted ?? 0} auto-submitted exams`}
              icon={AlertTriangle}
              tone={(kpis.finesUnpaidCount ?? 0) > 0 ? 'warning' : 'success'}
            />
          </div>

          <div className="grid gap-6 lg:grid-cols-3">
            <Card className="p-5 lg:col-span-2">
              <div className="mb-4 flex items-center justify-between">
                <div>
                  <h2 className="text-[15px] font-semibold text-stone-900">
                    Department Attendance & Fee Collection (%)
                  </h2>
                  <p className="text-[12.5px] text-stone-500">
                    Live comparison across scoped academic departments
                  </p>
                </div>
                <Badge variant="primary">Scope: {overview?.scope}</Badge>
              </div>
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={overview?.departmentBreakdown ?? []}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e7e5e4" />
                    <XAxis dataKey="code" tick={{ fontSize: 12 }} />
                    <YAxis domain={[0, 100]} unit="%" tick={{ fontSize: 12 }} />
                    <Tooltip />
                    <Bar dataKey="attendancePct" name="Attendance %" fill="#4f46e5" radius={[6, 6, 0, 0]} />
                    <Bar dataKey="collectionRatePct" name="Fee Collection %" fill="#10b981" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </Card>

            <Card className="p-5">
              <h2 className="text-[15px] font-semibold text-stone-900">Fee Ledger Breakdown</h2>
              <p className="text-[12.5px] text-stone-500">Distribution of fee records by status</p>
              <div className="mt-2 h-52 w-full">
                {feePie.length === 0 ? (
                  <p className="py-16 text-center text-[13px] text-stone-500">No fee records yet.</p>
                ) : (
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={feePie}
                        dataKey="value"
                        nameKey="name"
                        cx="50%"
                        cy="50%"
                        innerRadius={45}
                        outerRadius={75}
                        paddingAngle={3}
                      >
                        {feePie.map((entry, idx) => (
                          <Cell key={entry.name} fill={PIE_COLORS[idx % PIE_COLORS.length]} />
                        ))}
                      </Pie>
                      <Tooltip />
                    </PieChart>
                  </ResponsiveContainer>
                )}
              </div>
              <div className="mt-2 flex flex-wrap justify-center gap-2 text-[12px]">
                {feePie.map((entry, idx) => (
                  <span key={entry.name} className="inline-flex items-center gap-1.5 text-stone-600">
                    <span
                      className="h-2.5 w-2.5 rounded-full"
                      style={{ backgroundColor: PIE_COLORS[idx % PIE_COLORS.length] }}
                    />
                    {entry.name}: {entry.value}
                  </span>
                ))}
              </div>
            </Card>
          </div>

          <div className="grid gap-4 md:grid-cols-3">
            <Card className="p-5">
              <p className="text-[12px] font-semibold uppercase tracking-wide text-stone-500">
                Exam Forms Queue
              </p>
              <div className="mt-3 flex items-center gap-2">
                <Badge variant="warning">Pending: {overview?.examFormCounts?.pending ?? 0}</Badge>
                <Badge variant="success">Approved: {overview?.examFormCounts?.approved ?? 0}</Badge>
                <Badge variant="danger">Rejected: {overview?.examFormCounts?.rejected ?? 0}</Badge>
              </div>
              <Link
                to={paths.authorityFinance}
                className="mt-4 inline-flex items-center gap-1 text-[13px] font-semibold text-indigo-600 hover:underline"
              >
                Review exam forms <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </Card>

            <Card className="p-5">
              <p className="text-[12px] font-semibold uppercase tracking-wide text-stone-500">
                Assessment Integrity
              </p>
              <div className="mt-3 flex flex-wrap items-center gap-2">
                <Badge variant="neutral">Attempts: {overview?.proctoring?.totalAttempts ?? 0}</Badge>
                <Badge variant="warning">Flagged: {overview?.proctoring?.flaggedAttempts ?? 0}</Badge>
                <Badge variant="danger">
                  Auto-Submitted: {overview?.proctoring?.autoSubmitted ?? 0}
                </Badge>
              </div>
              <p className="mt-3 text-[12px] text-stone-500">
                Live anti-cheat telemetry across all proctored quizzes.
              </p>
            </Card>

            <Card className="p-5">
              <p className="text-[12px] font-semibold uppercase tracking-wide text-stone-500">
                Disciplinary Actions
              </p>
              <div className="mt-3 flex items-center gap-2">
                <ShieldAlert className="h-5 w-5 text-rose-600" />
                <span className="text-[18px] font-bold text-stone-900">
                  {kpis.disciplinaryActions ?? 0} logged
                </span>
              </div>
              <Link
                to={paths.authorityDisciplinary}
                className="mt-3 inline-flex items-center gap-1 text-[13px] font-semibold text-indigo-600 hover:underline"
              >
                Manage blocks & restrictions <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </Card>
          </div>
        </div>
      )}
    </div>
  );
}
