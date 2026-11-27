import { describe, expect, test } from '@jest/globals';

import { haversineDistanceMeters } from '../src/services/eventService.js';

describe('Haversine Event Geofencing', () => {
  // KIT Kanpur reference auditorium coordinates
  const VENUE_LAT = 26.3652;
  const VENUE_LNG = 80.4228;

  test('returns 0 meters for identical coordinates', () => {
    expect(haversineDistanceMeters(VENUE_LAT, VENUE_LNG, VENUE_LAT, VENUE_LNG)).toBe(0);
  });

  test('accepts a student inside a 150m venue geofence (~30m away)', () => {
    const dist = haversineDistanceMeters(VENUE_LAT, VENUE_LNG, 26.36545, 80.4229);
    expect(dist).toBeGreaterThan(20);
    expect(dist).toBeLessThan(150);
  });

  test('rejects a student well outside campus (~8km away)', () => {
    const dist = haversineDistanceMeters(VENUE_LAT, VENUE_LNG, 26.437, 80.4228);
    expect(dist).toBeGreaterThan(7500);
  });

  test('is symmetric regardless of point ordering', () => {
    const d1 = haversineDistanceMeters(26.3652, 80.4228, 26.8467, 80.9462);
    const d2 = haversineDistanceMeters(26.8467, 80.9462, 26.3652, 80.4228);
    expect(Math.abs(d1 - d2)).toBeLessThan(1e-6);
  });
});
