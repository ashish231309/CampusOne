import { useCallback, useEffect, useState } from 'react';
import { Fingerprint, KeyRound, Plus, Radio, Send, Trash2 } from 'lucide-react';

import { PageHeader } from '../../components/layout/PageHeader.jsx';
import { Badge } from '../../components/ui/Badge.jsx';
import { Button } from '../../components/ui/Button.jsx';
import { Card } from '../../components/ui/Card.jsx';
import { Field, Input, Select } from '../../components/ui/Field.jsx';
import { Modal } from '../../components/ui/Modal.jsx';
import { Skeleton } from '../../components/ui/Skeleton.jsx';
import { useSocket } from '../../context/SocketContext.jsx';
import { useToast } from '../../context/toastContext.js';
import { useDocumentTitle } from '../../hooks/useDocumentTitle.js';
import { smartAttendanceService } from '../../services/smartAttendanceService.js';

export default function DevicesPage() {
  useDocumentTitle('Biometric Devices & Live Stream — CampusOne');
  const { subscribe } = useSocket();
  const toast = useToast();

  const [loading, setLoading] = useState(true);
  const [devices, setDevices] = useState([]);
  const [livePunches, setLivePunches] = useState([]);

  const [addOpen, setAddOpen] = useState(false);
  const [newKeyBanner, setNewKeyBanner] = useState(null);
  const [form, setForm] = useState({ device_code: '', type: 'classroom', mapped_room: '' });

  const [simForm, setSimForm] = useState({
    device_code: 'BIO-LH201-01',
    fingerprint_template_ref: 'FP-TPL-CSE-001',
    api_key: 'campusone-demo-device-key-2026',
  });
  const [simBusy, setSimBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      const list = await smartAttendanceService.listDevices();
      setDevices(list);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    smartAttendanceService
      .listDevices()
      .then((list) => {
        if (active) setDevices(list);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(
    () =>
      subscribe('attendance:biometric_punch', (payload) => {
        setLivePunches((prev) => [payload, ...prev].slice(0, 20));
      }),
    [subscribe],
  );

  const handleCreateDevice = async (e) => {
    e.preventDefault();
    try {
      const res = await smartAttendanceService.createDevice(form);
      setNewKeyBanner({ code: res.device.device_code, key: res.api_key });
      setAddOpen(false);
      setForm({ device_code: '', type: 'classroom', mapped_room: '' });
      toast.success('Biometric device registered.');
      load();
    } catch (err) {
      toast.error(err?.message || 'Unable to register device.');
    }
  };

  const handleRotateKey = async (dev) => {
    const res = await smartAttendanceService.updateDevice(dev.id, { rotate_api_key: true });
    setNewKeyBanner({ code: dev.device_code, key: res.api_key });
    toast.success(`Rotated API key for ${dev.device_code}.`);
  };

  const handleToggleActive = async (dev) => {
    await smartAttendanceService.updateDevice(dev.id, { is_active: !dev.is_active });
    load();
  };

  const handleDelete = async (dev) => {
    await smartAttendanceService.deleteDevice(dev.id);
    toast.success(`Deleted ${dev.device_code}.`);
    load();
  };

  const handleSimulatePunch = async (e) => {
    e.preventDefault();
    setSimBusy(true);
    try {
      const res = await smartAttendanceService.simulateBiometricPunch(
        {
          device_code: simForm.device_code,
          fingerprint_template_ref: simForm.fingerprint_template_ref,
        },
        simForm.api_key,
      );
      toast.success(
        `Punch accepted: ${res.record.student?.roll_no} -> ${res.record.status}${
          res.record.punch_direction ? ` (${res.record.punch_direction})` : ''
        }`,
      );
      load();
    } catch (err) {
      toast.error(err?.message || 'Webhook rejected.');
    } finally {
      setSimBusy(false);
    }
  };

  return (
    <div>
      <PageHeader
        eyebrow="Smart Attendance Hardware"
        title="Biometric Devices & Live Bridge Feed"
        description="Manage classroom, laboratory, and central library fingerprint terminals and monitor real-time webhook punches."
        actions={
          <Button size="sm" onClick={() => setAddOpen(true)}>
            <Plus className="mr-1.5 h-4 w-4" />
            Register device
          </Button>
        }
      />

      {newKeyBanner ? (
        <Card className="mb-5 border-indigo-200 bg-indigo-50/70 p-4 text-[13px]">
          <p className="font-semibold text-indigo-950">
            Device API Key for {newKeyBanner.code} (copy now — stored as SHA-256 hash only):
          </p>
          <code className="mt-1 block break-all rounded bg-white px-2.5 py-1.5 font-mono text-[12px] text-indigo-900">
            {newKeyBanner.key}
          </code>
        </Card>
      ) : null}

      <div className="grid gap-6 lg:grid-cols-12">
        <Card className="overflow-hidden lg:col-span-7">
          <div className="border-b border-stone-200/80 px-5 py-3.5">
            <h2 className="text-[15px] font-semibold text-stone-900">
              Registered terminals ({devices.length})
            </h2>
          </div>
          {loading ? (
            <Skeleton className="m-4 h-48" />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-[13px]">
                <thead className="border-b border-stone-200 bg-stone-50/70 text-[11.5px] font-semibold uppercase text-stone-500">
                  <tr>
                    <th className="px-4 py-3">Device code</th>
                    <th className="px-4 py-3">Type</th>
                    <th className="px-4 py-3">Mapped room</th>
                    <th className="px-4 py-3">Punches</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-100">
                  {devices.map((dev) => (
                    <tr key={dev.id}>
                      <td className="px-4 py-3 font-mono font-semibold text-stone-900">
                        {dev.device_code}
                      </td>
                      <td className="px-4 py-3">
                        <Badge variant="primary">{dev.type}</Badge>
                      </td>
                      <td className="px-4 py-3 text-stone-700">{dev.mapped_room}</td>
                      <td className="px-4 py-3 font-medium text-stone-700">
                        {dev._count?.attendance_records ?? 0}
                      </td>
                      <td className="px-4 py-3">
                        <button type="button" onClick={() => handleToggleActive(dev)}>
                          <Badge variant={dev.is_active ? 'success' : 'danger'}>
                            {dev.is_active ? 'Active' : 'Disabled'}
                          </Badge>
                        </button>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex gap-1">
                          <Button
                            size="sm"
                            variant="ghost"
                            title="Rotate API key"
                            onClick={() => handleRotateKey(dev)}
                          >
                            <KeyRound className="h-3.5 w-3.5" />
                          </Button>
                          <Button size="sm" variant="ghost" onClick={() => handleDelete(dev)}>
                            <Trash2 className="h-3.5 w-3.5 text-red-600" />
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>

        <div className="space-y-6 lg:col-span-5">
          <Card className="p-5">
            <div className="mb-3 flex items-center gap-2">
              <Fingerprint className="h-4 w-4 text-indigo-600" />
              <h2 className="text-[15px] font-semibold text-stone-900">
                Simulate biometric punch
              </h2>
            </div>
            <form onSubmit={handleSimulatePunch} className="space-y-3">
              <Field label="Device code" required>
                <Select
                  value={simForm.device_code}
                  onChange={(e) => setSimForm((f) => ({ ...f, device_code: e.target.value }))}
                >
                  {devices.map((d) => (
                    <option key={d.id} value={d.device_code}>
                      {d.device_code} ({d.type} — {d.mapped_room})
                    </option>
                  ))}
                </Select>
              </Field>
              <Field label="Student template ref" required>
                <Select
                  value={simForm.fingerprint_template_ref}
                  onChange={(e) =>
                    setSimForm((f) => ({ ...f, fingerprint_template_ref: e.target.value }))
                  }
                >
                  <option value="FP-TPL-CSE-001">FP-TPL-CSE-001 (Ananya Sharma)</option>
                  <option value="FP-TPL-CSE-002">FP-TPL-CSE-002 (Rohan Verma)</option>
                  <option value="FP-TPL-CSE-003">FP-TPL-CSE-003 (Meera Joshi)</option>
                  <option value="FP-TPL-ECE-001">FP-TPL-ECE-001 (Kabir Singh)</option>
                </Select>
              </Field>
              <Field label="X-Device-Api-Key" required>
                <Input
                  value={simForm.api_key}
                  onChange={(e) => setSimForm((f) => ({ ...f, api_key: e.target.value }))}
                />
              </Field>
              <Button type="submit" size="sm" isLoading={simBusy} className="w-full">
                <Send className="mr-1.5 h-3.5 w-3.5" />
                Dispatch webhook punch
              </Button>
            </form>
          </Card>

          <Card className="p-5">
            <div className="mb-3 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Radio className="h-4 w-4 text-emerald-600" />
                <h2 className="text-[15px] font-semibold text-stone-900">Live punch feed</h2>
              </div>
              <Badge variant="success" dot>
                Socket.io
              </Badge>
            </div>
            {livePunches.length === 0 ? (
              <p className="py-6 text-center text-[12.5px] text-stone-500">
                Dispatch a simulated punch or run <code>node biometric-bridge/index.js --mock</code>{' '}
                to watch live attendance events stream here.
              </p>
            ) : (
              <div className="space-y-2">
                {livePunches.map((p) => (
                  <div
                    key={p.id}
                    className="flex items-center justify-between rounded-lg border border-stone-200/80 bg-stone-50 px-3 py-2 text-[12.5px]"
                  >
                    <div>
                      <p className="font-semibold text-stone-900">
                        {p.student_name} ({p.roll_no})
                      </p>
                      <p className="text-stone-500">
                        {p.device_code} · {p.mapped_room}{' '}
                        {p.course_code ? `· ${p.course_code}` : ''}
                      </p>
                    </div>
                    <Badge variant="success">
                      {p.punch_direction ? p.punch_direction.toUpperCase() : p.status}
                    </Badge>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>
      </div>

      <Modal open={addOpen} onClose={() => setAddOpen(false)} title="Register biometric terminal">
        <form onSubmit={handleCreateDevice} className="space-y-4">
          <Field label="Device code" required>
            <Input
              required
              placeholder="e.g. BIO-LH204-01"
              value={form.device_code}
              onChange={(e) => setForm((f) => ({ ...f, device_code: e.target.value }))}
            />
          </Field>
          <Field label="Location type" required>
            <Select
              value={form.type}
              onChange={(e) => setForm((f) => ({ ...f, type: e.target.value }))}
            >
              <option value="classroom">Classroom (auto-matches live lecture slot)</option>
              <option value="lab">Laboratory (entry / exit toggle)</option>
              <option value="library">Library (entry / exit toggle)</option>
            </Select>
          </Field>
          <Field label="Mapped room / facility" required>
            <Input
              required
              placeholder="e.g. LH-204 or Central Library"
              value={form.mapped_room}
              onChange={(e) => setForm((f) => ({ ...f, mapped_room: e.target.value }))}
            />
          </Field>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setAddOpen(false)}>
              Cancel
            </Button>
            <Button type="submit">Register &amp; issue key</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
