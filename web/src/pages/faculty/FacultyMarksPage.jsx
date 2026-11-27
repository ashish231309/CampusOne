import { useCallback, useEffect, useState } from 'react';
import { Plus, Save, Upload } from 'lucide-react';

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

export default function FacultyMarksPage() {
  useDocumentTitle('Marks & CSV Bulk Upload — CampusOne');
  const toast = useToast();

  const [loading, setLoading] = useState(true);
  const [courses, setCourses] = useState([]);
  const [exams, setExams] = useState([]);
  const [selectedExamId, setSelectedExamId] = useState('');
  const [results, setResults] = useState([]);
  const [students, setStudents] = useState([]);

  const [marksDraft, setMarksDraft] = useState({});
  const [saving, setSaving] = useState(false);

  const [createOpen, setCreateOpen] = useState(false);
  const [examForm, setExamForm] = useState({
    course_id: '',
    type: 'sessional',
    title: '',
    semester: 5,
    max_marks: 50,
  });

  const [csvOpen, setCsvOpen] = useState(false);
  const [csvText, setCsvText] = useState('roll_no,marks_obtained\nCO-2026-CSE-001,46\nCO-2026-CSE-002,42');

  const loadExams = useCallback(async () => {
    const [courseList, examList, stuRes] = await Promise.all([
      academicService.listCourses(),
      assessmentService.listExams(),
      academicService.listStudents({ limit: 100 }),
    ]);
    setCourses(courseList);
    setExams(examList);
    setStudents(stuRes.students ?? []);
    if (courseList[0]?.id) {
      setExamForm((f) => ({ ...f, course_id: f.course_id || courseList[0].id }));
    }
    if (examList[0]?.id) {
      setSelectedExamId((prev) => prev || examList[0].id);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    let active = true;
    Promise.all([
      academicService.listCourses(),
      assessmentService.listExams(),
      academicService.listStudents({ limit: 100 }),
    ])
      .then(([courseList, examList, stuRes]) => {
        if (!active) return;
        setCourses(courseList);
        setExams(examList);
        setStudents(stuRes.students ?? []);
        if (courseList[0]?.id) setExamForm((f) => ({ ...f, course_id: courseList[0].id }));
        if (examList[0]?.id) setSelectedExamId(examList[0].id);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const loadExamResults = useCallback(async (examId) => {
    if (!examId) return;
    const rows = await assessmentService.listMarks({ exam_id: examId });
    setResults(rows);
    const map = {};
    for (const r of rows) {
      map[r.student_id] = String(r.marks_obtained);
    }
    setMarksDraft(map);
  }, []);

  useEffect(() => {
    if (!selectedExamId) return undefined;
    let active = true;
    assessmentService.listMarks({ exam_id: selectedExamId }).then((rows) => {
      if (!active) return;
      setResults(rows);
      const map = {};
      for (const r of rows) map[r.student_id] = String(r.marks_obtained);
      setMarksDraft(map);
    });
    return () => {
      active = false;
    };
  }, [selectedExamId]);

  const selectedExam = exams.find((e) => e.id === selectedExamId) ?? null;

  const handleCreateExam = async (e) => {
    e.preventDefault();
    try {
      const created = await assessmentService.createExam({
        ...examForm,
        semester: Number(examForm.semester),
        max_marks: Number(examForm.max_marks),
      });
      toast.success('Exam created.');
      setCreateOpen(false);
      await loadExams();
      if (created?.id) setSelectedExamId(created.id);
    } catch (err) {
      toast.error(err?.message || 'Unable to create exam.');
    }
  };

  const handleSaveTableMarks = async () => {
    if (!selectedExamId) return;
    const entries = Object.entries(marksDraft)
      .filter(([, val]) => val !== '' && !Number.isNaN(Number(val)))
      .map(([student_id, val]) => ({ student_id, marks_obtained: Number(val) }));
    if (entries.length === 0) {
      toast.warning('Enter marks for at least one student.');
      return;
    }
    setSaving(true);
    try {
      const res = await assessmentService.upsertBulkMarks({ exam_id: selectedExamId, entries });
      toast.success(`Published marks for ${res.savedCount} student(s).`);
      loadExamResults(selectedExamId);
    } catch (err) {
      toast.error(err?.message || 'Failed to save marks.');
    } finally {
      setSaving(false);
    }
  };

  const handleCsvUpload = async (e) => {
    e.preventDefault();
    if (!selectedExamId) return;
    const lines = csvText
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);
    const entries = [];
    for (const line of lines) {
      if (line.toLowerCase().startsWith('roll_no')) continue;
      const [roll_no, marksStr] = line.split(',').map((s) => s.trim());
      if (roll_no && marksStr !== undefined && !Number.isNaN(Number(marksStr))) {
        entries.push({ roll_no, marks_obtained: Number(marksStr) });
      }
    }
    if (entries.length === 0) {
      toast.error('CSV must have rows formatted as: roll_no,marks_obtained');
      return;
    }
    setSaving(true);
    try {
      const res = await assessmentService.upsertBulkMarks({ exam_id: selectedExamId, entries });
      toast.success(`CSV import saved ${res.savedCount} marks record(s).`);
      if (res.errors?.length) toast.warning(res.errors[0]);
      setCsvOpen(false);
      loadExamResults(selectedExamId);
    } catch (err) {
      toast.error(err?.message || 'CSV upload failed.');
    } finally {
      setSaving(false);
    }
  };

  const handleCsvFile = (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => setCsvText(String(reader.result || ''));
    reader.readAsText(file);
  };

  return (
    <div>
      <PageHeader
        eyebrow="Faculty Desk"
        title="Marks Entry & CSV Bulk Upload"
        description="Record class test, assignment, sessional, and end-sem marks via interactive table or CSV import."
        actions={
          <div className="flex flex-wrap gap-2">
            <Button variant="secondary" size="sm" onClick={() => setCreateOpen(true)}>
              <Plus className="mr-1.5 h-4 w-4" />
              New exam
            </Button>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => setCsvOpen(true)}
              disabled={!selectedExamId}
            >
              <Upload className="mr-1.5 h-4 w-4" />
              CSV bulk upload
            </Button>
            <Button size="sm" onClick={handleSaveTableMarks} isLoading={saving} disabled={!selectedExamId}>
              <Save className="mr-1.5 h-4 w-4" />
              Publish marks
            </Button>
          </div>
        }
      />

      {loading ? (
        <Skeleton className="h-64 w-full" />
      ) : (
        <>
          <Card className="mb-6 p-4">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div className="min-w-[260px] flex-1">
                <Field label="Select Exam / Assessment" required>
                  <Select
                    value={selectedExamId}
                    onChange={(e) => setSelectedExamId(e.target.value)}
                  >
                    {exams.map((ex) => (
                      <option key={ex.id} value={ex.id}>
                        {ex.course?.code} · {ex.title} ({ex.type}, max {ex.max_marks})
                      </option>
                    ))}
                  </Select>
                </Field>
              </div>
              {selectedExam ? (
                <div className="flex gap-2">
                  <Badge variant="primary">Max Marks: {selectedExam.max_marks}</Badge>
                  <Badge variant="success">Graded: {results.length}</Badge>
                </div>
              ) : null}
            </div>
          </Card>

          <Card className="overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-[13px]">
                <thead className="border-b border-stone-200 bg-stone-50/70 text-[11.5px] font-semibold uppercase text-stone-500">
                  <tr>
                    <th className="px-4 py-3">Roll no</th>
                    <th className="px-4 py-3">Student</th>
                    <th className="px-4 py-3">Department / Sec</th>
                    <th className="px-4 py-3 text-right">
                      Marks obtained (/{selectedExam?.max_marks ?? 50})
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-100">
                  {students.map((st) => (
                    <tr key={st.id}>
                      <td className="px-4 py-3 font-mono font-medium text-stone-800">
                        {st.roll_no}
                      </td>
                      <td className="px-4 py-3 font-semibold text-stone-900">{st.name}</td>
                      <td className="px-4 py-3 text-stone-600">
                        {st.department} · Sec {st.section}
                      </td>
                      <td className="px-4 py-2 text-right">
                        <Input
                          type="number"
                          min={0}
                          max={selectedExam?.max_marks ?? 100}
                          step="0.5"
                          className="ml-auto h-9 w-28 text-right"
                          value={marksDraft[st.id] ?? ''}
                          onChange={(e) =>
                            setMarksDraft((prev) => ({ ...prev, [st.id]: e.target.value }))
                          }
                        />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        </>
      )}

      <Modal open={createOpen} onClose={() => setCreateOpen(false)} title="Create new exam">
        <form onSubmit={handleCreateExam} className="space-y-4">
          <Field label="Course" required>
            <Select
              value={examForm.course_id}
              onChange={(e) => setExamForm((f) => ({ ...f, course_id: e.target.value }))}
            >
              {courses.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.code} — {c.name}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Exam title" required>
            <Input
              required
              placeholder="e.g. DBMS Sessional 2"
              value={examForm.title}
              onChange={(e) => setExamForm((f) => ({ ...f, title: e.target.value }))}
            />
          </Field>
          <div className="grid gap-3 sm:grid-cols-3">
            <Field label="Type" required>
              <Select
                value={examForm.type}
                onChange={(e) => setExamForm((f) => ({ ...f, type: e.target.value }))}
              >
                <option value="class_test">Class Test</option>
                <option value="assignment">Assignment</option>
                <option value="sessional">Sessional</option>
                <option value="end_sem">End Semester</option>
              </Select>
            </Field>
            <Field label="Semester" required>
              <Input
                type="number"
                min={1}
                max={12}
                value={examForm.semester}
                onChange={(e) => setExamForm((f) => ({ ...f, semester: e.target.value }))}
              />
            </Field>
            <Field label="Max marks" required>
              <Input
                type="number"
                min={1}
                max={500}
                value={examForm.max_marks}
                onChange={(e) => setExamForm((f) => ({ ...f, max_marks: e.target.value }))}
              />
            </Field>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setCreateOpen(false)}>
              Cancel
            </Button>
            <Button type="submit">Create exam</Button>
          </div>
        </form>
      </Modal>

      <Modal
        open={csvOpen}
        onClose={() => setCsvOpen(false)}
        title={`CSV Bulk Marks Import — ${selectedExam?.title || ''}`}
        description="Upload a .csv file or paste roll_no,marks_obtained lines."
      >
        <form onSubmit={handleCsvUpload} className="space-y-4">
          <input type="file" accept=".csv,text/csv" onChange={handleCsvFile} className="text-[13px]" />
          <textarea
            rows={7}
            value={csvText}
            onChange={(e) => setCsvText(e.target.value)}
            className="w-full rounded-lg border border-stone-300 bg-white p-3 font-mono text-[12.5px] text-stone-800"
          />
          <div className="flex justify-end gap-2">
            <Button type="button" variant="secondary" onClick={() => setCsvOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" isLoading={saving}>
              Import &amp; publish
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
