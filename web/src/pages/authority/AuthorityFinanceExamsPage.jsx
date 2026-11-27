import { useCallback, useEffect, useState } from 'react';
import { Check, Plus, X } from 'lucide-react';

import { PageHeader } from '../../components/layout/PageHeader.jsx';
import { Badge } from '../../components/ui/Badge.jsx';
import { Button } from '../../components/ui/Button.jsx';
import { Card } from '../../components/ui/Card.jsx';
import { Field, Input, Select } from '../../components/ui/Field.jsx';
import { Modal } from '../../components/ui/Modal.jsx';
import { SegmentedControl } from '../../components/ui/SegmentedControl.jsx';
import { Skeleton } from '../../components/ui/Skeleton.jsx';
import { useToast } from '../../context/toastContext.js';
import { useDocumentTitle } from '../../hooks/useDocumentTitle.js';
import { academicService } from '../../services/academicService.js';
import { financeService } from '../../services/financeService.js';

export default function AuthorityFinanceExamsPage() {
  useDocumentTitle('Fees, Fines & Exam Forms — CampusOne');
  const toast = useToast();

  const [tab, setTab] = useState('exam_forms');
  const [loading, setLoading] = useState(true);
  const [fees, setFees] = useState([]);
  const [fines, setFines] = useState([]);
  const [examForms, setExamForms] = useState([]);
  const [students, setStudents] = useState([]);

  const [fineOpen, setFineOpen] = useState(false);
  const [fineForm, setFineForm] = useState({ student_id: '', amount: '500', reason: '' });
  const [saving, setSaving] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [feeRes, fineRes, forms, stuList] = await Promise.all([
        financeService.listFees(),
        financeService.listFines(),
        financeService.listExamForms(),
        academicService.listStudents(),
      ]);
      setFees(feeRes?.fees ?? []);
      setFines(fineRes?.fines ?? []);
      setExamForms(forms);
      setStudents(stuList);
      if (stuList.length > 0) {
        setFineForm((prev) => ({ ...prev, student_id: prev.student_id || stuList[0].id }));
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    Promise.all([
      financeService.listFees(),
      financeService.listFines(),
      financeService.listExamForms(),
      academicService.listStudents(),
    ])
      .then(([feeRes, fineRes, forms, stuList]) => {
        if (!active) return;
        setFees(feeRes?.fees ?? []);
        setFines(fineRes?.fines ?? []);
        setExamForms(forms);
        setStudents(stuList);
        if (stuList.length > 0) {
          setFineForm((prev) => ({ ...prev, student_id: prev.student_id || stuList[0].id }));
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const handleReviewExamForm = async (id, status) => {
    try {
      await financeService.reviewExamForm(id, {
        status,
        remarks: status === 'approved' ? 'Verified and approved by authority.' : 'Pending fee/attendance clearance.',
      });
      toast.success(`Exam form ${status}.`);
      loadData();
    } catch (err) {
      toast.error(err?.message || 'Unable to review exam form.');
    }
  };

  const handleImposeFine = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await financeService.createFine({
        student_id: fineForm.student_id,
        amount: Number(fineForm.amount),
        reason: fineForm.reason,
      });
      toast.success('Fine imposed and student notified.');
      setFineOpen(false);
      setFineForm((prev) => ({ ...prev, reason: '' }));
      loadData();
    } catch (err) {
      toast.error(err?.message || 'Unable to impose fine.');
    } finally {
      setSaving(false);
    }
  };

  const handleFineStatus = async (id, status) => {
    try {
      await financeService.updateFine(id, { status });
      toast.success(`Fine marked as ${status}.`);
      loadData();
    } catch (err) {
      toast.error(err?.message || 'Update failed.');
    }
  };

  return (
    <div>
      <PageHeader
        eyebrow="Higher Authority"
        title="Fees, Fines & Exam Form Approvals"
        description="Review student examination eligibility forms, monitor tuition ledgers, and impose or waive campus fines."
        actions={
          <Button size="sm" onClick={() => setFineOpen(true)}>
            <Plus className="mr-1.5 h-4 w-4" />
            Impose fine
          </Button>
        }
      />

      <div className="mb-5">
        <SegmentedControl
          value={tab}
          onChange={setTab}
          options={[
            { value: 'exam_forms', label: `Exam forms (${examForms.length})` },
            { value: 'fines', label: `Fines (${fines.length})` },
            { value: 'fees', label: `Fees ledger (${fees.length})` },
          ]}
        />
      </div>

      {loading ? (
        <Skeleton className="h-60 w-full" />
      ) : tab === 'exam_forms' ? (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-[13px]">
              <thead className="border-b border-stone-200 bg-stone-50/70 text-[11.5px] font-semibold uppercase text-stone-500">
                <tr>
                  <th className="px-4 py-3">Student</th>
                  <th className="px-4 py-3">Dept</th>
                  <th className="px-4 py-3">Semester / Year</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {examForms.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="px-4 py-8 text-center text-stone-500">
                      No exam forms submitted in your department scope.
                    </td>
                  </tr>
                ) : (
                  examForms.map((ef) => (
                    <tr key={ef.id}>
                      <td className="px-4 py-3">
                        <p className="font-semibold text-stone-900">{ef.student?.name}</p>
                        <p className="text-[11.5px] text-stone-500">{ef.student?.roll_no}</p>
                      </td>
                      <td className="px-4 py-3">{ef.student?.department}</td>
                      <td className="px-4 py-3">
                        Sem {ef.semester} · {ef.academic_year}
                      </td>
                      <td className="px-4 py-3">
                        <Badge
                          variant={
                            ef.status === 'approved'
                              ? 'success'
                              : ef.status === 'rejected'
                                ? 'danger'
                                : 'warning'
                          }
                        >
                          {ef.status}
                        </Badge>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex gap-1.5">
                          <Button
                            size="sm"
                            variant="secondary"
                            onClick={() => handleReviewExamForm(ef.id, 'approved')}
                          >
                            <Check className="mr-1 h-3.5 w-3.5" />
                            Approve
                          </Button>
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => handleReviewExamForm(ef.id, 'rejected')}
                          >
                            <X className="mr-1 h-3.5 w-3.5" />
                            Reject
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </Card>
      ) : tab === 'fines' ? (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-[13px]">
              <thead className="border-b border-stone-200 bg-stone-50/70 text-[11.5px] font-semibold uppercase text-stone-500">
                <tr>
                  <th className="px-4 py-3">Student</th>
                  <th className="px-4 py-3">Reason</th>
                  <th className="px-4 py-3">Amount</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {fines.map((fi) => (
                  <tr key={fi.id}>
                    <td className="px-4 py-3">
                      <p className="font-semibold text-stone-900">{fi.student?.name}</p>
                      <p className="text-[11.5px] text-stone-500">{fi.student?.roll_no}</p>
                    </td>
                    <td className="px-4 py-3 text-stone-700">{fi.reason}</td>
                    <td className="px-4 py-3 font-semibold text-stone-900">
                      ₹{Number(fi.amount).toLocaleString('en-IN')}
                    </td>
                    <td className="px-4 py-3">
                      <Badge
                        variant={
                          fi.status === 'paid'
                            ? 'success'
                            : fi.status === 'waived'
                              ? 'neutral'
                              : 'danger'
                        }
                      >
                        {fi.status}
                      </Badge>
                    </td>
                    <td className="px-4 py-3 text-right">
                      {fi.status === 'unpaid' && (
                        <div className="inline-flex gap-1.5">
                          <Button size="sm" variant="secondary" onClick={() => handleFineStatus(fi.id, 'paid')}>
                            Mark paid
                          </Button>
                          <Button size="sm" variant="ghost" onClick={() => handleFineStatus(fi.id, 'waived')}>
                            Waive
                          </Button>
                        </div>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      ) : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-[13px]">
              <thead className="border-b border-stone-200 bg-stone-50/70 text-[11.5px] font-semibold uppercase text-stone-500">
                <tr>
                  <th className="px-4 py-3">Student</th>
                  <th className="px-4 py-3">Semester</th>
                  <th className="px-4 py-3">Billed</th>
                  <th className="px-4 py-3">Paid</th>
                  <th className="px-4 py-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {fees.map((f) => (
                  <tr key={f.id}>
                    <td className="px-4 py-3">
                      <p className="font-semibold text-stone-900">{f.student?.name}</p>
                      <p className="text-[11.5px] text-stone-500">{f.student?.roll_no}</p>
                    </td>
                    <td className="px-4 py-3">Sem {f.semester}</td>
                    <td className="px-4 py-3">₹{Number(f.total_amount).toLocaleString('en-IN')}</td>
                    <td className="px-4 py-3 font-semibold text-emerald-700">
                      ₹{Number(f.paid_amount).toLocaleString('en-IN')}
                    </td>
                    <td className="px-4 py-3">
                      <Badge
                        variant={
                          f.status === 'paid'
                            ? 'success'
                            : f.status === 'overdue'
                              ? 'danger'
                              : 'warning'
                        }
                      >
                        {f.status}
                      </Badge>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      <Modal open={fineOpen} onClose={() => setFineOpen(false)} title="Impose Student Fine">
        <form onSubmit={handleImposeFine} className="space-y-4">
          <Field label="Student">
            <Select
              value={fineForm.student_id}
              onChange={(e) => setFineForm((f) => ({ ...f, student_id: e.target.value }))}
            >
              {students.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.roll_no} — {s.name} ({s.department})
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Amount (INR)">
            <Input
              type="number"
              min="1"
              required
              value={fineForm.amount}
              onChange={(e) => setFineForm((f) => ({ ...f, amount: e.target.value }))}
            />
          </Field>
          <Field label="Reason">
            <Input
              required
              placeholder="Late library book return / lab equipment damage"
              value={fineForm.reason}
              onChange={(e) => setFineForm((f) => ({ ...f, reason: e.target.value }))}
            />
          </Field>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setFineOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" isLoading={saving}>
              Impose fine
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
