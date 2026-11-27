import { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { CheckCircle2, Fingerprint, RefreshCw, Save } from 'lucide-react';

import { PageHeader } from '../../components/layout/PageHeader.jsx';
import { Badge } from '../../components/ui/Badge.jsx';
import { Button } from '../../components/ui/Button.jsx';
import { Card } from '../../components/ui/Card.jsx';
import { Field, Input, Select } from '../../components/ui/Field.jsx';
import { Skeleton } from '../../components/ui/Skeleton.jsx';
import { useSocket } from '../../context/SocketContext.jsx';
import { useToast } from '../../context/toastContext.js';
import { useDocumentTitle } from '../../hooks/useDocumentTitle.js';
import { academicService } from '../../services/academicService.js';
import { attendanceService } from '../../services/attendanceService.js';

export default function FacultyAttendancePage() {
  useDocumentTitle('Lecture Attendance Roster — CampusOne');
  const [searchParams] = useSearchParams();
  const { subscribe } = useSocket();
  const toast = useToast();

  const [courses, setCourses] = useState([]);
  const [courseId, setCourseId] = useState(searchParams.get('course_id') ?? '');
  const [section, setSection] = useState(searchParams.get('section') ?? 'A');
  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10));

  const [loading, setLoading] = useState(true);
  const [roster, setRoster] = useState([]);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let active = true;
    academicService
      .listCourses()
      .then((list) => {
        if (!active) return;
        setCourses(list);
        if (!courseId && list[0]?.id) {
          setCourseId(list[0].id);
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [courseId]);

  const fetchRoster = useCallback(async () => {
    if (!courseId) return;
    try {
      const data = await attendanceService.getRoster({
        course_id: courseId,
        ...(section ? { section } : {}),
        date,
      });
      setRoster(data?.roster ?? []);
    } catch (err) {
      toast.error(err?.message || 'Unable to load lecture roster.');
    }
  }, [courseId, section, date, toast]);

  useEffect(() => {
    if (!courseId) return undefined;
    let active = true;
    attendanceService
      .getRoster({
        course_id: courseId,
        ...(section ? { section } : {}),
        date,
      })
      .then((data) => {
        if (active) setRoster(data?.roster ?? []);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [courseId, section, date]);

  useEffect(
    () =>
      subscribe('attendance:biometric_punch', (payload) => {
        if (payload.course_id === courseId) {
          fetchRoster();
        }
      }),
    [subscribe, courseId, fetchRoster],
  );

  const setStudentStatus = (studentId, nextStatus) => {
    setRoster((prev) =>
      prev.map((row) => (row.student_id === studentId ? { ...row, status: nextStatus } : row)),
    );
  };

  const markAll = (status) => {
    setRoster((prev) => prev.map((row) => ({ ...row, status })));
  };

  const handleSubmit = async () => {
    if (!courseId || roster.length === 0) return;
    setSaving(true);
    try {
      await attendanceService.markManual({
        course_id: courseId,
        date,
        entries: roster.map((r) => ({ student_id: r.student_id, status: r.status })),
      });
      toast.success(`Saved lecture attendance for ${roster.length} students.`);
      fetchRoster();
    } catch (err) {
      toast.error(err?.message || 'Failed to save attendance.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div>
      <PageHeader
        eyebrow="Faculty Desk"
        title="Biometric Pre-Filled Lecture Roster"
        description="Classroom biometric punches pre-populate automatically; override any entry manually and finalize."
        actions={
          <div className="flex gap-2">
            <Button variant="secondary" size="sm" onClick={fetchRoster}>
              <RefreshCw className="mr-1.5 h-3.5 w-3.5" />
              Sync biometric punches
            </Button>
            <Button size="sm" onClick={handleSubmit} isLoading={saving} disabled={roster.length === 0}>
              <Save className="mr-1.5 h-4 w-4" />
              Save attendance
            </Button>
          </div>
        }
      />

      <Card className="mb-6 p-4">
        <div className="grid gap-4 sm:grid-cols-3">
          <Field label="Course" required>
            <Select value={courseId} onChange={(e) => setCourseId(e.target.value)}>
              {courses.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.code} — {c.name}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Section">
            <Select value={section} onChange={(e) => setSection(e.target.value)}>
              <option value="">All sections</option>
              <option value="A">Section A</option>
              <option value="B">Section B</option>
              <option value="C">Section C</option>
            </Select>
          </Field>
          <Field label="Lecture date" required>
            <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
          </Field>
        </div>
      </Card>

      {loading ? (
        <Skeleton className="h-64 w-full" />
      ) : (
        <Card className="overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-stone-200/80 px-5 py-3.5">
            <p className="text-[14px] font-semibold text-stone-900">
              Students ({roster.length}) · Biometric verified:{' '}
              {roster.filter((r) => r.biometric_verified).length}
            </p>
            <div className="flex gap-1.5">
              <Button size="sm" variant="secondary" onClick={() => markAll('present')}>
                Mark all present
              </Button>
              <Button size="sm" variant="secondary" onClick={() => markAll('absent')}>
                Mark all absent
              </Button>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-[13px]">
              <thead className="border-b border-stone-200 bg-stone-50/70 text-[11.5px] font-semibold uppercase text-stone-500">
                <tr>
                  <th className="px-4 py-3">Roll no</th>
                  <th className="px-4 py-3">Student</th>
                  <th className="px-4 py-3">Biometric signal</th>
                  <th className="px-4 py-3 text-right">Attendance status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {roster.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="px-4 py-10 text-center text-stone-500">
                      No students found for this course and section.
                    </td>
                  </tr>
                ) : (
                  roster.map((row) => (
                    <tr key={row.student_id}>
                      <td className="px-4 py-3 font-mono font-medium text-stone-800">
                        {row.roll_no}
                      </td>
                      <td className="px-4 py-3 font-semibold text-stone-900">
                        {row.name}{' '}
                        <span className="ml-1 font-normal text-stone-500">Sec {row.section}</span>
                      </td>
                      <td className="px-4 py-3">
                        {row.biometric_verified ? (
                          <Badge variant="success">
                            <Fingerprint className="mr-1 h-3 w-3" />
                            Biometric verified
                          </Badge>
                        ) : row.existing_record_id ? (
                          <Badge variant="neutral">
                            <CheckCircle2 className="mr-1 h-3 w-3" />
                            Recorded ({row.source})
                          </Badge>
                        ) : (
                          <span className="text-[12px] text-stone-400">No punch yet</span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex gap-1">
                          {['present', 'late', 'absent'].map((st) => (
                            <Button
                              key={st}
                              size="sm"
                              variant={row.status === st ? 'primary' : 'secondary'}
                              onClick={() => setStudentStatus(row.student_id, st)}
                            >
                              {st[0].toUpperCase() + st.slice(1)}
                            </Button>
                          ))}
                        </div>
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
