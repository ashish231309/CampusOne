import { useCallback, useEffect, useState } from 'react';
import { Eye, Plus, ShieldAlert } from 'lucide-react';

import { PageHeader } from '../../components/layout/PageHeader.jsx';
import { Badge } from '../../components/ui/Badge.jsx';
import { Button } from '../../components/ui/Button.jsx';
import { Card } from '../../components/ui/Card.jsx';
import { Field, Input, Select } from '../../components/ui/Field.jsx';
import { Modal } from '../../components/ui/Modal.jsx';
import { Skeleton } from '../../components/ui/Skeleton.jsx';
import { useToast } from '../../context/toastContext.js';
import { useDocumentTitle } from '../../hooks/useDocumentTitle.js';
import { academicService } from '../../services/academicService.js';
import { assessmentService } from '../../services/assessmentService.js';

export default function FacultyAssessmentsPage() {
  useDocumentTitle('Proctored Assessments — CampusOne');
  const toast = useToast();

  const [loading, setLoading] = useState(true);
  const [courses, setCourses] = useState([]);
  const [assessments, setAssessments] = useState([]);
  const [createOpen, setCreateOpen] = useState(false);

  const [attemptsView, setAttemptsView] = useState(null);
  const [subjDraft, setSubjDraft] = useState({});

  const [form, setForm] = useState({
    course_id: '',
    title: '',
    duration_min: 15,
    strike_limit: 3,
    randomize: true,
    q1_prompt: 'Which SQL clause filters grouped rows after aggregation?',
    q1_options: 'WHERE, HAVING, ORDER BY, DISTINCT',
    q1_correct: 'HAVING',
    q2_prompt: 'Briefly explain why database transactions require isolation.',
  });

  const load = useCallback(async () => {
    const [courseList, assList] = await Promise.all([
      academicService.listCourses(),
      assessmentService.listAssessments(),
    ]);
    setCourses(courseList);
    setAssessments(assList);
    if (courseList[0]?.id) setForm((f) => ({ ...f, course_id: f.course_id || courseList[0].id }));
    setLoading(false);
  }, []);

  useEffect(() => {
    let active = true;
    Promise.all([academicService.listCourses(), assessmentService.listAssessments()])
      .then(([courseList, assList]) => {
        if (!active) return;
        setCourses(courseList);
        setAssessments(assList);
        if (courseList[0]?.id) setForm((f) => ({ ...f, course_id: courseList[0].id }));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const handleCreate = async (e) => {
    e.preventDefault();
    const options = form.q1_options
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

    const questionBank = [
      {
        id: 'q1',
        type: 'mcq',
        prompt: form.q1_prompt.trim(),
        options,
        correctOption: form.q1_correct.trim(),
        marks: 5,
      },
      {
        id: 'q2',
        type: 'subjective',
        prompt: form.q2_prompt.trim(),
        marks: 5,
      },
    ];

    try {
      await assessmentService.createAssessment({
        course_id: form.course_id,
        title: form.title,
        duration_min: Number(form.duration_min),
        strike_limit: Number(form.strike_limit),
        randomize: Boolean(form.randomize),
        is_published: true,
        question_bank_json: questionBank,
      });
      toast.success('Proctored assessment published for students.');
      setCreateOpen(false);
      setForm((f) => ({ ...f, title: '' }));
      load();
    } catch (err) {
      toast.error(err?.message || 'Unable to create assessment.');
    }
  };

  const openProctoringLogs = async (assessment) => {
    try {
      const data = await assessmentService.listAttempts(assessment.id);
      setAttemptsView(data);
    } catch (err) {
      toast.error(err?.message || 'Unable to load attempts.');
    }
  };

  const handleGradeSubjective = async (attemptId) => {
    const val = Number(subjDraft[attemptId]);
    if (Number.isNaN(val) || val < 0) {
      toast.error('Enter a valid subjective score.');
      return;
    }
    try {
      await assessmentService.gradeSubjective(attemptId, val);
      toast.success('Subjective score finalized.');
      if (attemptsView?.assessment?.id) {
        const refreshed = await assessmentService.listAttempts(attemptsView.assessment.id);
        setAttemptsView(refreshed);
      }
    } catch (err) {
      toast.error(err?.message || 'Unable to save subjective grade.');
    }
  };

  return (
    <div>
      <PageHeader
        eyebrow="Anti-Cheat Assessment Module"
        title="Online Assessments & Proctoring Logs"
        description="Publish randomized timed assessments, monitor violation strikes, and grade subjective responses."
        actions={
          <Button size="sm" onClick={() => setCreateOpen(true)}>
            <Plus className="mr-1.5 h-4 w-4" />
            Create assessment
          </Button>
        }
      />

      {loading ? (
        <Skeleton className="h-56 w-full" />
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {assessments.map((a) => (
            <Card key={a.id} className="p-5">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <Badge variant="primary">{a.course?.code}</Badge>
                  <h3 className="mt-2 text-[15.5px] font-semibold text-stone-900">{a.title}</h3>
                  <p className="mt-1 text-[12.5px] text-stone-500">
                    {a.duration_min} mins · {a.question_count} questions · {a.total_marks} marks ·
                    Strike limit {a.strike_limit}
                  </p>
                </div>
                <Badge variant="neutral">{a.attempt_count} attempts</Badge>
              </div>

              <div className="mt-4 flex justify-between border-t border-stone-100 pt-3">
                <span className="text-[12px] text-stone-500">
                  {a.randomize ? 'Per-student seed randomization ON' : 'Fixed order'}
                </span>
                <Button size="sm" variant="secondary" onClick={() => openProctoringLogs(a)}>
                  <Eye className="mr-1.5 h-3.5 w-3.5" />
                  Attempts &amp; proctoring logs
                </Button>
              </div>
            </Card>
          ))}
        </div>
      )}

      {/* Create Assessment Modal */}
      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Publish Proctored Assessment"
        description="Creates a randomized assessment with anti-cheat monitoring (fullscreen, tab-switch, copy-paste lock, 3-strike auto-submit)."
      >
        <form onSubmit={handleCreate} className="space-y-3.5">
          <Field label="Course" required>
            <Select
              value={form.course_id}
              onChange={(e) => setForm((f) => ({ ...f, course_id: e.target.value }))}
            >
              {courses.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.code} — {c.name}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Assessment title" required>
            <Input
              required
              placeholder="e.g. Unit 3 Proctored Quiz"
              value={form.title}
              onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
            />
          </Field>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Duration (minutes)" required>
              <Input
                type="number"
                min={2}
                max={180}
                value={form.duration_min}
                onChange={(e) => setForm((f) => ({ ...f, duration_min: e.target.value }))}
              />
            </Field>
            <Field label="Auto-submit strike limit" required>
              <Input
                type="number"
                min={1}
                max={10}
                value={form.strike_limit}
                onChange={(e) => setForm((f) => ({ ...f, strike_limit: e.target.value }))}
              />
            </Field>
          </div>
          <Field label="MCQ Question 1 (5 marks)" required>
            <Input
              required
              value={form.q1_prompt}
              onChange={(e) => setForm((f) => ({ ...f, q1_prompt: e.target.value }))}
            />
          </Field>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="MCQ Options (comma-separated)" required>
              <Input
                required
                value={form.q1_options}
                onChange={(e) => setForm((f) => ({ ...f, q1_options: e.target.value }))}
              />
            </Field>
            <Field label="Exact correct option" required>
              <Input
                required
                value={form.q1_correct}
                onChange={(e) => setForm((f) => ({ ...f, q1_correct: e.target.value }))}
              />
            </Field>
          </div>
          <Field label="Subjective Question 2 (5 marks — manual review)" required>
            <Input
              required
              value={form.q2_prompt}
              onChange={(e) => setForm((f) => ({ ...f, q2_prompt: e.target.value }))}
            />
          </Field>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setCreateOpen(false)}>
              Cancel
            </Button>
            <Button type="submit">Publish assessment</Button>
          </div>
        </form>
      </Modal>

      {/* Proctoring Log & Subjective Grading Modal */}
      <Modal
        open={Boolean(attemptsView)}
        onClose={() => setAttemptsView(null)}
        title={attemptsView ? `Proctoring & Grading — ${attemptsView.assessment.title}` : 'Attempts'}
      >
        {(attemptsView?.attempts ?? []).length === 0 ? (
          <p className="py-8 text-center text-[13px] text-stone-500">
            No student attempts recorded yet.
          </p>
        ) : (
          <div className="max-h-[70vh] space-y-3 overflow-y-auto">
            {attemptsView.attempts.map((att) => {
              const flags = Array.isArray(att.flagged_events_json) ? att.flagged_events_json : [];
              return (
                <div
                  key={att.id}
                  className="rounded-xl border border-stone-200 bg-stone-50/70 p-4 text-[13px]"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="font-semibold text-stone-900">
                        {att.student?.name} ({att.student?.roll_no})
                      </p>
                      <p className="text-[12px] text-stone-500">
                        Score: <strong>{att.score ?? 0}</strong> · Status: {att.status}
                        {att.auto_submitted ? ' · AUTO-SUBMITTED' : ''}
                      </p>
                    </div>
                    <Badge variant={att.strikes >= 3 ? 'danger' : att.strikes > 0 ? 'warning' : 'success'}>
                      <ShieldAlert className="mr-1 h-3 w-3" />
                      {att.strikes} strike(s)
                    </Badge>
                  </div>

                  {flags.length > 0 ? (
                    <div className="mt-2.5 rounded-lg border border-red-200 bg-red-50/70 p-2.5 text-[12px] text-red-900">
                      <p className="font-semibold">Flagged proctoring events:</p>
                      <ul className="mt-1 list-disc pl-4">
                        {flags.map((fl, idx) => (
                          <li key={idx}>
                            <code>{fl.type}</code> at{' '}
                            {new Date(fl.timestamp).toLocaleTimeString('en-IN')}
                            {fl.details ? ` (${fl.details})` : ''}
                          </li>
                        ))}
                      </ul>
                    </div>
                  ) : null}

                  {att.status === 'pending_review' || att.status === 'auto_submitted' ? (
                    <div className="mt-3 flex items-center gap-2 border-t border-stone-200/80 pt-3">
                      <Input
                        type="number"
                        min={0}
                        max={50}
                        step="0.5"
                        placeholder="Subjective marks"
                        className="h-9 w-40"
                        value={subjDraft[att.id] ?? ''}
                        onChange={(e) =>
                          setSubjDraft((prev) => ({ ...prev, [att.id]: e.target.value }))
                        }
                      />
                      <Button size="sm" onClick={() => handleGradeSubjective(att.id)}>
                        Finalize grade
                      </Button>
                    </div>
                  ) : null}
                </div>
              );
            })}
          </div>
        )}
      </Modal>
    </div>
  );
}
