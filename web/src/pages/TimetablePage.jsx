import { useCallback, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { CalendarDays, CalendarPlus, LayoutGrid, List, RefreshCw, RotateCcw } from 'lucide-react';

import { PageHeader } from '../components/layout/PageHeader.jsx';
import { TimetableSlotModal } from '../components/timetable/TimetableSlotModal.jsx';
import { WeeklyTimetableGrid } from '../components/timetable/WeeklyTimetableGrid.jsx';
import { Badge } from '../components/ui/Badge.jsx';
import { Button } from '../components/ui/Button.jsx';
import { Card } from '../components/ui/Card.jsx';
import { ConfirmDialog } from '../components/ui/ConfirmDialog.jsx';
import { Select } from '../components/ui/Field.jsx';
import { SearchInput } from '../components/ui/SearchInput.jsx';
import { SegmentedControl } from '../components/ui/SegmentedControl.jsx';
import { Skeleton } from '../components/ui/Skeleton.jsx';
import { EmptyState, ErrorState } from '../components/ui/States.jsx';
import { ROLES } from '../constants/roles.js';
import { TIMETABLE_DAYS } from '../constants/timetable.js';
import { useAuth } from '../context/authContext.js';
import { useToast } from '../context/toastContext.js';
import { useDocumentTitle } from '../hooks/useDocumentTitle.js';
import { academicService } from '../services/academicService.js';
import { timetableService } from '../services/timetableService.js';
import { describeLoadError, errorMessage } from '../utils/apiErrors.js';

const VIEW_OPTIONS = [
  { value: 'grid', label: 'Weekly grid', icon: LayoutGrid },
  { value: 'list', label: 'List view', icon: List },
];

export default function TimetablePage() {
  useDocumentTitle();
  const { user, role, departmentScope, dashboardPath } = useAuth();
  const toast = useToast();
  const [searchParams, setSearchParams] = useSearchParams();

  const canManage = role === ROLES.AUTHORITY || role === ROLES.ADMIN;

  const [slots, setSlots] = useState([]);
  const [courses, setCourses] = useState([]);
  const [faculty, setFaculty] = useState([]);
  const [classes, setClasses] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [loadError, setLoadError] = useState(null);

  const [viewMode, setViewMode] = useState('grid');
  const [dayFilter, setDayFilter] = useState('');
  const [sectionFilter, setSectionFilter] = useState('');
  const [classFilter, setClassFilter] = useState(() => searchParams.get('class_id') ?? '');
  const [searchTerm, setSearchTerm] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [editingSlot, setEditingSlot] = useState(null);
  const [deletingSlot, setDeletingSlot] = useState(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const fetchTimetableData = useCallback(
    async (signal) => {
      const requests = [timetableService.list({}, { signal })];
      if (canManage) {
        requests.push(
          academicService.listCourses({}, { signal }),
          academicService.listFaculty({}, { signal }),
          academicService.listClasses({}, { signal }),
        );
      }

      const [fetchedSlots, fetchedCourses, fetchedFaculty, fetchedClasses] = await Promise.all(
        requests,
      );
      return {
        slots: fetchedSlots ?? [],
        courses: canManage ? (fetchedCourses ?? []) : null,
        faculty: canManage ? (fetchedFaculty ?? []) : null,
        classes: canManage ? (fetchedClasses ?? []) : null,
      };
    },
    [canManage],
  );

  useEffect(() => {
    const controller = new AbortController();

    fetchTimetableData(controller.signal)
      .then((result) => {
        setSlots(result.slots);
        if (result.courses !== null) setCourses(result.courses);
        if (result.faculty !== null) setFaculty(result.faculty);
        if (result.classes !== null) setClasses(result.classes);
        setLoadError(null);
      })
      .catch((error) => {
        if (!error?.isCancelled && !controller.signal.aborted) {
          setLoadError(describeLoadError(error));
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setIsLoading(false);
        }
      });

    return () => controller.abort();
  }, [fetchTimetableData]);

  const reloadTimetable = useCallback(
    async ({ silent = false } = {}) => {
      if (silent) {
        setIsRefreshing(true);
      } else {
        setIsLoading(true);
      }
      setLoadError(null);

      try {
        const result = await fetchTimetableData();
        setSlots(result.slots);
        if (result.courses !== null) setCourses(result.courses);
        if (result.faculty !== null) setFaculty(result.faculty);
        if (result.classes !== null) setClasses(result.classes);
      } catch (error) {
        if (!error?.isCancelled) {
          setLoadError(describeLoadError(error));
        }
      } finally {
        setIsLoading(false);
        setIsRefreshing(false);
      }
    },
    [fetchTimetableData],
  );

  const sections = useMemo(() => {
    const unique = new Set(slots.map((item) => item.section).filter(Boolean));
    return [...unique].sort();
  }, [slots]);

  const filteredSlots = useMemo(() => {
    const query = searchTerm.trim().toLowerCase();
    return slots.filter((slot) => {
      if (dayFilter && slot.day !== dayFilter) return false;
      if (sectionFilter && slot.section !== sectionFilter) return false;
      if (classFilter && slot.class_id !== classFilter) return false;
      if (!query) return true;

      const haystack = [
        slot.course?.code,
        slot.course?.name,
        slot.course?.department?.code,
        slot.class_section?.name,
        slot.faculty?.user?.name,
        slot.room,
        slot.section,
        slot.day,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();

      return haystack.includes(query);
    });
  }, [slots, dayFilter, sectionFilter, classFilter, searchTerm]);

  const hasActiveFilters = Boolean(dayFilter || sectionFilter || classFilter || searchTerm.trim());

  const resetFilters = () => {
    setDayFilter('');
    setSectionFilter('');
    setClassFilter('');
    setSearchTerm('');
    if (searchParams.has('class_id')) setSearchParams({});
  };

  const handleOpenCreate = () => {
    setEditingSlot(null);
    setModalOpen(true);
  };

  const handleOpenEdit = (slot) => {
    setEditingSlot(slot);
    setModalOpen(true);
  };

  const handleSaveSlot = async (payload) => {
    if (editingSlot) {
      await timetableService.update(editingSlot.id, payload);
      toast.success('Timetable slot updated.', 'Schedule updated');
    } else {
      await timetableService.create(payload);
      toast.success('New timetable slot added to the weekly schedule.', 'Slot created');
    }
    setModalOpen(false);
    setEditingSlot(null);
    await reloadTimetable({ silent: true });
  };

  const handleConfirmDelete = async () => {
    if (!deletingSlot) return;
    setIsDeleting(true);
    try {
      await timetableService.remove(deletingSlot.id);
      toast.info('Timetable slot removed from the schedule.', 'Slot deleted');
      setDeletingSlot(null);
      await reloadTimetable({ silent: true });
    } catch (error) {
      toast.error(errorMessage(error), 'Could not delete slot');
    } finally {
      setIsDeleting(false);
    }
  };

  const headerDescription = useMemo(() => {
    if (role === ROLES.STUDENT) {
      const profile = user?.student_profile;
      return profile
        ? `Read-only weekly lecture grid for ${profile.department} · Section ${profile.section}.`
        : 'Read-only weekly lecture grid scoped to your enrolled class section.';
    }
    if (role === ROLES.FACULTY) {
      return 'Read-only weekly teaching schedule showing your assigned lectures, sections and rooms.';
    }
    if (role === ROLES.AUTHORITY) {
      return String(departmentScope ?? '').toUpperCase() === 'ALL'
        ? 'Manage weekly timetables across all departments with automatic faculty and room conflict detection.'
        : `Manage weekly timetables for ${departmentScope} with automatic faculty and room conflict detection.`;
    }
    return 'Manage campus-wide master timetables across all departments with faculty and room conflict checks.';
  }, [role, user, departmentScope]);

  return (
    <div>
      <PageHeader
        title={canManage ? 'Timetable Management' : 'Weekly Timetable'}
        description={headerDescription}
        breadcrumbs={[
          { label: 'Overview', to: dashboardPath },
          { label: canManage ? 'Timetable manager' : 'Timetable' },
        ]}
        aside={
          <div className="flex flex-wrap items-center gap-2">
            <Badge tone={canManage ? 'beige' : 'neutral'}>
              {canManage ? 'Editable · Conflict-checked' : 'Read-only view'}
            </Badge>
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
              onClick={() => reloadTimetable({ silent: true })}
            >
              Refresh
            </Button>

            {canManage ? (
              <Button variant="primary" size="sm" icon={CalendarPlus} onClick={handleOpenCreate}>
                Add timetable slot
              </Button>
            ) : null}
          </>
        }
      />

      <Card className="mb-6 p-4">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className={`grid flex-1 gap-3 ${canManage && classes.length > 0 ? 'sm:grid-cols-4' : 'sm:grid-cols-3'}`}>
            <SearchInput
              value={searchTerm}
              onChange={(event) => setSearchTerm(event.target.value)}
              onClear={() => setSearchTerm('')}
              placeholder="Search course, room or faculty…"
              aria-label="Search timetable"
            />

            {canManage && classes.length > 0 ? (
              <Select
                aria-label="Filter by class"
                value={classFilter}
                isActive={Boolean(classFilter)}
                onChange={(event) => setClassFilter(event.target.value)}
              >
                <option value="">All classes</option>
                {classes.map((cls) => (
                  <option key={cls.id} value={cls.id}>
                    {cls.name}
                  </option>
                ))}
              </Select>
            ) : null}

            <Select
              aria-label="Filter by day"
              value={dayFilter}
              isActive={Boolean(dayFilter)}
              onChange={(event) => setDayFilter(event.target.value)}
            >
              <option value="">All days (Mon–Sat)</option>
              {TIMETABLE_DAYS.map((day) => (
                <option key={day} value={day}>
                  {day}
                </option>
              ))}
            </Select>

            <Select
              aria-label="Filter by section"
              value={sectionFilter}
              isActive={Boolean(sectionFilter)}
              onChange={(event) => setSectionFilter(event.target.value)}
            >
              <option value="">All sections</option>
              {sections.map((sec) => (
                <option key={sec} value={sec}>
                  Section {sec}
                </option>
              ))}
            </Select>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 lg:justify-end">
            {hasActiveFilters ? (
              <Button variant="ghost" size="sm" icon={RotateCcw} onClick={resetFilters}>
                Reset
              </Button>
            ) : null}

            <SegmentedControl
              label="Timetable view mode"
              options={VIEW_OPTIONS}
              value={viewMode}
              onChange={setViewMode}
            />
          </div>
        </div>
      </Card>

      {isLoading ? (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {TIMETABLE_DAYS.map((day) => (
            <Card key={day} className="p-4 space-y-3">
              <Skeleton className="h-6 w-32" />
              <Skeleton className="h-28 w-full rounded-card" />
              <Skeleton className="h-28 w-full rounded-card" />
            </Card>
          ))}
        </div>
      ) : loadError ? (
        <ErrorState
          title="Could not load the timetable"
          description={loadError.message}
          onRetry={() => reloadTimetable()}
        />
      ) : slots.length === 0 ? (
        <EmptyState
          icon={CalendarDays}
          title="No timetable slots scheduled yet"
          description={
            canManage
              ? 'Create the first lecture slot to start building the weekly schedule. Faculty and room overlaps are verified automatically.'
              : 'Your weekly timetable has not been published yet. Check back once your department publishes the schedule.'
          }
          action={
            canManage ? (
              <Button icon={CalendarPlus} onClick={handleOpenCreate}>
                Add first slot
              </Button>
            ) : null
          }
        />
      ) : filteredSlots.length === 0 ? (
        <EmptyState
          icon={CalendarDays}
          title="No timetable slots match those filters"
          description="Try clearing the search query, day filter or section filter to see the full schedule."
          action={
            <Button variant="secondary" icon={RotateCcw} onClick={resetFilters}>
              Clear filters
            </Button>
          }
        />
      ) : (
        <WeeklyTimetableGrid
          slots={filteredSlots}
          viewMode={viewMode}
          canManage={canManage}
          selectedDay={dayFilter}
          onEdit={handleOpenEdit}
          onDelete={setDeletingSlot}
        />
      )}

      {canManage ? (
        <>
          <TimetableSlotModal
            open={modalOpen}
            onClose={() => {
              setModalOpen(false);
              setEditingSlot(null);
            }}
            slot={editingSlot}
            courses={courses}
            faculty={faculty}
            classes={classes}
            defaultClassId={classFilter}
            onSave={handleSaveSlot}
          />

          <ConfirmDialog
            open={Boolean(deletingSlot)}
            onClose={() => setDeletingSlot(null)}
            onConfirm={handleConfirmDelete}
            isConfirming={isDeleting}
            title="Remove timetable slot?"
            description={
              deletingSlot
                ? `Remove ${deletingSlot.course?.code ?? 'this class'} on ${deletingSlot.day} (${deletingSlot.start_time}–${deletingSlot.end_time}) in ${deletingSlot.room}? This action is recorded in the audit log.`
                : ''
            }
            confirmLabel="Delete slot"
          />
        </>
      ) : null}
    </div>
  );
}
