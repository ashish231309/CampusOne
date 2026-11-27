import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import QRCode from 'qrcode';
import { ArrowLeft, Copy, MapPin, RefreshCw, ShieldCheck, Users } from 'lucide-react';

import { PageHeader } from '../components/layout/PageHeader.jsx';
import { Badge } from '../components/ui/Badge.jsx';
import { Button } from '../components/ui/Button.jsx';
import { Card } from '../components/ui/Card.jsx';
import { ROLES } from '../constants/roles.js';
import { useAuth } from '../context/authContext.js';
import { useSocket } from '../context/SocketContext.jsx';
import { useToast } from '../context/toastContext.js';
import { useDocumentTitle } from '../hooks/useDocumentTitle.js';
import { paths } from '../routes/paths.js';
import { smartAttendanceService } from '../services/smartAttendanceService.js';

export default function EventQrProjectorPage() {
  useDocumentTitle('Venue QR Projector — CampusOne');
  const { id } = useParams();
  const { role } = useAuth();
  const { subscribe } = useSocket();
  const toast = useToast();

  const [qrDataUrl, setQrDataUrl] = useState('');
  const [tokenInfo, setTokenInfo] = useState(null);
  const [secondsLeft, setSecondsLeft] = useState(45);
  const [liveCheckins, setLiveCheckins] = useState([]);

  const backPath = role === ROLES.ADMIN ? paths.adminEvents : paths.authorityEvents;

  const rotateToken = useCallback(async () => {
    try {
      const data = await smartAttendanceService.issueQrToken(id);
      setTokenInfo(data);
      setSecondsLeft(data.ttl_seconds || 45);
      const url = await QRCode.toDataURL(
        JSON.stringify({ event_id: data.event_id, qr_token: data.token }),
        { width: 320, margin: 2 },
      );
      setQrDataUrl(url);
    } catch (err) {
      toast.error(err?.message || 'Failed to rotate QR code.');
    }
  }, [id, toast]);

  useEffect(() => {
    let active = true;
    const run = () => {
      smartAttendanceService
        .issueQrToken(id)
        .then(async (data) => {
          if (!active) return;
          setTokenInfo(data);
          setSecondsLeft(data.ttl_seconds || 45);
          const url = await QRCode.toDataURL(
            JSON.stringify({ event_id: data.event_id, qr_token: data.token }),
            { width: 320, margin: 2 },
          );
          if (active) setQrDataUrl(url);
        })
        .catch((err) => {
          if (active) toast.error(err?.message || 'Failed to rotate QR code.');
        });
    };
    run();
    const refreshTimer = setInterval(run, 44000);
    return () => {
      active = false;
      clearInterval(refreshTimer);
    };
  }, [id, toast]);

  useEffect(() => {
    const tick = setInterval(() => {
      setSecondsLeft((s) => (s > 1 ? s - 1 : 1));
    }, 1000);
    return () => clearInterval(tick);
  }, []);

  useEffect(
    () =>
      subscribe('event:checkin', (payload) => {
        if (payload.event_id === id) {
          setLiveCheckins((prev) => [payload, ...prev].slice(0, 15));
          setTokenInfo((prev) =>
            prev
              ? {
                  ...prev,
                  event: {
                    ...prev.event,
                    attendee_count: (prev.event?.attendee_count ?? 0) + 1,
                  },
                }
              : prev,
          );
        }
      }),
    [subscribe, id],
  );

  const copyToken = async () => {
    if (!tokenInfo?.token) return;
    await navigator.clipboard?.writeText(tokenInfo.token);
    toast.success('Live 45-second QR token copied to clipboard.');
  };

  return (
    <div>
      <PageHeader
        eyebrow="Venue QR Projection Screen"
        title={tokenInfo?.event?.title || 'Event QR Projector'}
        description={
          tokenInfo?.event
            ? `${tokenInfo.event.venue} · Geofence radius ${tokenInfo.event.geofence_radius_m}m`
            : 'Auto-rotating signed QR code every 45 seconds.'
        }
        actions={
          <div className="flex gap-2">
            <Button as={Link} to={backPath} variant="secondary" size="sm">
              <ArrowLeft className="mr-1.5 h-3.5 w-3.5" />
              Back to events
            </Button>
            <Button size="sm" variant="secondary" onClick={rotateToken}>
              <RefreshCw className="mr-1.5 h-3.5 w-3.5" />
              Rotate now
            </Button>
          </div>
        }
      />

      <div className="grid gap-6 lg:grid-cols-12">
        <Card className="flex flex-col items-center p-8 text-center lg:col-span-7">
          <div className="mb-4 flex items-center gap-2">
            <Badge variant="success" dot>
              <ShieldCheck className="mr-1 h-3.5 w-3.5" />
              Cryptographically signed nonce
            </Badge>
            <Badge variant={secondsLeft <= 10 ? 'danger' : 'primary'}>
              Rotates in {secondsLeft}s
            </Badge>
          </div>

          <div className="rounded-2xl border-2 border-stone-200 bg-white p-4 shadow-sm">
            {qrDataUrl ? (
              <img src={qrDataUrl} alt="Event rotating QR code" className="h-72 w-72" />
            ) : (
              <div className="flex h-72 w-72 items-center justify-center text-stone-400">
                Generating QR…
              </div>
            )}
          </div>

          <div className="mt-5 h-2 w-full max-w-sm overflow-hidden rounded-full bg-stone-200">
            <div
              className="h-full bg-indigo-600 transition-all duration-1000"
              style={{ width: `${Math.round((secondsLeft / 45) * 100)}%` }}
            />
          </div>

          <p className="mt-4 flex items-center gap-1.5 text-[12.5px] text-stone-500">
            <MapPin className="h-3.5 w-3.5 text-indigo-600" />
            Students must scan within 45s and within {tokenInfo?.event?.geofence_radius_m ?? 150}m
            of the venue.
          </p>

          {tokenInfo?.token ? (
            <div className="mt-4 flex w-full max-w-md items-center gap-2 rounded-lg border border-stone-200 bg-stone-50 px-3 py-2">
              <code className="flex-1 truncate text-left text-[11px] text-stone-600">
                {tokenInfo.token}
              </code>
              <Button size="sm" variant="secondary" onClick={copyToken}>
                <Copy className="mr-1 h-3 w-3" />
                Copy
              </Button>
            </div>
          ) : null}
        </Card>

        <Card className="p-6 lg:col-span-5">
          <div className="mb-4 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Users className="h-4 w-4 text-indigo-600" />
              <h2 className="text-[15px] font-semibold text-stone-900">Live verified check-ins</h2>
            </div>
            <Badge variant="primary">{tokenInfo?.event?.attendee_count ?? 0} total</Badge>
          </div>
          {liveCheckins.length === 0 ? (
            <p className="py-12 text-center text-[13px] text-stone-500">
              Waiting for student QR + GPS scans… verified check-ins appear here in real time.
            </p>
          ) : (
            <div className="space-y-2.5">
              {liveCheckins.map((item) => (
                <div
                  key={item.id}
                  className="flex items-center justify-between rounded-xl border border-emerald-200/80 bg-emerald-50/60 px-3.5 py-2.5 text-[13px]"
                >
                  <div>
                    <p className="font-semibold text-stone-900">{item.student_name}</p>
                    <p className="text-[12px] text-stone-600">
                      {item.roll_no} · {item.distance_m}m from venue
                    </p>
                  </div>
                  <Badge variant="success">Verified</Badge>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}
