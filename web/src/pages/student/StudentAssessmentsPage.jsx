import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Clock, Play, ShieldCheck } from 'lucide-react';

import { PageHeader } from '../../components/layout/PageHeader.jsx';
import { Badge } from '../../components/ui/Badge.jsx';
import { Button } from '../../components/ui/Button.jsx';
import { Card } from '../../components/ui/Card.jsx';
import { Skeleton } from '../../components/ui/Skeleton.jsx';
import { useDocumentTitle } from '../../hooks/useDocumentTitle.js';
import { assessmentService } from '../../services/assessmentService.js';

export default function StudentAssessmentsPage() {
  useDocumentTitle('Proctored Assessments — CampusOne');
  const [loading, setLoading] = useState(true);
  const [assessments, setAssessments] = useState([]);

  useEffect(() => {
    let active = true;
    assessmentService
      .listAssessments()
      .then((rows) => {
        if (active) setAssessments(rows);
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
        eyebrow="Anti-Cheat Assessment Module"
        title="Online Proctored Assessments"
        description="Timed quizzes & exams with fullscreen monitoring, randomized question order, and automatic objective grading."
      />

      {loading ? (
        <Skeleton className="h-56 w-full" />
      ) : assessments.length === 0 ? (
        <Card className="p-10 text-center text-stone-500">
          No published assessments available for your department right now.
        </Card>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {assessments.map((a) => {
            const attempt = a.my_attempt;
            const completed = attempt && attempt.status !== 'in_progress';
            return (
              <Card key={a.id} className="flex flex-col justify-between p-5">
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <Badge variant="primary">{a.course?.code}</Badge>
                    {completed ? (
                      <Badge variant={attempt.auto_submitted ? 'danger' : 'success'}>
                        {attempt.status} · Score {attempt.score ?? 0}/{a.total_marks}
                      </Badge>
                    ) : attempt ? (
                      <Badge variant="warning">In progress</Badge>
                    ) : (
                      <Badge variant="neutral">Not started</Badge>
                    )}
                  </div>
                  <h3 className="mt-2.5 text-[15.5px] font-semibold text-stone-900">{a.title}</h3>
                  <p className="mt-1 flex items-center gap-3 text-[12.5px] text-stone-500">
                    <span className="inline-flex items-center gap-1">
                      <Clock className="h-3.5 w-3.5" />
                      {a.duration_min} mins
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <ShieldCheck className="h-3.5 w-3.5" />
                      Max {a.strike_limit} strikes
                    </span>
                    <span>{a.question_count} questions</span>
                  </p>
                </div>

                <div className="mt-4 flex items-center justify-between border-t border-stone-100 pt-3">
                  <span className="text-[12px] text-stone-500">
                    Faculty: {a.faculty?.user?.name || 'Department Faculty'}
                  </span>
                  {!completed ? (
                    <Button as={Link} to={`/student/assessments/${a.id}/take`} size="sm">
                      <Play className="mr-1.5 h-3.5 w-3.5" />
                      {attempt ? 'Resume exam' : 'Start proctored exam'}
                    </Button>
                  ) : (
                    <span className="text-[12px] font-medium text-stone-500">
                      Strikes logged: {attempt.strikes}
                    </span>
                  )}
                </div>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
