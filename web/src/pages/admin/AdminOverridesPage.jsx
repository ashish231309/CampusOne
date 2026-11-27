import { useEffect, useState } from 'react';
import { ShieldAlert, Wrench } from 'lucide-react';

import { PageHeader } from '../../components/layout/PageHeader.jsx';
import { Badge } from '../../components/ui/Badge.jsx';
import { Button } from '../../components/ui/Button.jsx';
import { Card } from '../../components/ui/Card.jsx';
import { Field, Input, Select } from '../../components/ui/Field.jsx';
import { useToast } from '../../context/toastContext.js';
import { useDocumentTitle } from '../../hooks/useDocumentTitle.js';
import { authorityAdminService } from '../../services/authorityAdminService.js';
import { financeService } from '../../services/financeService.js';

const VALUE_OPTIONS = {
  attendance: ['present', 'absent', 'late', 'excused'],
  fee: ['paid', 'partial', 'pending', 'overdue'],
  fine: ['waived', 'paid', 'unpaid'],
  exam_form: ['approved', 'rejected', 'pending'],
};

export default function AdminOverridesPage() {
  useDocumentTitle('Record Overrides — CampusOne');
  const toast = useToast();

  const [targetType, setTargetType] = useState('fine');
  const [targetId, setTargetId] = useState('');
  const [newValue, setNewValue] = useState('waived');
  const [reason, setReason] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [recentOverrides, setRecentOverrides] = useState([]);
  const [sampleFines, setSampleFines] = useState([]);
  const [sampleFees, setSampleFees] = useState([]);
  const [sampleForms, setSampleForms] = useState([]);

  const loadContext = () => {
    Promise.all([
      authorityAdminService.listAuditLogs({ action: 'RECORD_OVERRIDE', limit: 15 }),
      financeService.listFines(),
      financeService.listFees(),
      financeService.listExamForms(),
    ]).then(([logsRes, fineRes, feeRes, formList]) => {
      setRecentOverrides(logsRes?.data?.logs ?? []);
      setSampleFines(fineRes?.fines ?? []);
      setSampleFees(feeRes?.fees ?? []);
      setSampleForms(formList ?? []);
    });
  };

  useEffect(() => {
    let active = true;
    Promise.all([
      authorityAdminService.listAuditLogs({ action: 'RECORD_OVERRIDE', limit: 15 }),
      financeService.listFines(),
      financeService.listFees(),
      financeService.listExamForms(),
    ]).then(([logsRes, fineRes, feeRes, formList]) => {
      if (!active) return;
      setRecentOverrides(logsRes?.data?.logs ?? []);
      setSampleFines(fineRes?.fines ?? []);
      setSampleFees(feeRes?.fees ?? []);
      setSampleForms(formList ?? []);
    });
    return () => {
      active = false;
    };
  }, []);

  const handleTypeChange = (next) => {
    setTargetType(next);
    setTargetId('');
    setNewValue(next === 'result' ? '0' : VALUE_OPTIONS[next]?.[0] ?? '');
  };

  const handleOverride = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await authorityAdminService.executeRecordOverride({
        target_type: targetType,
        target_id: targetId.trim(),
        new_value: targetType === 'result' ? Number(newValue) : newValue,
        reason: reason.trim(),
      });
      toast.success(`Override applied (${res.target_type}) · Audit ID ${res.audit_log_id.slice(0, 10)}`);
      setReason('');
      loadContext();
    } catch (err) {
      toast.error(err?.message || 'Override rejected.');
    } finally {
      setSubmitting(false);
    }
  };

  const quickItems =
    targetType === 'fine'
      ? sampleFines.map((x) => ({ id: x.id, label: `${x.student?.roll_no} · ₹${x.amount} (${x.status})` }))
      : targetType === 'fee'
        ? sampleFees.map((x) => ({ id: x.id, label: `${x.student?.roll_no} · Sem ${x.semester} (${x.status})` }))
        : targetType === 'exam_form'
          ? sampleForms.map((x) => ({ id: x.id, label: `${x.student?.roll_no} · Sem ${x.semester} (${x.status})` }))
          : [];

  return (
    <div>
      <PageHeader
        eyebrow="System Administrator"
        title="Audited Record Overrides"
        description="Execute privileged corrections across attendance, fees, fines, exam forms, or exam marks. Every override requires an explicit reason and writes an immutable before/after snapshot to AuditLog."
      />

      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="p-5">
          <h2 className="mb-3 flex items-center gap-2 text-[15px] font-semibold text-stone-900">
            <Wrench className="h-4 w-4 text-indigo-600" />
            Execute Override
          </h2>
          <form onSubmit={handleOverride} className="space-y-4">
            <Field label="Target Entity Type">
              <Select value={targetType} onChange={(e) => handleTypeChange(e.target.value)}>
                <option value="fine">Fine Status</option>
                <option value="fee">Fee Ledger Status</option>
                <option value="exam_form">Exam Form Status</option>
                <option value="attendance">Attendance Status</option>
                <option value="result">Exam Result Marks</option>
              </Select>
            </Field>

            {quickItems.length > 0 && (
              <Field label="Quick-Pick Existing Record">
                <Select value={targetId} onChange={(e) => setTargetId(e.target.value)}>
                  <option value="">Select record…</option>
                  {quickItems.map((it) => (
                    <option key={it.id} value={it.id}>
                      {it.label}
                    </option>
                  ))}
                </Select>
              </Field>
            )}

            <Field label="Target Record ID">
              <Input
                required
                placeholder="Paste record CUID…"
                value={targetId}
                onChange={(e) => setTargetId(e.target.value)}
              />
            </Field>

            <Field label={targetType === 'result' ? 'New Marks Value' : 'New Status Value'}>
              {targetType === 'result' ? (
                <Input
                  type="number"
                  min="0"
                  step="0.5"
                  required
                  value={newValue}
                  onChange={(e) => setNewValue(e.target.value)}
                />
              ) : (
                <Select value={newValue} onChange={(e) => setNewValue(e.target.value)}>
                  {(VALUE_OPTIONS[targetType] ?? []).map((opt) => (
                    <option key={opt} value={opt}>
                      {opt}
                    </option>
                  ))}
                </Select>
              )}
            </Field>

            <Field label="Mandatory Audit Justification">
              <Input
                required
                minLength={5}
                placeholder="Reference ticket / registrar approval…"
                value={reason}
                onChange={(e) => setReason(e.target.value)}
              />
            </Field>

            <Button type="submit" variant="danger" className="w-full" isLoading={submitting}>
              <ShieldAlert className="mr-1.5 h-4 w-4" />
              Apply Audited Override
            </Button>
          </form>
        </Card>

        <Card className="overflow-hidden lg:col-span-2">
          <div className="border-b border-stone-200 px-5 py-3.5">
            <h2 className="text-[14.5px] font-semibold text-stone-900">
              Recent Record Overrides ({recentOverrides.length})
            </h2>
          </div>
          <div className="divide-y divide-stone-100">
            {recentOverrides.length === 0 ? (
              <p className="p-8 text-center text-[13px] text-stone-500">
                No administrative record overrides logged yet.
              </p>
            ) : (
              recentOverrides.map((entry) => (
                <div key={entry.id} className="p-4 text-[12.5px]">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Badge variant="danger">RECORD_OVERRIDE</Badge>
                      <span className="font-semibold text-stone-900">
                        {entry.target_type}:{entry.target_id?.slice(0, 12)}
                      </span>
                    </div>
                    <span className="text-[11.5px] text-stone-500">
                      {new Date(entry.created_at).toLocaleString()} · {entry.actor?.name}
                    </span>
                  </div>
                  <p className="mt-1.5 text-stone-700">
                    <strong>Reason:</strong> {entry.details_json?.reason}
                  </p>
                  <p className="mt-1 font-mono text-[11px] text-stone-500">
                    Before: {JSON.stringify(entry.details_json?.before)} → After:{' '}
                    {JSON.stringify(entry.details_json?.after)}
                  </p>
                </div>
              ))
            )}
          </div>
        </Card>
      </div>
    </div>
  );
}
