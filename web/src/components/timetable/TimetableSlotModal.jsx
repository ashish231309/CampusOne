import { useState } from 'react';
import { CalendarPlus, Save, TriangleAlert } from 'lucide-react';

import { Button } from '../ui/Button.jsx';
import { Field, Select, TextInput } from '../ui/Field.jsx';
import { Modal } from '../ui/Modal.jsx';
import { FormAlert } from '../ui/States.jsx';
import {
  TIME_24H_REGEX,
  TIMETABLE_DAYS,
  timeToMinutes,
} from '../../constants/timetable.js';
import { useForm } from '../../hooks/useForm.js';
import { errorMessage, fieldErrors } from '../../utils/apiErrors.js';
import { pattern, required } from '../../utils/validation.js';

const schema = {
  course_id: [required('Select a course.')],
  faculty_id: [required('Select a faculty member.')],
  day: [required('Select a day of the week.')],
  start_time: [
    required('Enter a start time.'),
    pattern(TIME_24H_REGEX, 'Use 24-hour HH:MM format (e.g. 09:00).'),
  ],
  end_time: [
    required('Enter an end time.'),
    pattern(TIME_24H_REGEX, 'Use 24-hour HH:MM format (e.g. 10:00).'),
    (value, values) => {
      const start = timeToMinutes(values.start_time);
      const end = timeToMinutes(value);
      if (start !== null && end !== null && end <= start) {
        return 'End time must be later than start time.';
      }
      return undefined;
    },
  ],
  room: [required('Enter a room or lab number.')],
  section: [required('Enter a class section.')],
};

const buildInitialValues = (slot, courses, faculty, classes, defaultClassId) => {
  if (slot) {
    return {
      class_id: slot.class_id ?? '',
      course_id: slot.course_id ?? '',
      faculty_id: slot.faculty_id ?? '',
      day: slot.day ?? 'Monday',
      start_time: slot.start_time ?? '09:00',
      end_time: slot.end_time ?? '10:00',
      room: slot.room ?? '',
      section: slot.section ?? 'A',
    };
  }
  const chosenClass = classes.find((c) => c.id === defaultClassId) ?? null;
  return {
    class_id: chosenClass?.id ?? '',
    course_id: courses[0]?.id ?? '',
    faculty_id: faculty[0]?.id ?? '',
    day: 'Monday',
    start_time: '09:00',
    end_time: '10:00',
    room: chosenClass?.room ?? '',
    section: chosenClass?.section ?? 'A',
  };
};

