import { useCallback, useEffect, useState } from 'react';
import { CheckCircle2, CreditCard, FileText, Receipt } from 'lucide-react';

import { Badge } from '../../components/ui/Badge.jsx';
import { Button } from '../../components/ui/Button.jsx';
import { Card } from '../../components/ui/Card.jsx';
import { PageHeader } from '../../components/layout/PageHeader.jsx';
import { Skeleton } from '../../components/ui/Skeleton.jsx';
import { StatCard } from '../../components/ui/StatCard.jsx';
import { useToast } from '../../context/toastContext.js';
import { useDocumentTitle } from '../../hooks/useDocumentTitle.js';
import { financeService } from '../../services/financeService.js';

const feeVariant = (status) => {
  if (status === 'paid') return 'success';
  if (status === 'overdue') return 'danger';
  if (status === 'partial') return 'warning';
  return 'neutral';
};

export default function StudentFeesPage() {
  useDocumentTitle('Fees & Exam Forms — CampusOne');
  const toast = useToast();
  const [loading, setLoading] = useState(true);
  const [feesData, setFeesData] = useState({ fees: [], summary: {} });
  const [examForms, setExamForms] = useState([]);
  const [submittingForm, setSubmittingForm] = useState(false);

  const load = useCallback(async () => {
    try {
      const [feeRes, forms] = await Promise.all([
        financeService.listFees(),
        financeService.listExamForms(),
      ]);
      setFeesData(feeRes ?? { fees: [], summary: {} });
      setExamForms(forms ?? []);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    Promise.all([financeService.listFees(), financeService.listExamForms()])
      .then(([feeRes, forms]) => {
        if (!active) return;
        setFeesData(feeRes ?? { fees: [], summary: {} });
        setExamForms(forms ?? []);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const handleSubmitExamForm = async () => {
    setSubmittingForm(true);
    try {
      const nextSem = examForms.length > 0 ? Math.min(8, examForms[0].semester + 1) : 5;
      await financeService.submitExamForm({ semester: nextSem, academic_year: '2026-27' });
      toast.success(`Semester ${nextSem} examination form submitted for review.`);
      load();
    } catch (err) {
      toast.error(err?.message || 'Unable to submit exam form.');
    } finally {
      setSubmittingForm(false);
    }
  };

  return (
    <div>
      <PageHeader
        eyebrow="Student Portal"
        title="Fees, Payments & Exam Forms"
        description="View semester fee breakdowns, verified payment receipts, and examination form status."
      />

      {loading ? (
        <Skeleton className="h-64 w-full" />
      ) : (
        <>
          <div className="mb-6 grid gap-4 sm:grid-cols-3">
            <StatCard
              label="Total billed"
              value={`₹${(feesData.summary?.totalAmount ?? 0).toLocaleString('en-IN')}`}
              icon={CreditCard}
              tone="primary"
            />
            <StatCard
              label="Total paid"
              value={`₹${(feesData.summary?.paidAmount ?? 0).toLocaleString('en-IN')}`}
              icon={CheckCircle2}
              tone="success"
            />
            <StatCard
              label="Pending balance"
              value={`₹${(feesData.summary?.pendingAmount ?? 0).toLocaleString('en-IN')}`}
              icon={Receipt}
              tone={(feesData.summary?.pendingAmount ?? 0) > 0 ? 'warning' : 'success'}
            />
          </div>

          <div className="mb-6 space-y-4">
            {(feesData.fees ?? []).map((fee) => (
              <Card key={fee.id} className="p-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="text-[15px] font-semibold text-stone-900">{fee.label}</h3>
                      <Badge variant={feeVariant(fee.status)}>{fee.status}</Badge>
                    </div>
                    <p className="mt-1 text-[12.5px] text-stone-500">
                      Due date:{' '}
                      {new Date(fee.due_date).toLocaleDateString('en-IN', { dateStyle: 'medium' })}
                    </p>
                  </div>
                  <div className="text-right text-[13px]">
                    <p className="font-semibold text-stone-900">
                      Paid ₹{fee.paid_amount.toLocaleString('en-IN')} / ₹
                      {fee.total_amount.toLocaleString('en-IN')}
                    </p>
                    <p className="text-stone-500">
                      Balance: ₹{fee.pending_amount.toLocaleString('en-IN')}
                    </p>
                  </div>
                </div>

                {(fee.payments ?? []).length > 0 ? (
                  <div className="mt-4 overflow-x-auto rounded-lg border border-stone-200/80">
                    <table className="w-full text-left text-[12.5px]">
                      <thead className="bg-stone-50 text-[11px] uppercase text-stone-500">
                        <tr>
                          <th className="px-3 py-2">Receipt / Ref</th>
                          <th className="px-3 py-2">Method</th>
                          <th className="px-3 py-2">Date</th>
                          <th className="px-3 py-2 text-right">Amount</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-stone-100">
                        {fee.payments.map((p) => (
                          <tr key={p.id}>
                            <td className="px-3 py-2 font-mono text-stone-700">
                              {p.reference_no || p.id.slice(0, 8)}
                            </td>
                            <td className="px-3 py-2 text-stone-600">{p.method}</td>
                            <td className="px-3 py-2 text-stone-600">
                              {new Date(p.paid_at).toLocaleDateString('en-IN', {
                                dateStyle: 'medium',
                              })}
                            </td>
                            <td className="px-3 py-2 text-right font-semibold text-emerald-700">
                              ₹{p.amount.toLocaleString('en-IN')}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : null}
              </Card>
            ))}
          </div>

          <Card className="p-5">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <FileText className="h-4 w-4 text-indigo-600" />
                <h2 className="text-[15px] font-semibold text-stone-900">Examination forms</h2>
              </div>
              <Button size="sm" onClick={handleSubmitExamForm} isLoading={submittingForm}>
                Submit new semester form
              </Button>
            </div>
            {examForms.length === 0 ? (
              <p className="text-[13px] text-stone-500">No examination forms submitted yet.</p>
            ) : (
              <div className="space-y-2">
                {examForms.map((form) => (
                  <div
                    key={form.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-stone-200/80 px-4 py-3 text-[13px]"
                  >
                    <div>
                      <span className="font-semibold text-stone-900">
                        Semester {form.semester} ({form.academic_year})
                      </span>
                      <span className="ml-2 text-stone-500">
                        Submitted{' '}
                        {new Date(form.submitted_at).toLocaleDateString('en-IN', {
                          dateStyle: 'medium',
                        })}
                      </span>
                      {form.remarks ? (
                        <p className="mt-0.5 text-[12px] text-stone-500">Remarks: {form.remarks}</p>
                      ) : null}
                    </div>
                    <Badge
                      variant={
                        form.status === 'approved'
                          ? 'success'
                          : form.status === 'rejected'
                            ? 'danger'
                            : 'warning'
                      }
                    >
                      {form.status}
                    </Badge>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </>
      )}
    </div>
  );
}
