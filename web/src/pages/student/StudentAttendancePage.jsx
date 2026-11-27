import { useCallback, useEffect, useState } from 'react';
import { Calendar, CheckCircle2, Clock, Fingerprint, RefreshCw, XCircle } from 'lucide-react';
import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from 'recharts';

import { Badge } from '../../components/ui/Badge.jsx';
import { Button } from '../../components/ui/Button.jsx';
import { Card } from '../../components/ui/Card.jsx';
import { Input } from '../../components/ui/Field.jsx';
import { PageHeader } from '../../components/layout/PageHeader.jsx';
import { Skeleton } from '../../components/ui/Skeleton.jsx';
import { StatCard } from '../../components/ui/StatCard.jsx';
import { useSocket } from '../../context/SocketContext.jsx';
import { useDocumentTitle } from '../../hooks/useDocumentTitle.js';
import { attendanceService } from '../../services/attendanceService.js';

const PIE_COLORS = ['#10B981', '#F59E0B', '#EF4444'];

const statusBadge = (status) => {
  if (status === 'present') return <Badge variant="success">Present</Badge>;
  if (status === 'late') return <Badge variant="warning">Late</Badge>;
  return <Badge variant="danger">Absent</Badge>;
};

export default function StudentAttendancePage() {
  useDocumentTitle('Attendance — CampusOne');
  const { subscribe } = useSocket();
  const [loading, setLoading] = useState(true);
  const [summary, setSummary] = useState(null);
  const [selectedDate, setSelectedDate] = useState('');

  const load = useCallback(async () => {
    try {
      const data = await attendanceService.getSummary(selectedDate ? { date: selectedDate } : {});
      setSummary(data);
    } finally {
      setLoading(false);
    }
  }, [selectedDate]);

  useEffect(() => {
    let active = true;
    attendanceService
      .getSummary(selectedDate ? { date: selectedDate } : {})
      .then((data) => {
        if (active) setSummary(data);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [selectedDate]);

  useEffect(() => subscribe('attendance:marked', () => load()), [subscribe, load]);

  const overall = summary?.overall ?? { present: 0, late: 0, absent: 0, total: 0, percentage: 0 };
  const pieData = [
    { name: 'Present', value: overall.present },
    { name: 'Late', value: overall.late },
    { name: 'Absent', value: overall.absent },
  ].filter((d) => d.value > 0);

  return (
    <div>
      <PageHeader
        eyebrow="Student Portal"
        title="Attendance & Biometric History"
        description="Subject-wise breakdown, attendance percentage chart, and date-by-date drill-down."
        actions={
          <div className="flex items-center gap-2">
            <div className="flex items-center gap-1.5">
              <Calendar className="h-4 w-4 text-stone-400" />
              <Input
                type="date"
                aria-label="Filter by date"
                value={selectedDate}
                onChange={(e) => setSelectedDate(e.target.value)}
                className="w-40"
              />
            </div>
            {selectedDate ? (
              <Button variant="ghost" size="sm" onClick={() => setSelectedDate('')}>
                Clear date
              </Button>
            ) : null}
            <Button variant="secondary" size="sm" onClick={load}>
              <RefreshCw className="mr-1.5 h-3.5 w-3.5" />
              Refresh
            </Button>
          </div>
        }
      />

      {loading ? (
        <Skeleton className="h-72 w-full" />
      ) : (
        <>
          <div className="mb-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <StatCard
              label="Attendance rate"
              value={`${overall.percentage}%`}
              hint={overall.percentage >= 75 ? 'Meets 75% threshold' : 'Below 75% minimum'}
              icon={Fingerprint}
              tone={overall.percentage >= 75 ? 'success' : 'danger'}
            />
            <StatCard label="Present" value={overall.present} icon={CheckCircle2} tone="success" />
            <StatCard label="Late" value={overall.late} icon={Clock} tone="warning" />
            <StatCard label="Absent" value={overall.absent} icon={XCircle} tone="danger" />
          </div>

          <div className="mb-6 grid gap-6 lg:grid-cols-12">
            <Card className="p-6 lg:col-span-4">
              <h2 className="mb-2 text-[15px] font-semibold text-stone-900">Distribution</h2>
              {pieData.length === 0 ? (
                <p className="py-12 text-center text-[13px] text-stone-500">No records for filter.</p>
              ) : (
                <div className="h-56">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie data={pieData} dataKey="value" nameKey="name" innerRadius={48} outerRadius={80}>
                        {pieData.map((entry, idx) => (
                          <Cell key={entry.name} fill={PIE_COLORS[idx % PIE_COLORS.length]} />
                        ))}
                      </Pie>
                      <Tooltip />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
              )}
            </Card>

            <Card className="overflow-hidden lg:col-span-8">
              <div className="border-b border-stone-200/80 px-5 py-3.5">
                <h2 className="text-[15px] font-semibold text-stone-900">Subject-wise summary</h2>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-[13px]">
                  <thead className="border-b border-stone-200 bg-stone-50/70 text-[11.5px] font-semibold uppercase tracking-wide text-stone-500">
                    <tr>
                      <th className="px-4 py-3">Subject</th>
                      <th className="px-4 py-3">Present</th>
                      <th className="px-4 py-3">Late</th>
                      <th className="px-4 py-3">Absent</th>
                      <th className="px-4 py-3">Percentage</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-stone-100">
                    {(summary?.byCourse ?? []).map((row) => (
                      <tr key={row.course_id}>
                        <td className="px-4 py-3">
                          <span className="font-semibold text-stone-900">{row.code}</span>
                          <span className="ml-2 text-stone-500">{row.name}</span>
                        </td>
                        <td className="px-4 py-3 text-emerald-700 font-medium">{row.present}</td>
                        <td className="px-4 py-3 text-amber-700 font-medium">{row.late}</td>
                        <td className="px-4 py-3 text-red-700 font-medium">{row.absent}</td>
                        <td className="px-4 py-3">
                          <Badge variant={row.percentage >= 75 ? 'success' : 'danger'}>
                            {row.percentage}%
                          </Badge>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Card>
          </div>

          <Card className="overflow-hidden">
            <div className="border-b border-stone-200/80 px-5 py-3.5">
              <h2 className="text-[15px] font-semibold text-stone-900">
                Date-wise drill-down log ({summary?.recent?.length ?? 0} entries)
              </h2>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-[13px]">
                <thead className="border-b border-stone-200 bg-stone-50/70 text-[11.5px] font-semibold uppercase tracking-wide text-stone-500">
                  <tr>
                    <th className="px-4 py-3">Date &amp; time</th>
                    <th className="px-4 py-3">Course / Facility</th>
                    <th className="px-4 py-3">Source</th>
                    <th className="px-4 py-3">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-100">
                  {(summary?.recent ?? []).length === 0 ? (
                    <tr>
                      <td colSpan={4} className="px-4 py-8 text-center text-stone-500">
                        No attendance logs found for the selected filter.
                      </td>
                    </tr>
                  ) : (
                    summary.recent.map((rec) => (
                      <tr key={rec.id}>
                        <td className="px-4 py-3 text-stone-700">
                          {new Date(rec.timestamp).toLocaleString('en-IN', {
                            dateStyle: 'medium',
                            timeStyle: 'short',
                          })}
                        </td>
                        <td className="px-4 py-3 font-medium text-stone-900">
                          {rec.course
                            ? `${rec.course.code} — ${rec.course.name}`
                            : rec.device?.mapped_room || 'Campus Facility'}
                          {rec.punch_direction ? (
                            <Badge variant="neutral" className="ml-2">
                              {rec.punch_direction.toUpperCase()}
                            </Badge>
                          ) : null}
                        </td>
                        <td className="px-4 py-3">
                          <Badge variant={rec.source === 'biometric' ? 'primary' : 'neutral'}>
                            {rec.source}
                          </Badge>
                        </td>
                        <td className="px-4 py-3">{statusBadge(rec.status)}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </Card>
        </>
      )}
    </div>
  );
}
