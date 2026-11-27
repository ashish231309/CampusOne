import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  BookOpen,
  Building2,
  CalendarDays,
  Layers,
  Pencil,
  Plus,
  RefreshCw,
  Save,
  Trash2,
  Users,
} from 'lucide-react';

import { PageHeader } from '../components/layout/PageHeader.jsx';
import { Badge } from '../components/ui/Badge.jsx';
import { Button, IconButton } from '../components/ui/Button.jsx';
import { buttonClasses } from '../components/ui/buttonStyles.js';
import { Card } from '../components/ui/Card.jsx';
import { ConfirmDialog } from '../components/ui/ConfirmDialog.jsx';
import { Field, Select, TextInput } from '../components/ui/Field.jsx';
import { Modal } from '../components/ui/Modal.jsx';
import { SegmentedControl } from '../components/ui/SegmentedControl.jsx';
import { Skeleton } from '../components/ui/Skeleton.jsx';
import { EmptyState, ErrorState, FormAlert } from '../components/ui/States.jsx';
import { ROLES } from '../constants/roles.js';
import { useAuth } from '../context/authContext.js';
import { useToast } from '../context/toastContext.js';
import { useDocumentTitle } from '../hooks/useDocumentTitle.js';
import { useForm } from '../hooks/useForm.js';
import { paths } from '../routes/paths.js';
import { academicService } from '../services/academicService.js';
import { describeLoadError, errorMessage, fieldErrors } from '../utils/apiErrors.js';
import { email as emailRule, minLength, required } from '../utils/validation.js';

const ClassModalForm = ({ cls, departments, onClose, onSave }) => {
  const isEditing = Boolean(cls);
  const form = useForm({
    initialValues: cls
      ? {
          department_id: cls.department_id ?? '',
          program: cls.program ?? '',
          year: String(cls.year ?? '1'),
          section: cls.section ?? 'A',
          room: cls.room ?? '',
          academic_year: cls.academic_year ?? '2026-27',
          name: cls.name ?? '',
        }
      : {
          department_id: departments[0]?.id ?? '',
          program: '',
          year: '1',
          section: 'A',
          room: '',
          academic_year: '2026-27',
          name: '',
        },
    schema: {
      department_id: [required('Select a branch / department.')],
      program: [required('Enter a program/course name (e.g. B.Tech CSE).')],
      year: [required('Select a year.')],
      section: [required('Enter a section.')],
    },
    onSubmit: async (values, { setErrors, setSubmitError }) => {
      try {
        await onSave({
          department_id: values.department_id,
          program: values.program.trim(),
          year: Number(values.year),
          section: values.section.trim().toUpperCase(),
          room: values.room.trim() || null,
          academic_year: values.academic_year.trim() || '2026-27',
          ...(values.name.trim() ? { name: values.name.trim() } : {}),
        });
      } catch (error) {
        const apiFields = fieldErrors(error);
        if (Object.keys(apiFields).length > 0) setErrors(apiFields);
        setSubmitError(errorMessage(error));
      }
    },
  });

  const formId = 'campusone-class-form';

  return (
    <Modal
      open
      onClose={form.isSubmitting ? undefined : onClose}
      title={isEditing ? 'Edit class' : 'Add new class'}
      description="Define a class categorized by department/branch, course program, academic year, and section."
      size="md"
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={form.isSubmitting}>
            Cancel
          </Button>
          <Button
            type="submit"
            form={formId}
            icon={isEditing ? Save : Plus}
            isLoading={form.isSubmitting}
          >
            {isEditing ? 'Save class' : 'Create class'}
          </Button>
        </>
      }
    >
      <form id={formId} onSubmit={form.handleSubmit} className="space-y-4" noValidate>
        {form.submitError ? <FormAlert tone="danger">{form.submitError}</FormAlert> : null}

        <Field label="Department / Branch" required error={form.errorFor('department_id')}>
          <Select
            name="department_id"
            value={form.values.department_id}
            onChange={form.handleChange('department_id')}
            hasError={Boolean(form.errorFor('department_id'))}
          >
            <option value="">Select department…</option>
            {departments.map((d) => (
              <option key={d.id} value={d.id}>
                {d.code} — {d.name}
              </option>
            ))}
          </Select>
        </Field>

        <Field
          label="Course / Program"
          required
          hint="Examples: B.Tech CSE, B.Tech ECE, MCA, BBA"
          error={form.errorFor('program')}
        >
          <TextInput
            name="program"
            placeholder="B.Tech CSE"
            value={form.values.program}
            onChange={form.handleChange('program')}
            hasError={Boolean(form.errorFor('program'))}
          />
        </Field>

        <div className="grid gap-4 sm:grid-cols-3">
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

          <Field label="Default room">
            <TextInput
              name="room"
              placeholder="LH-201"
              value={form.values.room}
              onChange={form.handleChange('room')}
            />
          </Field>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Academic year">
            <TextInput
              name="academic_year"
              placeholder="2026-27"
              value={form.values.academic_year}
              onChange={form.handleChange('academic_year')}
            />
          </Field>

          <Field label="Custom label (optional)" hint="Auto-generated if left blank.">
            <TextInput
              name="name"
              placeholder="B.Tech CSE — Year 3 · Sec A"
              value={form.values.name}
              onChange={form.handleChange('name')}
            />
          </Field>
        </div>
      </form>
    </Modal>
  );
};

