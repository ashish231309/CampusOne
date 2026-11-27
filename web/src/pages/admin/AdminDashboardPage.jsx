import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Activity,
  Database,
  Fingerprint,
  ScrollText,
  Shield,
  Users,
  Wrench,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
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

export default function AdminDashboardPage() {
  useDocumentTitle('System Admin Dashboard — CampusOne');
  const { user } = useAuth();
  const [loading, setLoading] = useState(true);
  const [overview, setOverview] = useState(null);
  const [health, setHealth] = useState(null);

  useEffect(() => {
    let active = true;
    Promise.all([
      authorityAdminService.getAnalyticsOverview(),
      authorityAdminService.getSystemHealth(),
    ])
      .then(([ov, hlth]) => {
        if (!active) return;
        setOverview(ov);
        setHealth(hlth);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const kpis = overview?.kpis ?? {};
  const counts = health?.counts ?? {};

  return (
    <div>
      <PageHeader
        eyebrow="System Administrator"
        title={`Campus Control Center — ${user?.name || 'Admin'}`}
        description="Institution-wide health telemetry, departmental KPIs, biometric fleet status, and immutable governance logs."
        actions={
          <div className="flex flex-wrap gap-2">
            <Button as={Link} to={paths.adminOverrides} size="sm" variant="secondary">
              <Wrench className="mr-1.5 h-3.5 w-3.5" />
              Record overrides
            </Button>
            <Button as={Link} to={paths.adminAuditLogs} size="sm">
              <ScrollText className="mr-1.5 h-3.5 w-3.5" />
              Audit logs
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
              label="Total Accounts"
              value={counts.users ?? 0}
              helper={`${counts.students ?? 0} students · ${counts.faculty ?? 0} faculty`}
              icon={Users}
            />
            <StatCard
              label="Biometric Hardware"
              value={`${kpis.activeDevices ?? 0}/${kpis.totalDevices ?? 0}`}
              helper={`${counts.attendanceRecords ?? 0} attendance records`}
              icon={Fingerprint}
              tone="primary"
            />
            <StatCard
              label="PostgreSQL Health"
              value={health?.database?.connected ? 'Online' : 'Offline'}
              helper={`Latency ${health?.database?.latencyMs ?? 0}ms · ${counts.activeRefreshTokens ?? 0} sessions`}
              icon={Database}
              tone="success"
            />
            <StatCard
              label="Immutable Audit Trail"
              value={counts.auditLogs ?? 0}
              helper={`${kpis.disciplinaryActions ?? 0} disciplinary · ${kpis.blockedStudents ?? 0} blocked`}
              icon={Shield}
            />
          </div>

          <div className="grid gap-6 lg:grid-cols-3">
            <Card className="p-5 lg:col-span-2">
              <div className="mb-4 flex items-center justify-between">
                <div>
                  <h2 className="text-[15px] font-semibold text-stone-900">
                    Campus Departmental Performance
                  </h2>
                  <p className="text-[12.5px] text-stone-500">
                    Attendance average & tuition collection rate across all branches
                  </p>
                </div>
                <Badge variant="success">
                  <Activity className="mr-1 h-3 w-3" />
                  Live PostgreSQL
                </Badge>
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

            <Card className="space-y-3 p-5">
              <h2 className="text-[15px] font-semibold text-stone-900">Quick Governance Modules</h2>
              <div className="grid gap-2">
                {[
                  { to: paths.adminUsers, label: 'User Accounts & Password Reset', desc: `${counts.users ?? 0} users` },
                  { to: paths.adminDevices, label: 'Biometric Devices & API Keys', desc: `${counts.devices ?? 0} registered` },
                  { to: paths.adminAcademics, label: 'Departments, Classes & Courses', desc: `${counts.departments ?? 0} depts · ${counts.courses ?? 0} courses` },
                  { to: paths.adminOverrides, label: 'Audited Record Overrides', desc: 'Mandatory justification' },
                  { to: paths.adminAuditLogs, label: 'System Audit Log Explorer', desc: `${counts.auditLogs ?? 0} entries` },
                ].map((item) => (
                  <Link
                    key={item.to}
                    to={item.to}
                    className="flex items-center justify-between rounded-xl border border-stone-200 px-3.5 py-2.5 transition hover:border-indigo-300 hover:bg-indigo-50/40"
                  >
                    <div>
                      <p className="text-[13px] font-semibold text-stone-900">{item.label}</p>
                      <p className="text-[11.5px] text-stone-500">{item.desc}</p>
                    </div>
                  </Link>
                ))}
              </div>
            </Card>
          </div>
        </div>
      )}
    </div>
  );
}
