import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Calendar, MapPin, Plus, QrCode, Trash2, Users } from 'lucide-react';

import { PageHeader } from '../components/layout/PageHeader.jsx';
import { Badge } from '../components/ui/Badge.jsx';
import { Button } from '../components/ui/Button.jsx';
import { Card } from '../components/ui/Card.jsx';
import { Field, Input } from '../components/ui/Field.jsx';
import { Modal } from '../components/ui/Modal.jsx';
import { Skeleton } from '../components/ui/Skeleton.jsx';
import { ROLES } from '../constants/roles.js';
import { useAuth } from '../context/authContext.js';
import { useToast } from '../context/toastContext.js';
import { useDocumentTitle } from '../hooks/useDocumentTitle.js';
import { smartAttendanceService } from '../services/smartAttendanceService.js';

export default function EventsPage() {
  useDocumentTitle('Campus Events & QR Attendance — CampusOne');
  const { role } = useAuth();
  const toast = useToast();
  const canManage = role === ROLES.ADMIN || role === ROLES.AUTHORITY;
  const qrPrefix = role === ROLES.ADMIN ? '/admin/events' : '/authority/events';

  const [loading, setLoading] = useState(true);
  const [events, setEvents] = useState([]);
  const [createOpen, setCreateOpen] = useState(false);
  const [saving, setSaving] = useState(false);

  const [attendeesModal, setAttendeesModal] = useState(null);
  const [scanModalEvent, setScanModalEvent] = useState(null);
  const [scanForm, setScanForm] = useState({ qr_token: '', lat: '26.4499', lng: '80.3319' });
  const [scanning, setScanning] = useState(false);

  const [form, setForm] = useState(() => ({
    title: '',
    venue: '',
    start_time: new Date().toISOString().slice(0, 16),
    end_time: new Date(Date.now() + 4 * 3600 * 1000).toISOString().slice(0, 16),
    geofence_lat: '26.4499',
    geofence_lng: '80.3319',
    geofence_radius_m: '150',
  }));

  const load = useCallback(async () => {
    try {
      const list = await smartAttendanceService.listEvents();
      setEvents(list);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    smartAttendanceService
      .listEvents()
      .then((list) => {
        if (active) setEvents(list);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const handleCreate = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await smartAttendanceService.createEvent({
        ...form,
        start_time: new Date(form.start_time).toISOString(),
        end_time: new Date(form.end_time).toISOString(),
        geofence_lat: Number(form.geofence_lat),
        geofence_lng: Number(form.geofence_lng),
        geofence_radius_m: Number(form.geofence_radius_m),
      });
      toast.success('Campus event created with GPS geofence.');
      setCreateOpen(false);
      load();
    } catch (err) {
      toast.error(err?.message || 'Unable to create event.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id) => {
    await smartAttendanceService.deleteEvent(id);
    toast.success('Event removed.');
    load();
  };

  const openAttendees = async (ev) => {
    try {
      const data = await smartAttendanceService.listAttendees(ev.id);
      setAttendeesModal(data);
    } catch (err) {
      toast.error(err?.message || 'Unable to fetch attendee list.');
    }
  };

  const useBrowserGps = () => {
    if (!navigator.geolocation) {
      toast.warning('Geolocation unavailable in this browser; enter coordinates manually.');
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setScanForm((f) => ({
          ...f,
          lat: String(pos.coords.latitude.toFixed(6)),
          lng: String(pos.coords.longitude.toFixed(6)),
        }));
        toast.info('Current GPS coordinates captured.');
      },
      () => toast.warning('Location permission denied — you can enter coordinates manually.'),
    );
  };

  const handleStudentScan = async (e) => {
    e.preventDefault();
    if (!scanModalEvent) return;
    setScanning(true);
    try {
      const res = await smartAttendanceService.scanEventQr(scanModalEvent.id, {
        qr_token: scanForm.qr_token.trim(),
        lat: Number(scanForm.lat),
        lng: Number(scanForm.lng),
      });
      toast.success(`Checked in! Distance from venue: ${res?.distance_m ?? 0}m.`);
      setScanModalEvent(null);
      setScanForm((f) => ({ ...f, qr_token: '' }));
      load();
    } catch (err) {
      toast.error(err?.message || 'Check-in failed.');
    } finally {
      setScanning(false);
    }
  };

  return (
    <div>
      <PageHeader
        eyebrow="Smart Attendance"
        title="Campus Events & Rotating QR Attendance"
        description="Anti-proxy 45-second signed QR tokens validated against Haversine GPS venue geofencing."
        actions={
          canManage ? (
            <Button size="sm" onClick={() => setCreateOpen(true)}>
              <Plus className="mr-1.5 h-4 w-4" />
              Create event
            </Button>
          ) : null
        }
      />

      {loading ? (
        <Skeleton className="h-56 w-full" />
      ) : events.length === 0 ? (
        <Card className="p-10 text-center text-stone-500">No campus events scheduled.</Card>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {events.map((ev) => (
            <Card key={ev.id} className="flex flex-col justify-between p-5">
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="text-[15.5px] font-semibold text-stone-900">{ev.title}</h3>
                    <p className="mt-1 flex items-center gap-1.5 text-[12.5px] text-stone-600">
                      <MapPin className="h-3.5 w-3.5 text-indigo-600" />
                      {ev.venue} · Radius {ev.geofence_radius_m}m
                    </p>
                  </div>
                  <Badge variant="primary">{ev._count?.attendance_records ?? 0} checked in</Badge>
                </div>

                <div className="mt-3 space-y-1 text-[12px] text-stone-500">
                  <p className="flex items-center gap-1.5">
                    <Calendar className="h-3.5 w-3.5" />
                    {new Date(ev.start_time).toLocaleString('en-IN', {
                      dateStyle: 'medium',
                      timeStyle: 'short',
                    })}{' '}
                    →{' '}
                    {new Date(ev.end_time).toLocaleTimeString('en-IN', { timeStyle: 'short' })}
                  </p>
                  <p className="font-mono text-[11.5px]">
                    GPS: {ev.geofence_lat.toFixed(4)}, {ev.geofence_lng.toFixed(4)}
                  </p>
                </div>
              </div>

              <div className="mt-4 flex flex-wrap gap-2 border-t border-stone-100 pt-3">
                {canManage ? (
                  <>
                    <Button as={Link} to={`${qrPrefix}/${ev.id}/qr`} size="sm">
                      <QrCode className="mr-1.5 h-3.5 w-3.5" />
                      Project 45s QR
                    </Button>
                    <Button size="sm" variant="secondary" onClick={() => openAttendees(ev)}>
                      <Users className="mr-1.5 h-3.5 w-3.5" />
                      Attendees
                    </Button>
                    <Button size="sm" variant="ghost" onClick={() => handleDelete(ev.id)}>
                      <Trash2 className="h-3.5 w-3.5 text-red-600" />
                    </Button>
                  </>
                ) : role === ROLES.STUDENT ? (
                  <Button
                    size="sm"
                    onClick={() => {
                      setScanModalEvent(ev);
                      setScanForm({
                        qr_token: '',
                        lat: String(ev.geofence_lat),
                        lng: String(ev.geofence_lng),
                      });
                    }}
                  >
                    <QrCode className="mr-1.5 h-3.5 w-3.5" />
                    Check in with QR + GPS
                  </Button>
                ) : null}
              </div>
            </Card>
          ))}
        </div>
      )}

      {/* Create Event Modal */}
      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Create Geofenced Campus Event"
        description="Configure venue coordinates and radius for Haversine GPS validation."
      >
        <form onSubmit={handleCreate} className="space-y-4">
          <Field label="Event title" required>
            <Input
              required
              value={form.title}
              onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
              placeholder="e.g. National Robotics Workshop"
            />
          </Field>
          <Field label="Venue name" required>
            <Input
              required
              value={form.venue}
              onChange={(e) => setForm((f) => ({ ...f, venue: e.target.value }))}
              placeholder="e.g. Main Auditorium, Block A"
            />
          </Field>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Start time" required>
              <Input
                type="datetime-local"
                required
                value={form.start_time}
                onChange={(e) => setForm((f) => ({ ...f, start_time: e.target.value }))}
              />
            </Field>
            <Field label="End time" required>
              <Input
                type="datetime-local"
                required
                value={form.end_time}
                onChange={(e) => setForm((f) => ({ ...f, end_time: e.target.value }))}
              />
            </Field>
          </div>
          <div className="grid gap-3 sm:grid-cols-3">
            <Field label="Latitude" required>
              <Input
                required
                value={form.geofence_lat}
                onChange={(e) => setForm((f) => ({ ...f, geofence_lat: e.target.value }))}
              />
            </Field>
            <Field label="Longitude" required>
              <Input
                required
                value={form.geofence_lng}
                onChange={(e) => setForm((f) => ({ ...f, geofence_lng: e.target.value }))}
              />
            </Field>
            <Field label="Radius (meters)" required>
              <Input
                type="number"
                required
                min={10}
                max={5000}
                value={form.geofence_radius_m}
                onChange={(e) => setForm((f) => ({ ...f, geofence_radius_m: e.target.value }))}
              />
            </Field>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setCreateOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" isLoading={saving}>
              Create event
            </Button>
          </div>
        </form>
      </Modal>

      {/* Attendees Modal */}
      <Modal
        open={Boolean(attendeesModal)}
        onClose={() => setAttendeesModal(null)}
        title={attendeesModal ? `Attendees — ${attendeesModal.event.title}` : 'Attendees'}
      >
        {(attendeesModal?.attendees ?? []).length === 0 ? (
          <p className="py-6 text-center text-[13px] text-stone-500">
            No students have checked in yet.
          </p>
        ) : (
          <div className="max-h-80 overflow-y-auto divide-y divide-stone-100">
            {attendeesModal.attendees.map((rec) => (
              <div key={rec.id} className="flex items-center justify-between py-2.5 text-[13px]">
                <div>
                  <p className="font-semibold text-stone-900">{rec.student?.name}</p>
                  <p className="text-[12px] text-stone-500">
                    {rec.student?.roll_no} · {rec.student?.department} Sec {rec.student?.section}
                  </p>
                </div>
                <span className="text-[12px] text-stone-500">
                  {new Date(rec.timestamp).toLocaleTimeString('en-IN', { timeStyle: 'short' })}
                </span>
              </div>
            ))}
          </div>
        )}
      </Modal>

      {/* Student QR + GPS Check-in Modal */}
      <Modal
        open={Boolean(scanModalEvent)}
        onClose={() => setScanModalEvent(null)}
        title={scanModalEvent ? `Check in — ${scanModalEvent.title}` : 'Check in'}
        description="Paste the live 45-second QR token from the venue screen and verify your GPS location."
      >
        <form onSubmit={handleStudentScan} className="space-y-4">
          <Field label="Rotating QR Token" required>
            <Input
              required
              value={scanForm.qr_token}
              onChange={(e) => setScanForm((f) => ({ ...f, qr_token: e.target.value }))}
              placeholder="Paste QR token payload"
            />
          </Field>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Your Latitude" required>
              <Input
                required
                value={scanForm.lat}
                onChange={(e) => setScanForm((f) => ({ ...f, lat: e.target.value }))}
              />
            </Field>
            <Field label="Your Longitude" required>
              <Input
                required
                value={scanForm.lng}
                onChange={(e) => setScanForm((f) => ({ ...f, lng: e.target.value }))}
              />
            </Field>
          </div>
          <div className="flex items-center justify-between pt-2">
            <Button type="button" variant="secondary" size="sm" onClick={useBrowserGps}>
              Use browser GPS
            </Button>
            <div className="flex gap-2">
              <Button type="button" variant="secondary" onClick={() => setScanModalEvent(null)}>
                Cancel
              </Button>
              <Button type="submit" isLoading={scanning}>
                Verify &amp; check in
              </Button>
            </div>
          </div>
        </form>
      </Modal>
    </div>
  );
}