const DepartmentModalForm = ({ dept, onClose, onSave }) => {
  const isEditing = Boolean(dept);
  const form = useForm({
    initialValues: {
      name: dept?.name ?? '',
      code: dept?.code ?? '',
    },
    schema: {
      name: [required('Department name is required.')],
      code: [required('Short code is required (e.g. CSE).')],
    },
    onSubmit: async (values, { setErrors, setSubmitError }) => {
      try {
        await onSave({ name: values.name.trim(), code: values.code.trim().toUpperCase() });
      } catch (error) {
        const apiFields = fieldErrors(error);
        if (Object.keys(apiFields).length > 0) setErrors(apiFields);
        setSubmitError(errorMessage(error));
      }
    },
  });

  const formId = 'campusone-dept-form';
  return (
    <Modal
      open
      onClose={form.isSubmitting ? undefined : onClose}
      title={isEditing ? 'Edit department' : 'Add department / branch'}
      size="sm"
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={form.isSubmitting}>
            Cancel
          </Button>
          <Button type="submit" form={formId} icon={Save} isLoading={form.isSubmitting}>
            {isEditing ? 'Save' : 'Create'}
          </Button>
        </>
      }
    >
      <form id={formId} onSubmit={form.handleSubmit} className="space-y-4" noValidate>
        {form.submitError ? <FormAlert tone="danger">{form.submitError}</FormAlert> : null}
        <Field label="Department code" required error={form.errorFor('code')}>
          <TextInput
            name="code"
            placeholder="ME"
            value={form.values.code}
            onChange={form.handleChange('code')}
            hasError={Boolean(form.errorFor('code'))}
          />
        </Field>
        <Field label="Department name" required error={form.errorFor('name')}>
          <TextInput
            name="name"
            placeholder="Mechanical Engineering"
            value={form.values.name}
            onChange={form.handleChange('name')}
            hasError={Boolean(form.errorFor('name'))}
          />
        </Field>
      </form>
    </Modal>
  );
};

