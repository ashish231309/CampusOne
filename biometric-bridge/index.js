import { createMockAdapter } from './adapters/mockAdapter.js';
import { createVendorAdapter } from './adapters/zktecoAdapter.js';

const API_URL = (process.env.CAMPUSONE_API_URL || 'http://127.0.0.1:5000/api').replace(/\/+$/, '');
const DEVICE_API_KEY = process.env.CAMPUSONE_DEVICE_API_KEY || 'campusone-demo-device-key-2026';

const args = new Set(process.argv.slice(2));
const useMock = args.has('--mock') || process.env.BIOMETRIC_MODE === 'mock';
const runOnce = args.has('--once');

async function forwardPunch(punch) {
  const endpoint = `${API_URL}/attendance/biometric`;
  const response = await fetch(endpoint, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-Device-Api-Key': DEVICE_API_KEY,
    },
    body: JSON.stringify({
      device_code: punch.device_code,
      fingerprint_template_ref: punch.fingerprint_template_ref,
      roll_no: punch.roll_no,
      timestamp: punch.timestamp || new Date().toISOString(),
    }),
  });

  const payload = await response.json().catch(() => null);
  if (!response.ok) {
    throw new Error(
      `Webhook rejected (${response.status}): ${payload?.error?.message || response.statusText}`,
    );
  }
  const rec = payload?.data?.record;
  console.log(
    `[biometric-bridge] OK ${punch.device_code} -> ${rec?.student?.roll_no} (${rec?.status}${
      rec?.punch_direction ? ` / ${rec.punch_direction}` : ''
    })`,
  );
  return payload;
}

async function main() {
  const adapter = useMock ? createMockAdapter({ intervalMs: 6000 }) : createVendorAdapter();
  console.log(`[biometric-bridge] Starting in ${adapter.name} mode -> ${API_URL}/attendance/biometric`);

  if (useMock && runOnce) {
    const batch = adapter.getBatch();
    for (const punch of batch) {
      await forwardPunch(punch);
    }
    console.log(`[biometric-bridge] Dispatched ${batch.length} simulated punches cleanly.`);
    return;
  }

  adapter.start(async (punch) => {
    try {
      await forwardPunch(punch);
    } catch (error) {
      console.error('[biometric-bridge] Forward failed:', error.message);
    }
  });

  process.on('SIGINT', () => {
    adapter.stop();
    process.exit(0);
  });
}

main().catch((err) => {
  console.error('[biometric-bridge] Fatal error:', err.message);
  process.exit(1);
});