const TimetableSlotForm = ({ slot, courses, faculty, classes, defaultClassId, onClose, onSave }) => {
  const isEditing = Boolean(slot);
  const [conflicts, setConflicts] = useState([]);

  const form = useForm({
    initialValues: buildInitialValues(slot, courses, faculty, classes, defaultClassId),
    schema,
    onSubmit: async (values, { setErrors, setSubmitError }) => {
      setConflicts([]);
      try {
        await onSave({
          class_id: values.class_id || null,
          course_id: values.course_id,
          faculty_id: values.faculty_id,
          day: values.day,
          start_time: values.start_time.trim(),
          end_time: values.end_time.trim(),
          room: values.room.trim(),
          section: values.section.trim().toUpperCase(),
        });
      } catch (error) {
        const apiFieldErrors = fieldErrors(error);
        const conflictList = Array.isArray(error?.details?.conflicts)
          ? error.details.conflicts
          : [];

        setConflicts(conflictList);
        setSubmitError(errorMessage(error));
        if (Object.keys(apiFieldErrors).length > 0) {
          setErrors(apiFieldErrors);
        }
      }
    },
  });

  const handleClassChange = (event) => {
    const selectedId = event.target.value;
    form.setField('class_id', selectedId);
    const chosen = classes.find((c) => c.id === selectedId);
    if (chosen) {
      form.setField('section', chosen.section);
      if (chosen.room && !form.values.room) {
        form.setField('room', chosen.room);
      }
    }
  };

  const formId = 'campusone-timetable-slot-form';

  return (
    <Modal
      open
      onClose={form.isSubmitting ? undefined : onClose}
      title={isEditing ? 'Edit timetable slot' : 'Add timetable slot'}
      description={
        isEditing
          ? 'Update the lecture schedule. Faculty and room availability are validated automatically.'
          : 'Assign a course, faculty member, room and time slot. Overlapping faculty or room bookings are blocked.'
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
            icon={isEditing ? Save : CalendarPlus}
            isLoading={form.isSubmitting}
          >
            {isEditing ? 'Save changes' : 'Create slot'}
          </Button>
        </>
      }
    >
      <form id={formId} onSubmit={form.handleSubmit} className="space-y-4" noValidate>
        {form.submitError ? <FormAlert tone="danger">{form.submitError}</FormAlert> : null}

        {conflicts.length > 0 ? (
          <div
            role="alert"
            className="rounded-card border border-warning/40 bg-warning/[0.08] px-4 py-3 text-label text-ink"
          >
            <div className="flex items-center gap-2 font-semibold text-warning-ink">
              <TriangleAlert className="size-4 shrink-0" aria-hidden="true" />
              Conflicting schedule entries detected
            </div>
            <ul className="mt-2 list-disc space-y-1 pl-5 text-meta text-ink/90">
              {conflicts.map((conflict, index) => (
                <li key={`${conflict.conflictingSlotId ?? index}-${conflict.type}`}>
                  <span className="font-semibold uppercase">{conflict.type}:</span>{' '}
                  {conflict.message}
                </li>
              ))}
            </ul>
          </div>
        ) : null}

        {classes.length > 0 ? (
          <Field
            label="Class / Cohort (optional)"
            hint="Assign this lecture to a specific class section."
          >
            <Select name="class_id" value={form.values.class_id} onChange={handleClassChange}>
              <option value="">Any class matching course &amp; section</option>
              {classes.map((cls) => (
                <option key={cls.id} value={cls.id}>
                  {cls.name} ({cls.department?.code})
                </option>
              ))}
            </Select>
          </Field>
        ) : null}

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Course" required error={form.errorFor('course_id')}>
            <Select
              name="course_id"
              value={form.values.course_id}
              onChange={form.handleChange('course_id')}
              onBlur={form.handleBlur('course_id')}
              hasError={Boolean(form.errorFor('course_id'))}
            >
              <option value="">Select a course…</option>
              {courses.map((course) => (
                <option key={course.id} value={course.id}>
                  {course.code} — {course.name}
                  {course.department?.code ? ` (${course.department.code})` : ''}
                </option>
              ))}
            </Select>
          </Field>

          <Field label="Faculty member" required error={form.errorFor('faculty_id')}>
            <Select
              name="faculty_id"
              value={form.values.faculty_id}
              onChange={form.handleChange('faculty_id')}
              onBlur={form.handleBlur('faculty_id')}
              hasError={Boolean(form.errorFor('faculty_id'))}
            >
              <option value="">Select faculty…</option>
              {faculty.map((member) => (
                <option key={member.id} value={member.id}>
                  {member.user?.name ?? member.id} ({member.department})
                </option>
              ))}
            </Select>
          </Field>
        </div>

        <div className="grid gap-4 sm:grid-cols-3">
          <Field label="Day" required error={form.errorFor('day')}>
            <Select
              name="day"
              value={form.values.day}
              onChange={form.handleChange('day')}
              onBlur={form.handleBlur('day')}
              hasError={Boolean(form.errorFor('day'))}
            >
              {TIMETABLE_DAYS.map((day) => (
                <option key={day} value={day}>
                  {day}
                </option>
              ))}
            </Select>
          </Field>

          <Field label="Start time" required error={form.errorFor('start_time')}>
            <TextInput
              type="time"
              name="start_time"
              value={form.values.start_time}
              onChange={form.handleChange('start_time')}
              onBlur={form.handleBlur('start_time')}
              hasError={Boolean(form.errorFor('start_time'))}
            />
          </Field>

          <Field label="End time" required error={form.errorFor('end_time')}>
            <TextInput
              type="time"
              name="end_time"
              value={form.values.end_time}
              onChange={form.handleChange('end_time')}
              onBlur={form.handleBlur('end_time')}
              hasError={Boolean(form.errorFor('end_time'))}
            />
          </Field>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field
            label="Room / Lab"
            required
            hint="Example: LH-201 or LAB-104"
            error={form.errorFor('room')}
          >
            <TextInput
              type="text"
              name="room"
              placeholder="LH-201"
              value={form.values.room}
              onChange={form.handleChange('room')}
              onBlur={form.handleBlur('room')}
              hasError={Boolean(form.errorFor('room'))}
            />
          </Field>

          <Field
            label="Section"
            required
            hint="Example: A, B, or CS-A"
            error={form.errorFor('section')}
          >
            <TextInput
              type="text"
              name="section"
              placeholder="A"
              value={form.values.section}
              onChange={form.handleChange('section')}
              onBlur={form.handleBlur('section')}
              hasError={Boolean(form.errorFor('section'))}
            />
          </Field>
        </div>
      </form>
    </Modal>
  );
};

export const TimetableSlotModal = ({
  open,
  onClose,
  slot = null,
  courses = [],
  faculty = [],
  classes = [],
  defaultClassId = '',
  onSave,
}) => {
  if (!open) return null;

  return (
    <TimetableSlotForm
      key={slot?.id ?? `create-slot-${defaultClassId || 'all'}`}
      slot={slot}
      courses={courses}
      faculty={faculty}
      classes={classes}
      defaultClassId={defaultClassId}
      onClose={onClose}
      onSave={onSave}
    />
  );
};