const CourseModalForm = ({ course, departments, onClose, onSave }) => {
  const isEditing = Boolean(course);
  const form = useForm({
    initialValues: {
      code: course?.code ?? '',
      name: course?.name ?? '',
      department_id: course?.department_id ?? departments[0]?.id ?? '',
      credits: String(course?.credits ?? 4),
    },
    schema: {
      code: [required('Course code is required.')],
      name: [required('Course title is required.')],
      department_id: [required('Select a department.')],
      credits: [required('Credits are required.')],
    },
    onSubmit: async (values, { setErrors, setSubmitError }) => {
      try {
        await onSave({
          code: values.code.trim().toUpperCase(),
          name: values.name.trim(),
          department_id: values.department_id,
          credits: Number(values.credits),
        });
      } catch (error) {
        const apiFields = fieldErrors(error);
        if (Object.keys(apiFields).length > 0) setErrors(apiFields);
        setSubmitError(errorMessage(error));
      }
    },
  });

  const formId = 'campusone-course-form';
  return (
    <Modal
      open
      onClose={form.isSubmitting ? undefined : onClose}
      title={isEditing ? 'Edit subject / course' : 'Add subject / course'}
      size="md"
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={form.isSubmitting}>
            Cancel
          </Button>
          <Button type="submit" form={formId} icon={Save} isLoading={form.isSubmitting}>
            {isEditing ? 'Save' : 'Create'}
          </Button>
        </>
      }
    >
      <form id={formId} onSubmit={form.handleSubmit} className="space-y-4" noValidate>
        {form.submitError ? <FormAlert tone="danger">{form.submitError}</FormAlert> : null}
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Course code" required error={form.errorFor('code')}>
            <TextInput
              name="code"
              placeholder="CS401"
              value={form.values.code}
              onChange={form.handleChange('code')}
              hasError={Boolean(form.errorFor('code'))}
            />
          </Field>
          <Field label="Credits" required error={form.errorFor('credits')}>
            <TextInput
              type="number"
              min="1"
              max="10"
              name="credits"
              value={form.values.credits}
              onChange={form.handleChange('credits')}
              hasError={Boolean(form.errorFor('credits'))}
            />
          </Field>
        </div>
        <Field label="Course name" required error={form.errorFor('name')}>
          <TextInput
            name="name"
            placeholder="Compiler Design"
            value={form.values.name}
            onChange={form.handleChange('name')}
            hasError={Boolean(form.errorFor('name'))}
          />
        </Field>
        <Field label="Department" required error={form.errorFor('department_id')}>
          <Select
            name="department_id"
            value={form.values.department_id}
            onChange={form.handleChange('department_id')}
          >
            {departments.map((d) => (
              <option key={d.id} value={d.id}>
                {d.code} — {d.name}
              </option>
            ))}
          </Select>
        </Field>
      </form>
    </Modal>
  );
};

