import { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  Eye,
  GraduationCap,
  Pencil,
  RefreshCw,
  RotateCcw,
  Save,
  Trash2,
  UserPlus,
  Users,
} from 'lucide-react';

import { PageHeader } from '../components/layout/PageHeader.jsx';
import { Avatar } from '../components/ui/Avatar.jsx';
import { Badge, StatusPill } from '../components/ui/Badge.jsx';
import { Button, IconButton } from '../components/ui/Button.jsx';
import { Card } from '../components/ui/Card.jsx';
import { ConfirmDialog } from '../components/ui/ConfirmDialog.jsx';
import { Field, Select, TextInput } from '../components/ui/Field.jsx';
import { Modal } from '../components/ui/Modal.jsx';
import { SearchInput } from '../components/ui/SearchInput.jsx';
import { Skeleton } from '../components/ui/Skeleton.jsx';
import { EmptyState, ErrorState, FormAlert } from '../components/ui/States.jsx';
import { ROLES } from '../constants/roles.js';
import { useAuth } from '../context/authContext.js';
import { useToast } from '../context/toastContext.js';
import { useDocumentTitle } from '../hooks/useDocumentTitle.js';
import { useForm } from '../hooks/useForm.js';
import { academicService } from '../services/academicService.js';
import { describeLoadError, errorMessage, fieldErrors } from '../utils/apiErrors.js';
import { email as emailRule, minLength, required } from '../utils/validation.js';

