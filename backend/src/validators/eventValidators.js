import { z } from 'zod';

export const createEventSchema = z.object({
  title: z.string().trim().min(3, 'Event title is required.').max(180),
  venue: z.string().trim().min(2, 'Venue is required.').max(160),
  start_time: z.string().min(8, 'Start time is required.'),
  end_time: z.string().min(8, 'End time is required.'),
  geofence_lat: z.coerce.number().min(-90).max(90),
  geofence_lng: z.coerce.number().min(-180).max(180),
  geofence_radius_m: z.coerce.number().int().min(10).max(5000).default(150),
});

export const scanEventQrSchema = z.object({
  qr_token: z.string().trim().min(16, 'QR token payload is required.'),
  lat: z.coerce.number().min(-90).max(90),
  lng: z.coerce.number().min(-180).max(180),
});
