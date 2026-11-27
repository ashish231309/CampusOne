import { useCallback, useEffect, useState } from 'react';
import { AlertTriangle, CheckCircle2 } from 'lucide-react';

import { Badge } from '../../components/ui/Badge.jsx';
import { Card } from '../../components/ui/Card.jsx';
import { PageHeader } from '../../components/layout/PageHeader.jsx';
import { Skeleton } from '../../components/ui/Skeleton.jsx';
import { StatCard } from '../../components/ui/StatCard.jsx';
import { useSocket } from '../../context/SocketContext.jsx';
import { useDocumentTitle } from '../../hooks/useDocumentTitle.js';
import { financeService } from '../../services/financeService.js';

export default function StudentFinesPage() {
  useDocumentTitle('Fines — CampusOne');
  const { subscribe } = useSocket();
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState({ fines: [], summary: {} });

  const load = useCallback(async () => {
    try {
      const res = await financeService.listFines();
      setData(res ?? { fines: [], summary: {} });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    financeService
      .listFines()
      .then((res) => {
        if (active) setData(res ?? { fines: [], summary: {} });
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => subscribe('fine:imposed', () => load()), [subscribe, load]);

  return (
    <div>
      <PageHeader
        eyebrow="Student Portal"
        title="Fines & Disciplinary Dues"
        description="Track active, paid, and waived library, laboratory, or administrative fines."
      />

      {loading ? (
        <Skeleton className="h-56 w-full" />
      ) : (
        <>
          <div className="mb-6 grid gap-4 sm:grid-cols-2">
            <StatCard
              label="Total unpaid fines"
              value={`₹${(data.summary?.totalUnpaid ?? 0).toLocaleString('en-IN')}`}
              icon={AlertTriangle}
              tone={(data.summary?.totalUnpaid ?? 0) > 0 ? 'danger' : 'success'}
            />
            <StatCard
              label="Open fine notices"
              value={data.summary?.countUnpaid ?? 0}
              icon={CheckCircle2}
              tone={(data.summary?.countUnpaid ?? 0) > 0 ? 'warning' : 'success'}
            />
          </div>

          <Card className="overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-[13px]">
                <thead className="border-b border-stone-200 bg-stone-50/70 text-[11.5px] font-semibold uppercase tracking-wide text-stone-500">
                  <tr>
                    <th className="px-4 py-3">Date</th>
                    <th className="px-4 py-3">Reason</th>
                    <th className="px-4 py-3">Issued by</th>
                    <th className="px-4 py-3">Amount</th>
                    <th className="px-4 py-3">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-100">
                  {(data.fines ?? []).length === 0 ? (
                    <tr>
                      <td colSpan={5} className="px-4 py-10 text-center text-stone-500">
                        You have no fines on record.
                      </td>
                    </tr>
                  ) : (
                    data.fines.map((fine) => (
                      <tr key={fine.id}>
                        <td className="px-4 py-3 text-stone-600">
                          {new Date(fine.created_at).toLocaleDateString('en-IN', {
                            dateStyle: 'medium',
                          })}
                        </td>
                        <td className="px-4 py-3 font-medium text-stone-900">{fine.reason}</td>
                        <td className="px-4 py-3 text-stone-600">
                          {fine.issuer?.name || 'Administration'}
                        </td>
                        <td className="px-4 py-3 font-semibold text-stone-900">
                          ₹{fine.amount.toLocaleString('en-IN')}
                        </td>
                        <td className="px-4 py-3">
                          <Badge
                            variant={
                              fine.status === 'paid'
                                ? 'success'
                                : fine.status === 'waived'
                                  ? 'neutral'
                                  : 'danger'
                            }
                          >
                            {fine.status}
                          </Badge>
                        </td>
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
