import { useEffect, useState } from 'react';
import { Award } from 'lucide-react';

import { PageHeader } from '../../components/layout/PageHeader.jsx';
import { Badge } from '../../components/ui/Badge.jsx';
import { Card } from '../../components/ui/Card.jsx';
import { Skeleton } from '../../components/ui/Skeleton.jsx';
import { useDocumentTitle } from '../../hooks/useDocumentTitle.js';
import { assessmentService } from '../../services/assessmentService.js';

export default function StudentResultsPage() {
  useDocumentTitle('Results & Marks — CampusOne');
  const [loading, setLoading] = useState(true);
  const [results, setResults] = useState([]);

  useEffect(() => {
    let active = true;
    assessmentService
      .listMarks()
      .then((rows) => {
        if (active) setResults(rows);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  return (
    <div>
      <PageHeader
        eyebrow="Student Portal"
        title="Examination Results & Marks"
        description="Published class tests, assignments, sessional exams, and end-semester grades."
      />

      {loading ? (
        <Skeleton className="h-56 w-full" />
      ) : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-[13px]">
              <thead className="border-b border-stone-200 bg-stone-50/70 text-[11.5px] font-semibold uppercase text-stone-500">
                <tr>
                  <th className="px-4 py-3">Course</th>
                  <th className="px-4 py-3">Exam</th>
                  <th className="px-4 py-3">Type</th>
                  <th className="px-4 py-3">Score</th>
                  <th className="px-4 py-3">Percentage</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {results.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="px-4 py-10 text-center text-stone-500">
                      <Award className="mx-auto mb-2 h-6 w-6 text-stone-400" />
                      No exam results published yet.
                    </td>
                  </tr>
                ) : (
                  results.map((r) => (
                    <tr key={r.id}>
                      <td className="px-4 py-3 font-semibold text-stone-900">
                        {r.exam?.course?.code}{' '}
                        <span className="font-normal text-stone-500">{r.exam?.course?.name}</span>
                      </td>
                      <td className="px-4 py-3 text-stone-800">{r.exam?.title}</td>
                      <td className="px-4 py-3">
                        <Badge variant="neutral">{r.exam?.type}</Badge>
                      </td>
                      <td className="px-4 py-3 font-semibold text-stone-900">
                        {r.marks_obtained} / {r.exam?.max_marks}
                      </td>
                      <td className="px-4 py-3">
                        <Badge variant={r.percentage >= 40 ? 'success' : 'danger'}>
                          {r.percentage}%
                        </Badge>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </Card>
      )}
    </div>
  );
}
