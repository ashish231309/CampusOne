import { Clock, MapPin, Pencil, Trash2, User } from 'lucide-react';

import { Badge } from '../ui/Badge.jsx';
import { IconButton } from '../ui/Button.jsx';
import { Card } from '../ui/Card.jsx';
import {
  DAY_SHORT_LABELS,
  TIMETABLE_DAYS,
  formatTimeRange,
} from '../../constants/timetable.js';
import { cx } from '../../utils/cx.js';

const groupSlotsByDay = (slots) => {
  const grouped = Object.fromEntries(TIMETABLE_DAYS.map((day) => [day, []]));
  for (const slot of slots) {
    if (grouped[slot.day]) {
      grouped[slot.day].push(slot);
    }
  }
  return grouped;
};

const SlotCard = ({ slot, canManage, onEdit, onDelete }) => (
  <article className="group rounded-card border border-line/70 bg-surface p-3.5 shadow-card transition-shadow duration-150 hover:shadow-raised">
    <div className="flex items-start justify-between gap-2">
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-1.5">
          <Badge tone="beige">{slot.course?.code ?? 'COURSE'}</Badge>
          <Badge tone="neutral">Sec {slot.section}</Badge>
        </div>
        <h3 className="mt-2 text-body leading-snug font-semibold text-ink">
          {slot.course?.name ?? 'Scheduled lecture'}
        </h3>
      </div>

      {canManage ? (
        <div className="flex shrink-0 items-center gap-0.5">
          <IconButton
            icon={Pencil}
            label={`Edit ${slot.course?.code ?? 'slot'}`}
            onClick={() => onEdit?.(slot)}
            className="size-8"
          />
          <IconButton
            icon={Trash2}
            label={`Delete ${slot.course?.code ?? 'slot'}`}
            variant="dangerGhost"
            onClick={() => onDelete?.(slot)}
            className="size-8"
          />
        </div>
      ) : null}
    </div>

    <dl className="mt-3 space-y-1.5 border-t border-line/50 pt-2.5 text-meta text-muted">
      <div className="flex items-center gap-2">
        <Clock className="size-3.5 shrink-0 text-charcoal/70" aria-hidden="true" />
        <dt className="sr-only">Time</dt>
        <dd className="font-semibold text-charcoal tabular-nums">
          {formatTimeRange(slot.start_time, slot.end_time)}
        </dd>
      </div>

      <div className="flex items-center gap-2">
        <MapPin className="size-3.5 shrink-0 text-charcoal/70" aria-hidden="true" />
        <dt className="sr-only">Room</dt>
        <dd className="truncate">{slot.room}</dd>
      </div>

      <div className="flex items-center gap-2">
        <User className="size-3.5 shrink-0 text-charcoal/70" aria-hidden="true" />
        <dt className="sr-only">Faculty</dt>
        <dd className="truncate">
          {slot.faculty?.user?.name ?? 'Assigned faculty'}
          {slot.course?.department?.code ? ` · ${slot.course.department.code}` : ''}
        </dd>
      </div>
    </dl>
  </article>
);

export const WeeklyTimetableGrid = ({
  slots = [],
  viewMode = 'grid',
  canManage = false,
  onEdit,
  onDelete,
  selectedDay = '',
}) => {
  const grouped = groupSlotsByDay(slots);
  const visibleDays = selectedDay ? [selectedDay] : TIMETABLE_DAYS;

  if (viewMode === 'list') {
    return (
      <Card className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] border-collapse text-left">
            <thead>
              <tr className="border-b border-line/70 bg-canvas-deep text-micro font-semibold text-muted uppercase">
                <th className="px-4 py-3">Day</th>
                <th className="px-4 py-3">Time</th>
                <th className="px-4 py-3">Course</th>
                <th className="px-4 py-3">Section</th>
                <th className="px-4 py-3">Room</th>
                <th className="px-4 py-3">Faculty</th>
                {canManage ? <th className="px-4 py-3 text-right">Actions</th> : null}
              </tr>
            </thead>
            <tbody className="divide-y divide-line/60 text-body">
              {slots.map((slot) => (
                <tr key={slot.id} className="transition-colors hover:bg-canvas/60">
                  <td className="px-4 py-3.5 font-semibold text-ink">{slot.day}</td>
                  <td className="px-4 py-3.5 font-medium text-charcoal tabular-nums">
                    {formatTimeRange(slot.start_time, slot.end_time)}
                  </td>
                  <td className="px-4 py-3.5">
                    <div className="flex items-center gap-2">
                      <Badge tone="beige">{slot.course?.code ?? 'COURSE'}</Badge>
                      <span className="font-medium text-ink">{slot.course?.name ?? '—'}</span>
                    </div>
                  </td>
                  <td className="px-4 py-3.5">
                    <Badge tone="neutral">{slot.section}</Badge>
                  </td>
                  <td className="px-4 py-3.5 text-muted">{slot.room}</td>
                  <td className="px-4 py-3.5 text-muted">
                    {slot.faculty?.user?.name ?? '—'}
                    {slot.course?.department?.code ? (
                      <span className="ml-1.5 text-meta text-muted/80">
                        ({slot.course.department.code})
                      </span>
                    ) : null}
                  </td>
                  {canManage ? (
                    <td className="px-4 py-3.5 text-right">
                      <div className="inline-flex items-center gap-1">
                        <IconButton
                          icon={Pencil}
                          label={`Edit ${slot.course?.code ?? 'slot'}`}
                          onClick={() => onEdit?.(slot)}
                          className="size-8"
                        />
                        <IconButton
                          icon={Trash2}
                          label={`Delete ${slot.course?.code ?? 'slot'}`}
                          variant="dangerGhost"
                          onClick={() => onDelete?.(slot)}
                          className="size-8"
                        />
                      </div>
                    </td>
                  ) : null}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    );
  }

  return (
    <div
      className={cx(
        'grid gap-4',
        visibleDays.length === 1
          ? 'grid-cols-1 max-w-2xl'
          : 'grid-cols-1 md:grid-cols-2 xl:grid-cols-3',
      )}
    >
      {visibleDays.map((day) => {
        const daySlots = grouped[day] ?? [];
        return (
          <section
            key={day}
            aria-label={`${day} timetable`}
            className="flex flex-col overflow-hidden rounded-panel border border-line/70 bg-surface-muted shadow-card"
          >
            <header className="flex items-center justify-between gap-2 border-b border-line/70 bg-canvas-deep px-4 py-3">
              <div className="flex items-center gap-2">
                <span className="grid size-7 place-items-center rounded-chip bg-beige text-micro font-bold text-charcoal uppercase">
                  {DAY_SHORT_LABELS[day]}
                </span>
                <h2 className="text-subheading font-semibold text-ink">{day}</h2>
              </div>
              <Badge tone={daySlots.length ? 'neutral' : 'outline'}>
                {daySlots.length} {daySlots.length === 1 ? 'slot' : 'slots'}
              </Badge>
            </header>

            <div className="flex-1 space-y-3 p-3.5">
              {daySlots.length > 0 ? (
                daySlots.map((slot) => (
                  <SlotCard
                    key={slot.id}
                    slot={slot}
                    canManage={canManage}
                    onEdit={onEdit}
                    onDelete={onDelete}
                  />
                ))
              ) : (
                <div className="grid min-h-[112px] place-items-center rounded-card border border-dashed border-line/80 bg-surface/60 px-4 py-6 text-center">
                  <p className="text-meta text-muted">No classes scheduled for {day}.</p>
                </div>
              )}
            </div>
          </section>
        );
      })}
    </div>
  );
};
