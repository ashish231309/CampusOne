import { useCallback, useEffect, useState } from 'react';
import { Bell, CheckCheck, Plus, Trash2 } from 'lucide-react';

import { Badge } from '../components/ui/Badge.jsx';
import { Button } from '../components/ui/Button.jsx';
import { Card } from '../components/ui/Card.jsx';
import { Field, Input, Select } from '../components/ui/Field.jsx';
import { Modal } from '../components/ui/Modal.jsx';
import { PageHeader } from '../components/layout/PageHeader.jsx';
import { Skeleton } from '../components/ui/Skeleton.jsx';
import { useToast } from '../context/toastContext.js';
import { ROLES } from '../constants/roles.js';
import { useAuth } from '../context/authContext.js';
import { useSocket } from '../context/SocketContext.jsx';
import { useDocumentTitle } from '../hooks/useDocumentTitle.js';
import { noticeService } from '../services/noticeService.js';

const TYPE_VARIANTS = {
  notice: 'primary',
  alert: 'danger',
  reschedule: 'warning',
  event: 'success',
};

export default function NoticesPage() {
  useDocumentTitle('Notices & Live Alerts — CampusOne');
  const { role, user } = useAuth();
  const { subscribe } = useSocket();
  const toast = useToast();

  const canPublish = role === ROLES.FACULTY || role === ROLES.AUTHORITY || role === ROLES.ADMIN;

  const [loading, setLoading] = useState(true);
  const [notices, setNotices] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [typeFilter, setTypeFilter] = useState('');
  const [unreadOnly, setUnreadOnly] = useState(false);

  const [composeOpen, setComposeOpen] = useState(false);
  const [form, setForm] = useState({
    title: '',
    content: '',
    type: 'notice',
    target_scope: 'ALL',
  });
  const [submitting, setSubmitting] = useState(false);

  const load = useCallback(async () => {
    try {
      const data = await noticeService.list({
        ...(typeFilter ? { type: typeFilter } : {}),
        ...(unreadOnly ? { unreadOnly: 'true' } : {}),
      });
      setNotices(data?.notices ?? []);
      setUnreadCount(data?.unreadCount ?? 0);
    } finally {
      setLoading(false);
    }
  }, [typeFilter, unreadOnly]);

  useEffect(() => {
    let active = true;
    noticeService
      .list({
        ...(typeFilter ? { type: typeFilter } : {}),
        ...(unreadOnly ? { unreadOnly: 'true' } : {}),
      })
      .then((data) => {
        if (!active) return;
        setNotices(data?.notices ?? []);
        setUnreadCount(data?.unreadCount ?? 0);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [typeFilter, unreadOnly]);

  useEffect(() => subscribe('notice:new', () => load()), [subscribe, load]);

  const handleMarkRead = async (id) => {
    await noticeService.markRead(id);
    setNotices((prev) => prev.map((n) => (n.id === id ? { ...n, is_read: true } : n)));
    setUnreadCount((c) => Math.max(0, c - 1));
  };

  const handleMarkAll = async () => {
    await noticeService.markAllRead();
    toast.success('All notices marked as read.');
    load();
  };

  const handlePublish = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await noticeService.create(form);
      toast.success('Notice published and broadcast live via Socket.io.');
      setComposeOpen(false);
      setForm({ title: '', content: '', type: 'notice', target_scope: 'ALL' });
      load();
    } catch (err) {
      toast.error(err?.message || 'Unable to publish notice.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (id) => {
    await noticeService.remove(id);
    toast.success('Notice deleted.');
    load();
  };

  return (
    <div>
      <PageHeader
        eyebrow="Campus Communications"
        title="Notices & Real-Time Alerts"
        description={`Stay up to date with institutional announcements, class reschedules, and alerts. (${unreadCount} unread)`}
        actions={
          <div className="flex flex-wrap gap-2">
            {unreadCount > 0 ? (
              <Button variant="secondary" size="sm" onClick={handleMarkAll}>
                <CheckCheck className="mr-1.5 h-4 w-4" />
                Mark all read
              </Button>
            ) : null}
            {canPublish ? (
              <Button size="sm" onClick={() => setComposeOpen(true)}>
                <Plus className="mr-1.5 h-4 w-4" />
                Publish notice
              </Button>
            ) : null}
          </div>
        }
      />

      <Card className="mb-5 p-4">
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex flex-wrap gap-1.5">
            {['', 'notice', 'alert', 'reschedule', 'event'].map((t) => (
              <Button
                key={t || 'all'}
                size="sm"
                variant={typeFilter === t ? 'primary' : 'secondary'}
                onClick={() => setTypeFilter(t)}
              >
                {t ? t[0].toUpperCase() + t.slice(1) : 'All types'}
              </Button>
            ))}
          </div>
          <label className="ml-auto flex cursor-pointer items-center gap-2 text-[13px] text-stone-700">
            <input
              type="checkbox"
              checked={unreadOnly}
              onChange={(e) => setUnreadOnly(e.target.checked)}
              className="h-4 w-4 rounded border-stone-300 text-indigo-600"
            />
            Unread only
          </label>
        </div>
      </Card>

      {loading ? (
        <div className="space-y-3">
          {Array.from({ length: 3 }).map((_, i) => (
            <Skeleton key={i} className="h-28 w-full" />
          ))}
        </div>
      ) : notices.length === 0 ? (
        <Card className="p-10 text-center text-[13.5px] text-stone-500">
          <Bell className="mx-auto mb-2 h-6 w-6 text-stone-400" />
          No notices match the selected filters.
        </Card>
      ) : (
        <div className="space-y-3">
          {notices.map((notice) => (
            <Card
              key={notice.id}
              className={`p-5 ${!notice.is_read ? 'border-l-4 border-l-indigo-600' : ''}`}
            >
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-[15px] font-semibold text-stone-900">{notice.title}</h3>
                    <Badge variant={TYPE_VARIANTS[notice.type] || 'neutral'}>{notice.type}</Badge>
                    <Badge variant="neutral">Scope: {notice.target_scope}</Badge>
                    {!notice.is_read ? <Badge variant="primary">Unread</Badge> : null}
                  </div>
                  <p className="mt-1 text-[12px] text-stone-500">
                    Posted by {notice.author?.name || 'CampusOne'} ({notice.author?.role}) ·{' '}
                    {new Date(notice.created_at).toLocaleString('en-IN', {
                      dateStyle: 'medium',
                      timeStyle: 'short',
                    })}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  {!notice.is_read ? (
                    <Button size="sm" variant="secondary" onClick={() => handleMarkRead(notice.id)}>
                      Mark read
                    </Button>
                  ) : null}
                  {role === ROLES.ADMIN || notice.posted_by === user?.id ? (
                    <Button size="sm" variant="ghost" onClick={() => handleDelete(notice.id)}>
                      <Trash2 className="h-3.5 w-3.5 text-red-600" />
                    </Button>
                  ) : null}
                </div>
              </div>
              <p className="mt-3 whitespace-pre-line text-[13.5px] leading-relaxed text-stone-700">
                {notice.content}
              </p>
            </Card>
          ))}
        </div>
      )}

      <Modal
        open={composeOpen}
        onClose={() => setComposeOpen(false)}
        title="Publish live notice / alert"
        description="Broadcasts immediately via Socket.io to all active users in the target scope."
      >
        <form onSubmit={handlePublish} className="space-y-4">
          <Field label="Title" required>
            <Input
              required
              value={form.title}
              onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
              placeholder="e.g. CS301 Lecture Moved to LH-204"
            />
          </Field>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Category" required>
              <Select
                value={form.type}
                onChange={(e) => setForm((f) => ({ ...f, type: e.target.value }))}
              >
                <option value="notice">Notice</option>
                <option value="alert">Urgent Alert</option>
                <option value="reschedule">Class Reschedule</option>
                <option value="event">Campus Event</option>
              </Select>
            </Field>
            <Field label="Target Scope" required>
              <Select
                value={form.target_scope}
                onChange={(e) => setForm((f) => ({ ...f, target_scope: e.target.value }))}
              >
                <option value="ALL">Entire Campus (ALL)</option>
                <option value="CSE">CSE Department</option>
                <option value="ECE">ECE Department</option>
                <option value="ME">ME Department</option>
              </Select>
            </Field>
          </div>
          <Field label="Message" required>
            <textarea
              required
              rows={4}
              value={form.content}
              onChange={(e) => setForm((f) => ({ ...f, content: e.target.value }))}
              className="w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-[13.5px] text-stone-900 focus:border-indigo-500 focus:outline-none"
              placeholder="Write the full announcement details…"
            />
          </Field>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setComposeOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" isLoading={submitting}>
              Publish live
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