const FacultyModalForm = ({ departments, onClose, onSave }) => {
  const form = useForm({
    initialValues: {
      name: '',
      email: '',
      password: '',
      department: departments[0]?.code ?? 'CSE',
      designation: 'Assistant Professor',
    },
    schema: {
      name: [required('Faculty name is required.')],
      email: [required('Email is required.'), emailRule()],
      password: [
        required('Initial password is required.'),
        minLength(8, 'Password must be at least 8 characters.'),
      ],
      department: [required('Department is required.')],
      designation: [required('Designation is required.')],
    },
    onSubmit: async (values, { setErrors, setSubmitError }) => {
      try {
        await onSave({
          name: values.name.trim(),
          email: values.email.trim().toLowerCase(),
          password: values.password,
          department: values.department.trim().toUpperCase(),
          designation: values.designation.trim(),
        });
      } catch (error) {
        const apiFields = fieldErrors(error);
        if (Object.keys(apiFields).length > 0) setErrors(apiFields);
        setSubmitError(errorMessage(error));
      }
    },
  });

  const formId = 'campusone-faculty-form';
  return (
    <Modal
      open
      onClose={form.isSubmitting ? undefined : onClose}
      title="Add faculty member"
      size="md"
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={form.isSubmitting}>
            Cancel
          </Button>
          <Button type="submit" form={formId} icon={Plus} isLoading={form.isSubmitting}>
            Create faculty
          </Button>
        </>
      }
    >
      <form id={formId} onSubmit={form.handleSubmit} className="space-y-4" noValidate>
        {form.submitError ? <FormAlert tone="danger">{form.submitError}</FormAlert> : null}
        <Field label="Full name" required error={form.errorFor('name')}>
          <TextInput
            name="name"
            placeholder="Dr. Rajesh Verma"
            value={form.values.name}
            onChange={form.handleChange('name')}
            hasError={Boolean(form.errorFor('name'))}
          />
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Email" required error={form.errorFor('email')}>
            <TextInput
              type="email"
              name="email"
              placeholder="rajesh.verma@campusone.edu"
              value={form.values.email}
              onChange={form.handleChange('email')}
              hasError={Boolean(form.errorFor('email'))}
            />
          </Field>
          <Field label="Initial password" required error={form.errorFor('password')}>
            <TextInput
              type="password"
              name="password"
              placeholder="Min 8 characters"
              value={form.values.password}
              onChange={form.handleChange('password')}
              hasError={Boolean(form.errorFor('password'))}
            />
          </Field>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Department" required error={form.errorFor('department')}>
            <Select
              name="department"
              value={form.values.department}
              onChange={form.handleChange('department')}
            >
              {departments.map((d) => (
                <option key={d.id} value={d.code}>
                  {d.code} — {d.name}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Designation" required error={form.errorFor('designation')}>
            <TextInput
              name="designation"
              value={form.values.designation}
              onChange={form.handleChange('designation')}
            />
          </Field>
        </div>
      </form>
    </Modal>
  );
};

export default function ClassesAcademicsPage() {
  useDocumentTitle();
  const { role, departmentScope, dashboardPath } = useAuth();
  const toast = useToast();

  const isAdmin = role === ROLES.ADMIN;
  const studentsBase = isAdmin ? paths.adminStudents : paths.authorityStudents;
  const timetableBase = isAdmin ? paths.adminTimetable : paths.authorityTimetable;

  const [tab, setTab] = useState('classes');
  const [classes, setClasses] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [courses, setCourses] = useState([]);
  const [faculty, setFaculty] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [loadError, setLoadError] = useState(null);

  const [classModal, setClassModal] = useState({ open: false, item: null });
  const [deptModal, setDeptModal] = useState({ open: false, item: null });
  const [courseModal, setCourseModal] = useState({ open: false, item: null });
  const [facultyModalOpen, setFacultyModalOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const fetchAll = useCallback(async (signal) => {
    const [clsList, deptList, courseList, facList] = await Promise.all([
      academicService.listClasses({}, { signal }),
      academicService.listDepartments({}, { signal }),
      academicService.listCourses({}, { signal }),
      academicService.listFaculty({}, { signal }),
    ]);
    return { classes: clsList, departments: deptList, courses: courseList, faculty: facList };
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    fetchAll(controller.signal)
      .then((res) => {
        setClasses(res.classes);
        setDepartments(res.departments);
        setCourses(res.courses);
        setFaculty(res.faculty);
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
        setClasses(res.classes);
        setDepartments(res.departments);
        setCourses(res.courses);
        setFaculty(res.faculty);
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

  const tabOptions = isAdmin
    ? [
        { value: 'classes', label: `Classes (${classes.length})`, icon: Layers },
        { value: 'departments', label: `Branches (${departments.length})`, icon: Building2 },
        { value: 'courses', label: `Subjects (${courses.length})`, icon: BookOpen },
        { value: 'faculty', label: `Faculty (${faculty.length})`, icon: Users },
      ]
    : [
        { value: 'classes', label: `Classes (${classes.length})`, icon: Layers },
        { value: 'courses', label: `Subjects (${courses.length})`, icon: BookOpen },
      ];

  const handleDeleteConfirm = async () => {
    if (!deleteTarget) return;
    setIsDeleting(true);
    try {
      if (deleteTarget.kind === 'class') await academicService.deleteClass(deleteTarget.id);
      if (deleteTarget.kind === 'department') await academicService.deleteDepartment(deleteTarget.id);
      if (deleteTarget.kind === 'course') await academicService.deleteCourse(deleteTarget.id);
      if (deleteTarget.kind === 'faculty') await academicService.deleteFaculty(deleteTarget.id);
      toast.info(`Deleted ${deleteTarget.label}.`, 'Deleted');
      setDeleteTarget(null);
      await reload({ silent: true });
    } catch (error) {
      toast.error(errorMessage(error), 'Could not delete item');
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <div>
      <PageHeader
        title={isAdmin ? 'Classes & Academic Master Data' : 'Classes & Branches'}
        description="Manage college classes categorized by course, branch, year and section, then open each class's timetable or student roster directly."
        breadcrumbs={[{ label: 'Overview', to: dashboardPath }, { label: 'Classes & Academics' }]}
        aside={
          role === ROLES.AUTHORITY && departmentScope ? (
            <Badge tone="info">Scope: {departmentScope}</Badge>
          ) : null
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
            {tab === 'classes' ? (
              <Button size="sm" icon={Plus} onClick={() => setClassModal({ open: true, item: null })}>
                Add class
              </Button>
            ) : null}
            {tab === 'departments' && isAdmin ? (
              <Button size="sm" icon={Plus} onClick={() => setDeptModal({ open: true, item: null })}>
                Add branch
              </Button>
            ) : null}
            {tab === 'courses' && isAdmin ? (
              <Button size="sm" icon={Plus} onClick={() => setCourseModal({ open: true, item: null })}>
                Add subject
              </Button>
            ) : null}
            {tab === 'faculty' && isAdmin ? (
              <Button size="sm" icon={Plus} onClick={() => setFacultyModalOpen(true)}>
                Add faculty
              </Button>
            ) : null}
          </>
        }
      />

      <div className="mb-6">
        <SegmentedControl label="Academic section" options={tabOptions} value={tab} onChange={setTab} />
      </div>

      {isLoading ? (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {[0, 1, 2].map((i) => (
            <Card key={i} className="p-5 space-y-3">
              <Skeleton className="h-5 w-44" />
              <Skeleton className="h-16 w-full" />
            </Card>
          ))}
        </div>
      ) : loadError ? (
        <ErrorState title="Could not load academic data" description={loadError.message} onRetry={reload} />
      ) : tab === 'classes' ? (
        classes.length === 0 ? (
          <EmptyState
            icon={Layers}
            title="No classes configured yet"
            description="Create a class (e.g. B.Tech CSE — Year 3 · Section A) to organize students and build class timetables."
            action={
              <Button icon={Plus} onClick={() => setClassModal({ open: true, item: null })}>
                Create first class
              </Button>
            }
          />
        ) : (
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {classes.map((cls) => (
              <Card key={cls.id} className="flex flex-col justify-between p-5">
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <Badge tone="beige">{cls.department?.code}</Badge>
                      <Badge tone="neutral">Year {cls.year}</Badge>
                      <Badge tone="outline">Sec {cls.section}</Badge>
                    </div>
                    <div className="flex items-center gap-0.5">
                      <IconButton
                        icon={Pencil}
                        label={`Edit ${cls.name}`}
                        onClick={() => setClassModal({ open: true, item: cls })}
                        className="size-8"
                      />
                      <IconButton
                        icon={Trash2}
                        label={`Delete ${cls.name}`}
                        variant="dangerGhost"
                        onClick={() =>
                          setDeleteTarget({ kind: 'class', id: cls.id, label: cls.name })
                        }
                        className="size-8"
                      />
                    </div>
                  </div>

                  <h3 className="mt-3 text-heading font-semibold text-ink">{cls.name}</h3>
                  <p className="mt-1 text-meta text-muted">
                    {cls.department?.name} · Session {cls.academic_year}
                    {cls.room ? ` · Room ${cls.room}` : ''}
                  </p>

                  <div className="mt-4 grid grid-cols-2 gap-2 rounded-card border border-line/60 bg-surface-muted p-3 text-center">
                    <div>
                      <p className="text-lg font-semibold text-ink tabular-nums">
                        {cls._count?.students ?? 0}
                      </p>
                      <p className="text-micro text-muted uppercase">Students</p>
                    </div>
                    <div>
                      <p className="text-lg font-semibold text-ink tabular-nums">
                        {cls._count?.timetable_slots ?? 0}
                      </p>
                      <p className="text-micro text-muted uppercase">Timetable Slots</p>
                    </div>
                  </div>
                </div>

                <div className="mt-4 flex flex-wrap gap-2 border-t border-line/60 pt-4">
                  <Link
                    to={`${studentsBase}?class_id=${cls.id}`}
                    className={buttonClasses({ variant: 'secondary', size: 'sm', className: 'flex-1' })}
                  >
                    <Users className="size-3.5" />
                    Students
                  </Link>
                  <Link
                    to={`${timetableBase}?class_id=${cls.id}`}
                    className={buttonClasses({ variant: 'primary', size: 'sm', className: 'flex-1' })}
                  >
                    <CalendarDays className="size-3.5" />
                    Timetable
                  </Link>
                </div>
              </Card>
            ))}
          </div>
        )
      ) : tab === 'departments' ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {departments.map((dept) => (
            <Card key={dept.id} className="p-5">
              <div className="flex items-start justify-between gap-2">
                <Badge tone="beige">{dept.code}</Badge>
                {isAdmin ? (
                  <div className="flex items-center gap-0.5">
                    <IconButton
                      icon={Pencil}
                      label={`Edit ${dept.name}`}
                      onClick={() => setDeptModal({ open: true, item: dept })}
                      className="size-8"
                    />
                    <IconButton
                      icon={Trash2}
                      label={`Delete ${dept.name}`}
                      variant="dangerGhost"
                      onClick={() =>
                        setDeleteTarget({ kind: 'department', id: dept.id, label: dept.name })
                      }
                      className="size-8"
                    />
                  </div>
                ) : null}
              </div>
              <h3 className="mt-3 text-heading font-semibold text-ink">{dept.name}</h3>
              <p className="mt-1 text-meta text-muted">{dept._count?.courses ?? 0} subjects</p>
            </Card>
          ))}
        </div>
      ) : tab === 'courses' ? (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] border-collapse text-left">
              <thead>
                <tr className="border-b border-line/70 bg-canvas-deep text-micro font-semibold text-muted uppercase">
                  <th className="px-4 py-3">Code</th>
                  <th className="px-4 py-3">Subject Name</th>
                  <th className="px-4 py-3">Branch</th>
                  <th className="px-4 py-3">Credits</th>
                  {isAdmin ? <th className="px-4 py-3 text-right">Actions</th> : null}
                </tr>
              </thead>
              <tbody className="divide-y divide-line/60 text-body">
                {courses.map((course) => (
                  <tr key={course.id}>
                    <td className="px-4 py-3.5">
                      <Badge tone="beige">{course.code}</Badge>
                    </td>
                    <td className="px-4 py-3.5 font-semibold text-ink">{course.name}</td>
                    <td className="px-4 py-3.5 text-muted">{course.department?.code}</td>
                    <td className="px-4 py-3.5 tabular-nums">{course.credits}</td>
                    {isAdmin ? (
                      <td className="px-4 py-3.5 text-right">
                        <IconButton
                          icon={Pencil}
                          label={`Edit ${course.code}`}
                          onClick={() => setCourseModal({ open: true, item: course })}
                          className="size-8"
                        />
                        <IconButton
                          icon={Trash2}
                          label={`Delete ${course.code}`}
                          variant="dangerGhost"
                          onClick={() =>
                            setDeleteTarget({ kind: 'course', id: course.id, label: course.code })
                          }
                          className="size-8"
                        />
                      </td>
                    ) : null}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      ) : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] border-collapse text-left">
              <thead>
                <tr className="border-b border-line/70 bg-canvas-deep text-micro font-semibold text-muted uppercase">
                  <th className="px-4 py-3">Faculty Member</th>
                  <th className="px-4 py-3">Department</th>
                  <th className="px-4 py-3">Designation</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line/60 text-body">
                {faculty.map((member) => (
                  <tr key={member.id}>
                    <td className="px-4 py-3.5">
                      <p className="font-semibold text-ink">{member.user?.name}</p>
                      <p className="text-meta text-muted">{member.user?.email}</p>
                    </td>
                    <td className="px-4 py-3.5">
                      <Badge tone="beige">{member.department}</Badge>
                    </td>
                    <td className="px-4 py-3.5 text-muted">{member.designation}</td>
                    <td className="px-4 py-3.5 text-right">
                      <IconButton
                        icon={Trash2}
                        label={`Remove ${member.user?.name}`}
                        variant="dangerGhost"
                        onClick={() =>
                          setDeleteTarget({
                            kind: 'faculty',
                            id: member.id,
                            label: member.user?.name ?? 'faculty',
                          })
                        }
                        className="size-8"
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {classModal.open ? (
        <ClassModalForm
          key={classModal.item?.id ?? 'new-class'}
          cls={classModal.item}
          departments={departments}
          onClose={() => setClassModal({ open: false, item: null })}
          onSave={async (payload) => {
            if (classModal.item) {
              await academicService.updateClass(classModal.item.id, payload);
              toast.success('Class updated.', 'Class saved');
            } else {
              await academicService.createClass(payload);
              toast.success('Class created.', 'Class added');
            }
            setClassModal({ open: false, item: null });
            await reload({ silent: true });
          }}
        />
      ) : null}

      {deptModal.open && isAdmin ? (
        <DepartmentModalForm
          key={deptModal.item?.id ?? 'new-dept'}
          dept={deptModal.item}
          onClose={() => setDeptModal({ open: false, item: null })}
          onSave={async (payload) => {
            if (deptModal.item) {
              await academicService.updateDepartment(deptModal.item.id, payload);
              toast.success('Department updated.', 'Saved');
            } else {
              await academicService.createDepartment(payload);
              toast.success('Department created.', 'Added');
            }
            setDeptModal({ open: false, item: null });
            await reload({ silent: true });
          }}
        />
      ) : null}

      {courseModal.open && isAdmin ? (
        <CourseModalForm
          key={courseModal.item?.id ?? 'new-course'}
          course={courseModal.item}
          departments={departments}
          onClose={() => setCourseModal({ open: false, item: null })}
          onSave={async (payload) => {
            if (courseModal.item) {
              await academicService.updateCourse(courseModal.item.id, payload);
              toast.success('Subject updated.', 'Saved');
            } else {
              await academicService.createCourse(payload);
              toast.success('Subject created.', 'Added');
            }
            setCourseModal({ open: false, item: null });
            await reload({ silent: true });
          }}
        />
      ) : null}

      {facultyModalOpen && isAdmin ? (
        <FacultyModalForm
          departments={departments}
          onClose={() => setFacultyModalOpen(false)}
          onSave={async (payload) => {
            await academicService.createFaculty(payload);
            toast.success('Faculty account created.', 'Added');
            setFacultyModalOpen(false);
            await reload({ silent: true });
          }}
        />
      ) : null}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDeleteConfirm}
        isConfirming={isDeleting}
        title={`Delete ${deleteTarget?.label ?? 'record'}?`}
        description="This change is recorded in the CampusOne audit log."
        confirmLabel="Delete"
      />
    </div>
  );
}
