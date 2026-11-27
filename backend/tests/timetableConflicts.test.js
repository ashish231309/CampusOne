import { describe, expect, test } from '@jest/globals';

import { detectTimetableConflicts } from '../src/services/timetableService.js';

describe('Timetable Conflict Engine', () => {
  const existingSlots = [
    {
      id: 'slot_1',
      day: 'Monday',
      start_time: '09:00',
      end_time: '10:00',
      room: 'LH-201',
      faculty_id: 'fac_cse_1',
      section: 'A',
      course: { code: 'CS301' },
      faculty: { user: { name: 'Dr. Arvind Tiwari' } },
    },
  ];

  test('blocks faculty double-booking across overlapping time ranges', () => {
    const result = detectTimetableConflicts(
      {
        day: 'Monday',
        start_time: '09:30',
        end_time: '10:30',
        room: 'LH-205',
        faculty_id: 'fac_cse_1',
      },
      existingSlots,
    );
    expect(result.conflicts).toHaveLength(1);
    expect(result.conflicts[0].type).toBe('faculty');
    expect(result.fieldErrors.faculty_id).toBeTruthy();
  });

  test('blocks room double-booking case-insensitively', () => {
    const result = detectTimetableConflicts(
      {
        day: 'Monday',
        start_time: '09:15',
        end_time: '09:45',
        room: 'lh-201',
        faculty_id: 'fac_cse_2',
      },
      existingSlots,
    );
    expect(result.conflicts).toHaveLength(1);
    expect(result.conflicts[0].type).toBe('room');
    expect(result.fieldErrors.room).toBeTruthy();
  });

  test('permits adjacent non-overlapping slots for same faculty and room', () => {
    const result = detectTimetableConflicts(
      {
        day: 'Monday',
        start_time: '10:00',
        end_time: '11:00',
        room: 'LH-201',
        faculty_id: 'fac_cse_1',
      },
      existingSlots,
    );
    expect(result.conflicts).toHaveLength(0);
  });

  test('excludes self slot ID when updating an existing slot', () => {
    const result = detectTimetableConflicts(
      {
        day: 'Monday',
        start_time: '09:00',
        end_time: '10:00',
        room: 'LH-201',
        faculty_id: 'fac_cse_1',
      },
      existingSlots,
      'slot_1',
    );
    expect(result.conflicts).toHaveLength(0);
  });
});
