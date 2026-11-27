/**
 * Vendor SDK Adapter Blueprint (ZKTeco / eSSL / Mantra Push/Pull Protocol)
 *
 * Replace the polling stub below with your vendor SDK (e.g., node-zklib or
 * serial/USB Mantra MFS100 driver) when connecting physical campus terminals.
 * Every punch emitted to `onPunch` must follow:
 *   { device_code, fingerprint_template_ref, timestamp }
 */
export const createVendorAdapter = ({
  host = process.env.BIOMETRIC_DEVICE_HOST || '192.168.1.201',
  port = Number(process.env.BIOMETRIC_DEVICE_PORT || 4370),
  deviceCode = process.env.BIOMETRIC_DEVICE_CODE || 'BIO-LH201-01',
} = {}) => {
  return {
    name: `vendor-tcp(${host}:${port})`,
    async start(onPunch) {
      console.log(
        `[biometric-bridge] Vendor adapter initialized for ${deviceCode} at ${host}:${port}.`,
      );
      console.log(
        '[biometric-bridge] Waiting for vendor SDK events. Run with --mock to simulate punches without hardware.',
      );
      void onPunch;
    },
    stop() {},
  };
};
