# CampusOne Biometric Bridge Service

Standalone Node.js gateway service that listens to local campus fingerprint scanners (classroom, lab, and library terminals) and forwards attendance punches securely to `POST /api/attendance/biometric` using `X-Device-Api-Key`.

## Usage

### Mock Mode (Development & Testing)
```bash
# Dispatch one batch of classroom + lab + library punches and exit:
node index.js --mock --once

# Run continuous simulated punches every 6 seconds:
node index.js --mock
```

### Hardware Vendor Mode
Configure environment variables and implement the SDK callback inside `adapters/zktecoAdapter.js`:
```bash
CAMPUSONE_API_URL=http://localhost:5000/api \
CAMPUSONE_DEVICE_API_KEY=<device-key-from-admin-panel> \
BIOMETRIC_DEVICE_HOST=192.168.1.201 \
BIOMETRIC_DEVICE_PORT=4370 \
node index.js
```
