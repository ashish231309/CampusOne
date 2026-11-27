/**
 * Mock Biometric Terminal Adapter
 * Simulates classroom, lab, and central library fingerprint scans for
 * local development and automated dataset verification without physical hardware.
 */
export const createMockAdapter = ({ intervalMs = 5000 } = {}) => {
  const samplePunches = [
    {
      device_code: 'BIO-LH201-01',
      fingerprint_template_ref: 'FP-TPL-CSE-001',
      label: 'Classroom LH-201 (Ananya Sharma)',
    },
    {
      device_code: 'BIO-LAB104-01',
      fingerprint_template_ref: 'FP-TPL-CSE-002',
      label: 'Lab LAB-104 Entry/Exit (Rohan Verma)',
    },
    {
      device_code: 'BIO-LIB-MAIN',
      fingerprint_template_ref: 'FP-TPL-CSE-001',
      label: 'Central Library Entry/Exit (Ananya Sharma)',
    },
  ];

  let timer = null;
  let cursor = 0;

  return {
    name: 'mock',
    getBatch() {
      return samplePunches.map((item) => ({
        ...item,
        timestamp: new Date().toISOString(),
      }));
    },
    start(onPunch) {
      timer = setInterval(() => {
        const next = samplePunches[cursor % samplePunches.length];
        cursor += 1;
        onPunch({ ...next, timestamp: new Date().toISOString() });
      }, intervalMs);
    },
    stop() {
      if (timer) clearInterval(timer);
      timer = null;
    },
  };
};
