import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { AlertTriangle, CheckCircle2, Clock, Maximize2, Send, ShieldAlert } from 'lucide-react';

import { Badge } from '../../components/ui/Badge.jsx';
import { Button } from '../../components/ui/Button.jsx';
import { Card } from '../../components/ui/Card.jsx';
import { Skeleton } from '../../components/ui/Skeleton.jsx';
import { useToast } from '../../context/toastContext.js';
import { useDocumentTitle } from '../../hooks/useDocumentTitle.js';
import { paths } from '../../routes/paths.js';
import { assessmentService } from '../../services/assessmentService.js';

export default function AssessmentRunnerPage() {
  useDocumentTitle('Proctored Assessment — CampusOne');
  const { id } = useParams();
  const toast = useToast();

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [session, setSession] = useState(null);
  const [answers, setAnswers] = useState({});
  const [strikes, setStrikes] = useState(0);
  const [secondsLeft, setSecondsLeft] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [finished, setFinished] = useState(null);

  const answersRef = useRef(answers);
  const finishedRef = useRef(false);
  const lastFlagTimeRef = useRef(0);

  useEffect(() => {
    answersRef.current = answers;
  }, [answers]);

  useEffect(() => {
    let active = true;
    assessmentService
      .startAssessment(id)
      .then((data) => {
        if (!active) return;
        setSession(data);
        setAnswers(data.attempt?.answers_json ?? {});
        setStrikes(data.attempt?.strikes ?? 0);
        const serverNow = new Date(data.server_now).getTime();
        const expiresAt = new Date(data.attempt.expires_at).getTime();
        setSecondsLeft(Math.max(0, Math.floor((expiresAt - serverNow) / 1000)));
      })
      .catch((err) => {
        if (active) setError(err?.message || 'Unable to launch assessment.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [id]);

  const handleSubmit = useCallback(async () => {
    if (finishedRef.current) return;
    finishedRef.current = true;
    setSubmitting(true);
    try {
      const res = await assessmentService.submitAssessment(id, answersRef.current);
      setFinished({
        auto: res.attempt?.auto_submitted,
        score: res.attempt?.score,
        status: res.attempt?.status,
        maxTotal: res.grading?.maxTotalScore,
      });
      if (document.fullscreenElement) {
        document.exitFullscreen?.().catch(() => {});
      }
      toast.success('Assessment submitted securely.');
    } catch (err) {
      finishedRef.current = false;
      toast.error(err?.message || 'Submission failed.');
    } finally {
      setSubmitting(false);
    }
  }, [id, toast]);

  const reportViolation = useCallback(
    async (type, details) => {
      if (finishedRef.current || !session) return;
      const now = Date.now();
      if (now - lastFlagTimeRef.current < 1500) return;
      lastFlagTimeRef.current = now;

      try {
        const res = await assessmentService.flagEvent(id, {
          type,
          details,
          answers: answersRef.current,
        });
        setStrikes(res.strikes);
        if (res.auto_submitted) {
          finishedRef.current = true;
          setFinished({
            auto: true,
            score: res.attempt?.score,
            status: 'auto_submitted',
            reason: `Strike limit (${res.strike_limit}) exceeded due to ${type}.`,
          });
          toast.error('Maximum proctoring strikes reached — exam auto-submitted.');
        } else {
          toast.warning(
            `Proctoring warning (${res.strikes}/${res.strike_limit}): ${type.replace('_', ' ')} detected.`,
          );
        }
      } catch {
        // ignore network hiccup on violation report
      }
    },
    [id, session, toast],
  );

  // Server-anchored countdown timer
  useEffect(() => {
    if (!session || finished) return undefined;
    const interval = setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          clearInterval(interval);
          handleSubmit();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(interval);
  }, [session, finished, handleSubmit]);

  // Anti-cheat listeners (tab switch, window blur, fullscreen exit, copy/paste, context menu, devtools keys)
  useEffect(() => {
    if (!session || finished) return undefined;

    const onVisibility = () => {
      if (document.hidden) reportViolation('tab_switch', 'Browser tab hidden');
    };
    const onBlur = () => {
      reportViolation('window_blur', 'Browser window lost focus');
    };
    const onFullscreen = () => {
      if (!document.fullscreenElement) {
        reportViolation('fullscreen_exit', 'Exited fullscreen exam mode');
      }
    };
    const onCopyPaste = (e) => {
      e.preventDefault();
      reportViolation('copy_paste', `Blocked ${e.type} attempt`);
    };
    const onContextMenu = (e) => {
      e.preventDefault();
      reportViolation('context_menu', 'Blocked right-click menu');
    };
    const onKeyDown = (e) => {
      const key = e.key?.toLowerCase();
      if (
        e.key === 'F12' ||
        ((e.ctrlKey || e.metaKey) && e.shiftKey && ['i', 'j', 'c'].includes(key)) ||
        ((e.ctrlKey || e.metaKey) && ['c', 'v', 'x', 'u'].includes(key))
      ) {
        e.preventDefault();
        reportViolation(e.key === 'F12' || e.shiftKey ? 'devtools_open' : 'copy_paste', `Blocked shortcut ${e.key}`);
      }
    };

    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('blur', onBlur);
    document.addEventListener('fullscreenchange', onFullscreen);
    document.addEventListener('copy', onCopyPaste);
    document.addEventListener('cut', onCopyPaste);
    document.addEventListener('paste', onCopyPaste);
    document.addEventListener('contextmenu', onContextMenu);
    window.addEventListener('keydown', onKeyDown);

    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('blur', onBlur);
      document.removeEventListener('fullscreenchange', onFullscreen);
      document.removeEventListener('copy', onCopyPaste);
      document.removeEventListener('cut', onCopyPaste);
      document.removeEventListener('paste', onCopyPaste);
      document.removeEventListener('contextmenu', onContextMenu);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [session, finished, reportViolation]);

  const enterFullscreen = () => {
    document.documentElement.requestFullscreen?.().catch(() => {});
  };

  const formatClock = (secs) => {
    const m = Math.floor(secs / 60);
    const s = secs % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  if (loading) return <Skeleton className="h-72 w-full" />;

  if (error) {
    return (
      <Card className="mx-auto max-w-xl p-8 text-center">
        <AlertTriangle className="mx-auto mb-3 h-8 w-8 text-amber-600" />
        <h2 className="text-[17px] font-semibold text-stone-900">Assessment unavailable</h2>
        <p className="mt-2 text-[13.5px] text-stone-600">{error}</p>
        <Button as={Link} to={paths.studentAssessments} className="mt-5" variant="secondary">
          Back to assessments
        </Button>
      </Card>
    );
  }

  if (finished) {
    return (
      <Card className="mx-auto max-w-xl p-8 text-center">
        <CheckCircle2 className="mx-auto mb-3 h-10 w-10 text-emerald-600" />
        <h2 className="text-[19px] font-bold text-stone-900">
          {finished.auto ? 'Assessment Auto-Submitted' : 'Assessment Submitted'}
        </h2>
        <p className="mt-2 text-[13.5px] text-stone-600">
          {finished.reason ||
            'Your responses have been recorded and objective answers graded automatically.'}
        </p>
        <div className="mt-5 flex justify-center gap-3">
          <Badge variant="primary">Objective / Total Score: {finished.score ?? 0}</Badge>
          <Badge variant={finished.auto ? 'danger' : 'success'}>{finished.status}</Badge>
        </div>
        <Button as={Link} to={paths.studentAssessments} className="mt-6">
          Return to assessments
        </Button>
      </Card>
    );
  }

  const strikeLimit = session?.assessment?.strike_limit ?? 3;

  return (
    <div className="select-none space-y-5">
      {/* Sticky Proctoring HUD */}
      <Card className="sticky top-2 z-20 flex flex-wrap items-center justify-between gap-3 border-indigo-200 bg-white/95 p-4 shadow-sm backdrop-blur">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-wider text-indigo-600">
            Proctored Session · {session.assessment.course?.code}
          </p>
          <h1 className="text-[16px] font-bold text-stone-900">{session.assessment.title}</h1>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Badge variant={secondsLeft <= 120 ? 'danger' : 'primary'}>
            <Clock className="mr-1 h-3.5 w-3.5" />
            {formatClock(secondsLeft)}
          </Badge>
          <Badge variant={strikes >= strikeLimit - 1 ? 'danger' : strikes > 0 ? 'warning' : 'success'}>
            <ShieldAlert className="mr-1 h-3.5 w-3.5" />
            Strikes {strikes}/{strikeLimit}
          </Badge>
          <Button size="sm" variant="secondary" onClick={enterFullscreen}>
            <Maximize2 className="mr-1.5 h-3.5 w-3.5" />
            Fullscreen
          </Button>
          <Button size="sm" onClick={handleSubmit} isLoading={submitting}>
            <Send className="mr-1.5 h-3.5 w-3.5" />
            Submit exam
          </Button>
        </div>
      </Card>

      <div className="space-y-4">
        {(session.questions ?? []).map((q, index) => (
          <Card key={q.id} className="p-5">
            <div className="mb-3 flex items-center justify-between gap-2">
              <span className="text-[12px] font-semibold uppercase tracking-wide text-stone-500">
                Question {index + 1} · {q.type === 'mcq' ? 'Objective MCQ' : 'Subjective'}
              </span>
              <Badge variant="neutral">{q.marks} marks</Badge>
            </div>
            <p className="text-[14.5px] font-medium text-stone-900">{q.prompt}</p>

            {q.type === 'mcq' ? (
              <div className="mt-4 space-y-2">
                {(q.options ?? []).map((opt) => {
                  const selected = answers[q.id] === opt;
                  return (
                    <label
                      key={opt}
                      className={`flex cursor-pointer items-center gap-3 rounded-xl border px-4 py-3 text-[13.5px] transition ${
                        selected
                          ? 'border-indigo-500 bg-indigo-50/70 font-semibold text-indigo-950'
                          : 'border-stone-200 hover:bg-stone-50'
                      }`}
                    >
                      <input
                        type="radio"
                        name={`q-${q.id}`}
                        checked={selected}
                        onChange={() => setAnswers((prev) => ({ ...prev, [q.id]: opt }))}
                        className="h-4 w-4 text-indigo-600"
                      />
                      <span>{opt}</span>
                    </label>
                  );
                })}
              </div>
            ) : (
              <textarea
                rows={4}
                value={answers[q.id] ?? ''}
                onChange={(e) => setAnswers((prev) => ({ ...prev, [q.id]: e.target.value }))}
                placeholder="Type your response here (copy/paste disabled)…"
                className="mt-4 w-full rounded-xl border border-stone-300 bg-white p-3 text-[13.5px] text-stone-900 focus:border-indigo-500 focus:outline-none"
              />
            )}
          </Card>
        ))}
      </div>
    </div>
  );
}
