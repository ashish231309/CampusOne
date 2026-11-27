import { useCallback, useEffect, useState } from 'react';
import { ShieldAlert, ShieldCheck } from 'lucide-react';

import { PageHeader } from '../../components/layout/PageHeader.jsx';
import { Badge } from '../../components/ui/Badge.jsx';
import { Button } from '../../components/ui/Button.jsx';
import { Card } from '../../components/ui/Card.jsx';
import { Field, Input, Select } from '../../components/ui/Field.jsx';
import { Skeleton } from '../../components/ui/Skeleton.jsx';
import { useToast } from '../../context/toastContext.js';
import { useDocumentTitle } from '../../hooks/useDocumentTitle.js';
import { academicService } from '../../services/academicService.js';
import { authorityAdminService } from '../../services/authorityAdminService.js';

export default function AuthorityDisciplinaryPage() {
  useDocumentTitle('Disciplinary Actions — CampusOne');
  const toast = useToast();

  const [loading, setLoading] = useState(true);
  const [students, setStudents] = useState([]);
  const [logs, setLogs] = useState([]);
  const [submitting, setSubmitting] = useState(false);

  const [form, setForm] = useState({
    student_id: '',
    action_type: 'restrict',
    reason: '',
  });

  const refresh = useCallback(async () => {
    const [stuList, logList] = await Promise.all([
      academicService.listStudents(),
      authorityAdminService.listDisciplinaryLogs(),
    ]);
    setStudents(stuList);
    setLogs(logList);
  }, []);

  useEffect(() => {
    let active = true;
    Promise.all([academicService.listStudents(), authorityAdminService.listDisciplinaryLogs()])
      .then(([stuList, logList]) => {
        if (!active) return;
        setStudents(stuList);
        setLogs(logList);
        if (stuList.length > 0) {
          setForm((prev) => ({ ...prev, student_id: prev.student_id || stuList[0].id }));
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await authorityAdminService.createDisciplinaryAction(form);
      toast.success(`Disciplinary action (${form.action_type}) recorded & audited.`);
      setForm((prev) => ({ ...prev, reason: '' }));
      await refresh();
    } catch (err) {
      toast.error(err?.message || 'Disciplinary action failed.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div>
      <PageHeader
        eyebrow="Disciplinary Governance"
        title="Block, Restrict & Unblock Students"
        description="Blocking immediately revokes all active student tokens and denies login until unblocked. Every action is permanently recorded in DisciplinaryLog and AuditLog."
      />

      {loading ? (
        <Skeleton className="h-64 w-full" />
      ) : (
        <div className="grid gap-6 lg:grid-cols-3">
          <Card className="p-5">
            <h2 className="mb-3 flex items-center gap-2 text-[15px] font-semibold text-stone-900">
              <ShieldAlert className="h-4 w-4 text-rose-600" />
              Issue Disciplinary Action
            </h2>
            <form onSubmit={handleSubmit} className="space-y-4">
              <Field label="Student (Department-Scoped)">
                <Select
                  value={form.student_id}
                  onChange={(e) => setForm((f) => ({ ...f, student_id: e.target.value }))}
                >
                  {students.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.roll_no} — {s.name} ({s.department})
                    </option>
                  ))}
                </Select>
              </Field>
              <Field label="Action Type">
                <Select
                  value={form.action_type}
                  onChange={(e) => setForm((f) => ({ ...f, action_type: e.target.value }))}
                >
                  <option value="restrict">Restrict (Warning / Exam hold)</option>
                  <option value="block">Block (Suspend portal access immediately)</option>
                  <option value="unblock">Unblock (Restore active access)</option>
                </Select>
              </Field>
              <Field label="Mandatory Justification">
                <Input
                  required
                  minLength={5}
                  placeholder="Provide official disciplinary reason…"
                  value={form.reason}
                  onChange={(e) => setForm((f) => ({ ...f, reason: e.target.value }))}
                />
              </Field>
              <Button
                type="submit"
                className="w-full"
                variant={form.action_type === 'block' ? 'danger' : 'primary'}
                isLoading={submitting}
              >
                Apply {form.action_type}
              </Button>
            </form>
          </Card>

          <Card className="overflow-hidden lg:col-span-2">
            <div className="border-b border-stone-200 px-5 py-3.5">
              <h2 className="text-[14.5px] font-semibold text-stone-900">
                Disciplinary History ({logs.length})
              </h2>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-[13px]">
                <thead className="border-b border-stone-200 bg-stone-50/70 text-[11.5px] font-semibold uppercase text-stone-500">
                  <tr>
                    <th className="px-4 py-3">Student</th>
                    <th className="px-4 py-3">Action</th>
                    <th className="px-4 py-3">Reason</th>
                    <th className="px-4 py-3">Issued By</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-100">
                  {logs.length === 0 ? (
                    <tr>
                      <td colSpan={4} className="px-4 py-10 text-center text-stone-500">
                        <ShieldCheck className="mx-auto mb-2 h-6 w-6 text-emerald-500" />
                        No disciplinary actions logged.
                      </td>
                    </tr>
                  ) : (
                    logs.map((log) => (
                      <tr key={log.id}>
                        <td className="px-4 py-3">
                          <p className="font-semibold text-stone-900">{log.student?.name}</p>
                          <p className="text-[11.5px] text-stone-500">
                            {log.student?.roll_no} · {log.student?.department} · Status:{' '}
                            {log.student?.user?.status}
                          </p>
                        </td>
                        <td className="px-4 py-3">
                          <Badge
                            variant={
                              log.action_type === 'block'
                                ? 'danger'
                                : log.action_type === 'restrict'
                                  ? 'warning'
                                  : 'success'
                            }
                          >
                            {log.action_type}
                          </Badge>
                        </td>
                        <td className="px-4 py-3 text-stone-700">{log.reason}</td>
                        <td className="px-4 py-3 text-[12px] text-stone-500">
                          <p className="font-medium text-stone-700">{log.authority?.name}</p>
                          <p>{new Date(log.created_at).toLocaleString()}</p>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </Card>
        </div>
      )}
    </div>
  );
}