const StudentFormBody = ({ student, classes, departments, onClose, onSave }) => {
  const isEditing = Boolean(student);

  const schema = {
    name: [required('Student name is required.')],
    email: [required('Email is required.'), emailRule()],
    ...(isEditing
      ? {}
      : {
          password: [
            required('Initial password is required.'),
            minLength(8, 'Password must be at least 8 characters.'),
          ],
        }),
    roll_no: [required('Roll number is required.')],
    department: [required('Department / branch is required.')],
    course: [required('Course / program is required.')],
    year: [required('Year is required.')],
    section: [required('Section is required.')],
  };

  const form = useForm({
    initialValues: student
      ? {
          class_id: student.class_id ?? '',
          name: student.name ?? student.user?.name ?? '',
          email: student.user?.email ?? '',
          password: '',
          roll_no: student.roll_no ?? '',
          department: student.department ?? '',
          course: student.course ?? '',
          year: String(student.year ?? '1'),
          section: student.section ?? 'A',
          phone: student.contact_info?.phone ?? '',
          guardian_name: student.contact_info?.guardian_name ?? '',
          guardian_phone: student.contact_info?.guardian_phone ?? '',
          address: student.contact_info?.address ?? '',
        }
      : {
          class_id: classes[0]?.id ?? '',
          name: '',
          email: '',
          password: '',
          roll_no: '',
          department: classes[0]?.department?.code ?? departments[0]?.code ?? 'CSE',
          course: classes[0]?.program ?? 'B.Tech CSE',
          year: String(classes[0]?.year ?? 1),
          section: classes[0]?.section ?? 'A',
          phone: '',
          guardian_name: '',
          guardian_phone: '',
          address: '',
        },
    schema,
    onSubmit: async (values, { setErrors, setSubmitError }) => {
      try {
        const contactInfo = {
          ...(values.phone.trim() ? { phone: values.phone.trim() } : {}),
          ...(values.guardian_name.trim() ? { guardian_name: values.guardian_name.trim() } : {}),
          ...(values.guardian_phone.trim() ? { guardian_phone: values.guardian_phone.trim() } : {}),
          ...(values.address.trim() ? { address: values.address.trim() } : {}),
        };

        const payload = {
          name: values.name.trim(),
          email: values.email.trim().toLowerCase(),
          roll_no: values.roll_no.trim().toUpperCase(),
          department: values.department.trim().toUpperCase(),
          course: values.course.trim(),
          year: Number(values.year),
          section: values.section.trim().toUpperCase(),
          class_id: values.class_id || null,
          ...(Object.keys(contactInfo).length > 0 ? { contact_info: contactInfo } : {}),
          ...(!isEditing ? { password: values.password } : {}),
        };

        await onSave(payload);
      } catch (error) {
        const apiFields = fieldErrors(error);
        if (Object.keys(apiFields).length > 0) setErrors(apiFields);
        setSubmitError(errorMessage(error));
      }
    },
  });

  const handleClassChange = (event) => {
    const selectedId = event.target.value;
    form.setField('class_id', selectedId);
    const chosen = classes.find((c) => c.id === selectedId);
    if (chosen) {
      form.setField('department', chosen.department?.code ?? '');
      form.setField('course', chosen.program);
      form.setField('year', String(chosen.year));
      form.setField('section', chosen.section);
    }
  };

  const formId = 'campusone-student-form';

  return (
    <Modal
      open
      onClose={form.isSubmitting ? undefined : onClose}
      title={isEditing ? `Edit student — ${student.roll_no}` : 'Add new student'}
      description={
        isEditing
          ? 'Update academic enrolment, class placement, or contact information.'
          : 'Provision a student login account and assign them to a branch, course, and class section.'
      }
      size="lg"
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={form.isSubmitting}>
            Cancel
          </Button>
          <Button
            type="submit"
            form={formId}
            icon={isEditing ? Save : UserPlus}
            isLoading={form.isSubmitting}
          >
            {isEditing ? 'Save student' : 'Create student'}
          </Button>
        </>
      }
    >
      <form id={formId} onSubmit={form.handleSubmit} className="space-y-4" noValidate>
        {form.submitError ? <FormAlert tone="danger">{form.submitError}</FormAlert> : null}

        {classes.length > 0 ? (
          <Field
            label="Assign to Class (auto-fills branch, program, year & section)"
            hint="Optional shortcut — you can still adjust individual fields below."
          >
            <Select name="class_id" value={form.values.class_id} onChange={handleClassChange}>
              <option value="">Custom / unassigned class</option>
              {classes.map((cls) => (
                <option key={cls.id} value={cls.id}>
                  {cls.name} ({cls.department?.code})
                </option>
              ))}
            </Select>
          </Field>
        ) : null}

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Full name" required error={form.errorFor('name')}>
            <TextInput
              name="name"
              placeholder="Aarav Verma"
              value={form.values.name}
              onChange={form.handleChange('name')}
              onBlur={form.handleBlur('name')}
              hasError={Boolean(form.errorFor('name'))}
            />
          </Field>

          <Field label="Roll number" required error={form.errorFor('roll_no')}>
            <TextInput
              name="roll_no"
              placeholder="CO-2026-CSE-014"
              value={form.values.roll_no}
              onChange={form.handleChange('roll_no')}
              onBlur={form.handleBlur('roll_no')}
              hasError={Boolean(form.errorFor('roll_no'))}
            />
          </Field>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Institutional email" required error={form.errorFor('email')}>
            <TextInput
              type="email"
              name="email"
              placeholder="aarav.verma@campusone.edu"
              value={form.values.email}
              onChange={form.handleChange('email')}
              onBlur={form.handleBlur('email')}
              hasError={Boolean(form.errorFor('email'))}
            />
          </Field>

          {!isEditing ? (
            <Field
              label="Initial password"
              required
              hint="Student can change this after signing in."
              error={form.errorFor('password')}
            >
              <TextInput
                type="password"
                name="password"
                placeholder="Minimum 8 characters"
                value={form.values.password}
                onChange={form.handleChange('password')}
                onBlur={form.handleBlur('password')}
                hasError={Boolean(form.errorFor('password'))}
              />
            </Field>
          ) : (
            <Field label="Phone number">
              <TextInput
                name="phone"
                placeholder="+91 98765 43210"
                value={form.values.phone}
                onChange={form.handleChange('phone')}
              />
            </Field>
          )}
        </div>

        <div className="grid gap-4 sm:grid-cols-4">
          <Field label="Branch / Dept" required error={form.errorFor('department')}>
            {departments.length > 0 ? (
              <Select
                name="department"
                value={form.values.department}
                onChange={form.handleChange('department')}
                hasError={Boolean(form.errorFor('department'))}
              >
                <option value="">Select…</option>
                {departments.map((d) => (
                  <option key={d.id} value={d.code}>
                    {d.code}
                  </option>
                ))}
              </Select>
            ) : (
              <TextInput
                name="department"
                placeholder="CSE"
                value={form.values.department}
                onChange={form.handleChange('department')}
                hasError={Boolean(form.errorFor('department'))}
              />
            )}
          </Field>

          <Field label="Course / Program" required error={form.errorFor('course')}>
            <TextInput
              name="course"
              placeholder="B.Tech CSE"
              value={form.values.course}
              onChange={form.handleChange('course')}
              hasError={Boolean(form.errorFor('course'))}
            />
          </Field>

          <Field label="Year" required error={form.errorFor('year')}>
            <Select name="year" value={form.values.year} onChange={form.handleChange('year')}>
              {[1, 2, 3, 4, 5, 6].map((y) => (
                <option key={y} value={String(y)}>
                  Year {y}
                </option>
              ))}
            </Select>
          </Field>

          <Field label="Section" required error={form.errorFor('section')}>
            <TextInput
              name="section"
              placeholder="A"
              value={form.values.section}
              onChange={form.handleChange('section')}
              hasError={Boolean(form.errorFor('section'))}
            />
          </Field>
        </div>

        <div className="grid gap-4 sm:grid-cols-3">
          {!isEditing ? (
            <Field label="Phone">
              <TextInput
                name="phone"
                placeholder="+91 98765 43210"
                value={form.values.phone}
                onChange={form.handleChange('phone')}
              />
            </Field>
          ) : null}

          <Field label="Guardian name">
            <TextInput
              name="guardian_name"
              placeholder="Parent / Guardian name"
              value={form.values.guardian_name}
              onChange={form.handleChange('guardian_name')}
            />
          </Field>

          <Field label="Guardian phone">
            <TextInput
              name="guardian_phone"
              placeholder="+91 98765 00000"
              value={form.values.guardian_phone}
              onChange={form.handleChange('guardian_phone')}
            />
          </Field>
        </div>

        <Field label="Address">
          <TextInput
            name="address"
            placeholder="City, State"
            value={form.values.address}
            onChange={form.handleChange('address')}
          />
        </Field>
      </form>
    </Modal>
  );
};

