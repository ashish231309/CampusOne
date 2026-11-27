import { z } from 'zod';

export const createDeviceSchema = z.object({
  device_code: z.string().trim().min(3, 'Device code is required.').max(64),
  type: z.enum(['classroom', 'lab', 'library']),
  mapped_room: z.string().trim().min(2, 'Mapped room/facility is required.').max(100),
  api_key: z.string().trim().min(12).max(128).optional(),
  is_active: z.boolean().default(true),
});

export const updateDeviceSchema = z.object({
  type: z.enum(['classroom', 'lab', 'library']).optional(),
  mapped_room: z.string().trim().min(2).max(100).optional(),
  is_active: z.boolean().optional(),
  rotate_api_key: z.boolean().optional(),
});
