import { describe, expect, test } from '@jest/globals';

import { aggregateAttendance } from '../src/services/attendanceService.js';

describe('Attendance Aggregation Engine', () => {
  const sampleRecords = [
    { id: 'a1', course_id: 'c1', course: { code: 'CS301', name: 'DBMS' }, status: 'present', source: 'biometric', timestamp: '2026-11-20T09:05:00Z' },
    { id: 'a2', course_id: 'c1', course: { code: 'CS301', name: 'DBMS' }, status: 'late', source: 'manual', timestamp: '2026-11-21T09:10:00Z' },
    { id: 'a3', course_id: 'c1', course: { code: 'CS301', name: 'DBMS' }, status: 'absent', source: 'manual', timestamp: '2026-11-22T09:05:00Z' },
    { id: 'a4', course_id: 'c2', course: { code: 'CS302', name: 'OS' }, status: 'present', source: 'biometric', timestamp: '2026-11-22T10:05:00Z' },
    // Lab/library facility logs MUST NOT skew lecture percentages
    { id: 'f1', course_id: null, course: null, status: 'entry', source: 'biometric', timestamp: '2026-11-22T12:00:00Z' },
    { id: 'f2', course_id: null, course: null, status: 'exit', source: 'biometric', timestamp: '2026-11-22T14:00:00Z' },
  ];

  test('counts present + late as attended, excludes entry/exit facility logs, and computes exact %', () => {
    const summary = aggregateAttendance(sampleRecords);
    expect(summary.overall.total).toBe(4);
    expect(summary.overall.present).toBe(2);
    expect(summary.overall.late).toBe(1);
    expect(summary.overall.absent).toBe(1);
    expect(summary.overall.attended).toBe(3);
    expect(summary.overall.percentage).toBe(75);
    expect(summary.overall.meetsThreshold).toBe(true);
  });

  test('flags meetsThreshold=false when attendance drops below 75%', () => {
    const lowRecords = [
      { id: 'l1', course_id: 'c1', course: { code: 'CS301', name: 'DBMS' }, status: 'present', source: 'manual', timestamp: '2026-11-20T09:00:00Z' },
      { id: 'l2', course_id: 'c1', course: { code: 'CS301', name: 'DBMS' }, status: 'absent', source: 'manual', timestamp: '2026-11-21T09:00:00Z' },
      { id: 'l3', course_id: 'c1', course: { code: 'CS301', name: 'DBMS' }, status: 'absent', source: 'manual', timestamp: '2026-11-22T09:00:00Z' },
    ];
    const summary = aggregateAttendance(lowRecords);
    expect(summary.overall.percentage).toBe(33.3);
    expect(summary.overall.meetsThreshold).toBe(false);
  });

  test('breaks down attendance cleanly per course and per date', () => {
    const summary = aggregateAttendance(sampleRecords);
    expect(summary.byCourse).toHaveLength(2);
    expect(summary.byCourse[0].code).toBe('CS301');
    expect(summary.byCourse[0].percentage).toBe(66.7);
    expect(summary.byCourse[1].code).toBe('CS302');
    expect(summary.byCourse[1].percentage).toBe(100);
    expect(summary.byDate.length).toBe(3);
  });
});