export default function StudentsPage() {
  useDocumentTitle();
  const { role, departmentScope, dashboardPath } = useAuth();
  const toast = useToast();
  const [searchParams, setSearchParams] = useSearchParams();

  const canManage = role === ROLES.ADMIN || role === ROLES.AUTHORITY;

  const [students, setStudents] = useState([]);
  const [meta, setMeta] = useState({ page: 1, limit: 50, total: 0, totalPages: 1 });
  const [classes, setClasses] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [loadError, setLoadError] = useState(null);

  const [search, setSearch] = useState('');
  const [departmentFilter, setDepartmentFilter] = useState('');
  const [classFilter, setClassFilter] = useState(() => searchParams.get('class_id') ?? '');
  const [yearFilter, setYearFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [editingStudent, setEditingStudent] = useState(null);
  const [viewingStudent, setViewingStudent] = useState(null);
  const [deletingStudent, setDeletingStudent] = useState(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const fetchAll = useCallback(
    async (signal) => {
      const query = {
        limit: 100,
        ...(search.trim() ? { search: search.trim() } : {}),
        ...(departmentFilter ? { department: departmentFilter } : {}),
        ...(classFilter ? { class_id: classFilter } : {}),
        ...(yearFilter ? { year: Number(yearFilter) } : {}),
        ...(statusFilter ? { status: statusFilter } : {}),
      };

      const [studentRes, classList, deptList] = await Promise.all([
        academicService.listStudents(query, { signal }),
        academicService.listClasses({}, { signal }),
        academicService.listDepartments({}, { signal }),
      ]);

      return {
        students: studentRes.students,
        meta: studentRes.meta,
        classes: classList,
        departments: deptList,
      };
    },
    [search, departmentFilter, classFilter, yearFilter, statusFilter],
  );

  useEffect(() => {
    const controller = new AbortController();
    fetchAll(controller.signal)
      .then((res) => {
        setStudents(res.students);
        setMeta(res.meta);
        setClasses(res.classes);
        setDepartments(res.departments);
        setLoadError(null);
      })
      .catch((error) => {
        if (!error?.isCancelled && !controller.signal.aborted) {
          setLoadError(describeLoadError(error));
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setIsLoading(false);
      });

    return () => controller.abort();
  }, [fetchAll]);

  const reload = useCallback(
    async ({ silent = false } = {}) => {
      if (silent) setIsRefreshing(true);
      else setIsLoading(true);
      try {
        const res = await fetchAll();
        setStudents(res.students);
        setMeta(res.meta);
        setClasses(res.classes);
        setDepartments(res.departments);
        setLoadError(null);
      } catch (error) {
        if (!error?.isCancelled) setLoadError(describeLoadError(error));
      } finally {
        setIsLoading(false);
        setIsRefreshing(false);
      }
    },
    [fetchAll],
  );

  const handleSave = async (payload) => {
    if (editingStudent) {
      await academicService.updateStudent(editingStudent.id, payload);
      toast.success('Student record updated.', 'Student saved');
    } else {
      await academicService.createStudent(payload);
      toast.success('New student account created and enrolled.', 'Student added');
    }
    setModalOpen(false);
    setEditingStudent(null);
    await reload({ silent: true });
  };

  const handleDelete = async () => {
    if (!deletingStudent) return;
    setIsDeleting(true);
    try {
      await academicService.deleteStudent(deletingStudent.id);
      toast.info(`Removed ${deletingStudent.name} (${deletingStudent.roll_no}).`, 'Student deleted');
      setDeletingStudent(null);
      await reload({ silent: true });
    } catch (error) {
      toast.error(errorMessage(error), 'Could not delete student');
    } finally {
      setIsDeleting(false);
    }
  };

  const resetFilters = () => {
    setSearch('');
    setDepartmentFilter('');
    setClassFilter('');
    setYearFilter('');
    setStatusFilter('');
    if (searchParams.has('class_id')) setSearchParams({});
  };

  const hasFilters = Boolean(search || departmentFilter || classFilter || yearFilter || statusFilter);

  return (
    <div>
      <PageHeader
        title="Students Directory"
        description={
          canManage
            ? 'Enroll, filter, edit, and manage student accounts across classes, courses, and branches.'
            : 'Students enrolled in the classes and sections assigned to your teaching timetable.'
        }
        breadcrumbs={[{ label: 'Overview', to: dashboardPath }, { label: 'Students' }]}
        aside={
          <div className="flex flex-wrap items-center gap-2">
            <Badge tone="neutral">{meta.total} students</Badge>
            {role === ROLES.AUTHORITY && departmentScope ? (
              <Badge tone="info">Scope: {departmentScope}</Badge>
            ) : null}
          </div>
        }
        actions={
          <>
            <Button
              variant="secondary"
              size="sm"
              icon={RefreshCw}
              isLoading={isRefreshing}
              onClick={() => reload({ silent: true })}
            >
              Refresh
            </Button>
            {canManage ? (
              <Button
                size="sm"
                icon={UserPlus}
                onClick={() => {
                  setEditingStudent(null);
                  setModalOpen(true);
                }}
              >
                Add student
              </Button>
            ) : null}
          </>
        }
      />

      <Card className="mb-6 p-4">
        <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-5">
          <SearchInput
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            onClear={() => setSearch('')}
            placeholder="Name, roll no, email…"
            aria-label="Search students"
          />

          <Select
            aria-label="Filter by class"
            value={classFilter}
            isActive={Boolean(classFilter)}
            onChange={(e) => setClassFilter(e.target.value)}
          >
            <option value="">All classes</option>
            {classes.map((cls) => (
              <option key={cls.id} value={cls.id}>
                {cls.name}
              </option>
            ))}
          </Select>

          <Select
            aria-label="Filter by branch"
            value={departmentFilter}
            isActive={Boolean(departmentFilter)}
            onChange={(e) => setDepartmentFilter(e.target.value)}
          >
            <option value="">All branches</option>
            {departments.map((d) => (
              <option key={d.id} value={d.code}>
                {d.code} — {d.name}
              </option>
            ))}
          </Select>

          <Select
            aria-label="Filter by year"
            value={yearFilter}
            isActive={Boolean(yearFilter)}
            onChange={(e) => setYearFilter(e.target.value)}
          >
            <option value="">All years</option>
            {[1, 2, 3, 4, 5, 6].map((y) => (
              <option key={y} value={String(y)}>
                Year {y}
              </option>
            ))}
          </Select>

          <div className="flex items-center gap-2">
            <Select
              aria-label="Filter by status"
              value={statusFilter}
              isActive={Boolean(statusFilter)}
              onChange={(e) => setStatusFilter(e.target.value)}
            >
              <option value="">All statuses</option>
              <option value="active">Active</option>
              <option value="blocked">Blocked</option>
            </Select>
            {hasFilters ? (
              <IconButton icon={RotateCcw} label="Reset filters" onClick={resetFilters} />
            ) : null}
          </div>
        </div>
      </Card>

      {isLoading ? (
        <Card className="p-5 space-y-3">
          {[0, 1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-12 w-full rounded-card" />
          ))}
        </Card>
      ) : loadError ? (
        <ErrorState title="Could not load students" description={loadError.message} onRetry={reload} />
      ) : students.length === 0 ? (
        <EmptyState
          icon={Users}
          title={hasFilters ? 'No students match those filters' : 'No students enrolled yet'}
          description={
            hasFilters
              ? 'Try adjusting your search or clearing the active filters.'
              : canManage
                ? 'Add the first student to populate this directory and class roster.'
                : 'No students are currently linked to your assigned timetable sections.'
          }
          action={
            hasFilters ? (
              <Button variant="secondary" icon={RotateCcw} onClick={resetFilters}>
                Clear filters
              </Button>
            ) : canManage ? (
              <Button
                icon={UserPlus}
                onClick={() => {
                  setEditingStudent(null);
                  setModalOpen(true);
                }}
              >
                Add student
              </Button>
            ) : null
          }
        />
      ) : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[820px] border-collapse text-left">
              <thead>
                <tr className="border-b border-line/70 bg-canvas-deep text-micro font-semibold text-muted uppercase">
                  <th className="px-4 py-3">Student</th>
                  <th className="px-4 py-3">Roll No</th>
                  <th className="px-4 py-3">Branch &amp; Course</th>
                  <th className="px-4 py-3">Year / Sec</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line/60 text-body">
                {students.map((student) => (
                  <tr key={student.id} className="transition-colors hover:bg-canvas/60">
                    <td className="px-4 py-3.5">
                      <div className="flex items-center gap-3">
                        <Avatar name={student.name} size="sm" />
                        <div className="min-w-0">
                          <p className="truncate font-semibold text-ink">{student.name}</p>
                          <p className="truncate text-meta text-muted">{student.user?.email}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3.5 font-mono text-label font-semibold text-charcoal">
                      {student.roll_no}
                    </td>
                    <td className="px-4 py-3.5">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <Badge tone="beige">{student.department}</Badge>
                        <span className="text-label text-ink">{student.course}</span>
                      </div>
                    </td>
                    <td className="px-4 py-3.5 text-label text-muted">
                      Year {student.year} · Sec {student.section}
                    </td>
                    <td className="px-4 py-3.5">
                      <StatusPill status={student.user?.status === 'blocked' ? 'danger' : 'active'} />
                    </td>
                    <td className="px-4 py-3.5 text-right">
                      <div className="inline-flex items-center gap-1">
                        <IconButton
                          icon={Eye}
                          label={`View ${student.name}`}
                          onClick={() => setViewingStudent(student)}
                          className="size-8"
                        />
                        {canManage ? (
                          <>
                            <IconButton
                              icon={Pencil}
                              label={`Edit ${student.name}`}
                              onClick={() => {
                                setEditingStudent(student);
                                setModalOpen(true);
                              }}
                              className="size-8"
                            />
                            <IconButton
                              icon={Trash2}
                              label={`Delete ${student.name}`}
                              variant="dangerGhost"
                              onClick={() => setDeletingStudent(student)}
                              className="size-8"
                            />
                          </>
                        ) : null}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {modalOpen && canManage ? (
        <StudentFormBody
          key={editingStudent?.id ?? 'new-student'}
          student={editingStudent}
          classes={classes}
          departments={departments}
          onClose={() => {
            setModalOpen(false);
            setEditingStudent(null);
          }}
          onSave={handleSave}
        />
      ) : null}

      <Modal
        open={Boolean(viewingStudent)}
        onClose={() => setViewingStudent(null)}
        title={viewingStudent?.name ?? 'Student details'}
        description={viewingStudent ? `${viewingStudent.roll_no} · ${viewingStudent.user?.email}` : ''}
        size="md"
        footer={
          <Button variant="secondary" onClick={() => setViewingStudent(null)}>
            Close
          </Button>
        }
      >
        {viewingStudent ? (
          <div className="space-y-4">
            <div className="flex items-center gap-3 rounded-card border border-line/60 bg-surface-muted p-4">
              <GraduationCap className="size-6 text-charcoal" />
              <div>
                <p className="text-body font-semibold text-ink">
                  {viewingStudent.course} ({viewingStudent.department})
                </p>
                <p className="text-meta text-muted">
                  Year {viewingStudent.year} · Section {viewingStudent.section}
                </p>
              </div>
            </div>

            <dl className="grid gap-3 sm:grid-cols-2 text-label">
              <div>
                <dt className="eyebrow">Phone</dt>
                <dd className="mt-1 text-ink">{viewingStudent.contact_info?.phone || '—'}</dd>
              </div>
              <div>
                <dt className="eyebrow">Account Status</dt>
                <dd className="mt-1">
                  <StatusPill
                    status={viewingStudent.user?.status === 'blocked' ? 'danger' : 'active'}
                  />
                </dd>
              </div>
              <div>
                <dt className="eyebrow">Guardian</dt>
                <dd className="mt-1 text-ink">
                  {viewingStudent.contact_info?.guardian_name || '—'}
                </dd>
              </div>
              <div>
                <dt className="eyebrow">Guardian Phone</dt>
                <dd className="mt-1 text-ink">
                  {viewingStudent.contact_info?.guardian_phone || '—'}
                </dd>
              </div>
              <div className="sm:col-span-2">
                <dt className="eyebrow">Address</dt>
                <dd className="mt-1 text-ink">{viewingStudent.contact_info?.address || '—'}</dd>
              </div>
            </dl>
          </div>
        ) : null}
      </Modal>

      <ConfirmDialog
        open={Boolean(deletingStudent)}
        onClose={() => setDeletingStudent(null)}
        onConfirm={handleDelete}
        isConfirming={isDeleting}
        title="Delete student record?"
        description={
          deletingStudent
            ? `Permanently delete ${deletingStudent.name} (${deletingStudent.roll_no}) and their CampusOne login? This action is recorded in the audit log.`
            : ''
        }
        confirmLabel="Delete student"
      />
    </div>
  );
}
