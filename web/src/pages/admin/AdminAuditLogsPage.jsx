import { useCallback, useEffect, useState } from 'react';
import { RefreshCw, ScrollText } from 'lucide-react';

import { PageHeader } from '../../components/layout/PageHeader.jsx';
import { Badge } from '../../components/ui/Badge.jsx';
import { Button } from '../../components/ui/Button.jsx';
import { Card } from '../../components/ui/Card.jsx';
import { Input, Select } from '../../components/ui/Field.jsx';
import { Skeleton } from '../../components/ui/Skeleton.jsx';
import { useDocumentTitle } from '../../hooks/useDocumentTitle.js';
import { authorityAdminService } from '../../services/authorityAdminService.js';

const ACTION_OPTIONS = [
  '',
  'AUTH_LOGIN',
  'AUTH_LOGIN_BLOCKED',
  'RESOURCE_CREATE',
  'RESOURCE_UPDATE',
  'RESOURCE_DELETE',
  'DISCIPLINARY_ACTION',
  'RECORD_OVERRIDE',
  'PROCTOR_FLAG',
  'ASSESSMENT_AUTO_SUBMIT',
];

export default function AdminAuditLogsPage() {
  useDocumentTitle('System Audit Logs — CampusOne');
  const [loading, setLoading] = useState(true);
  const [logs, setLogs] = useState([]);
  const [meta, setMeta] = useState({ total: 0, page: 1, totalPages: 1 });
  const [action, setAction] = useState('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);

  const fetchLogs = useCallback(async (opts) => {
    setLoading(true);
    try {
      const res = await authorityAdminService.listAuditLogs({
        action: opts.action || undefined,
        search: opts.search || undefined,
        page: opts.page,
        limit: 40,
      });
      setLogs(res?.data?.logs ?? []);
      setMeta(res?.meta ?? { total: 0, page: 1, totalPages: 1 });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    authorityAdminService
      .listAuditLogs({
        action: action || undefined,
        search: search || undefined,
        page,
        limit: 40,
      })
      .then((res) => {
        if (!active) return;
        setLogs(res?.data?.logs ?? []);
        setMeta(res?.meta ?? { total: 0, page: 1, totalPages: 1 });
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [action, search, page]);

  return (
    <div>
      <PageHeader
        eyebrow="System Security"
        title="Immutable Audit Log Explorer"
        description="Append-only trail of authentication events, CRUD changes, disciplinary blocks, anti-cheat auto-submits, and administrative overrides."
        actions={
          <Button
            size="sm"
            variant="secondary"
            onClick={() => fetchLogs({ action, search, page })}
          >
            <RefreshCw className="mr-1.5 h-3.5 w-3.5" />
            Refresh
          </Button>
        }
      />

      <Card className="mb-5 grid gap-3 p-4 sm:grid-cols-3">
        <Input
          placeholder="Search actor, target, action, or ID…"
          value={search}
          onChange={(e) => {
            setSearch(e.target.value);
            setPage(1);
          }}
        />
        <Select
          value={action}
          onChange={(e) => {
            setAction(e.target.value);
            setPage(1);
          }}
        >
          {ACTION_OPTIONS.map((opt) => (
            <option key={opt || 'all'} value={opt}>
              {opt ? opt : 'All action types'}
            </option>
          ))}
        </Select>
        <div className="flex items-center justify-end gap-2 text-[12.5px] text-stone-500">
          <span>
            {meta.total} total events · Page {meta.page} of {meta.totalPages}
          </span>
        </div>
      </Card>

      {loading ? (
        <Skeleton className="h-64 w-full" />
      ) : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-[12.5px]">
              <thead className="border-b border-stone-200 bg-stone-50/70 text-[11px] font-semibold uppercase text-stone-500">
                <tr>
                  <th className="px-4 py-3">Timestamp</th>
                  <th className="px-4 py-3">Actor</th>
                  <th className="px-4 py-3">Action</th>
                  <th className="px-4 py-3">Target</th>
                  <th className="px-4 py-3">Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {logs.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="px-4 py-10 text-center text-stone-500">
                      <ScrollText className="mx-auto mb-2 h-6 w-6 text-stone-400" />
                      No audit logs match your filter.
                    </td>
                  </tr>
                ) : (
                  logs.map((log) => (
                    <tr key={log.id} className="align-top">
                      <td className="whitespace-nowrap px-4 py-3 text-stone-500">
                        {new Date(log.created_at).toLocaleString()}
                      </td>
                      <td className="px-4 py-3">
                        <p className="font-semibold text-stone-900">
                          {log.actor?.name || 'System / Device'}
                        </p>
                        <p className="text-[11px] text-stone-500">
                          {log.actor?.email || log.actor_user_id || 'automated'}
                        </p>
                      </td>
                      <td className="px-4 py-3">
                        <Badge
                          variant={
                            log.action === 'RECORD_OVERRIDE' || log.action === 'DISCIPLINARY_ACTION'
                              ? 'danger'
                              : log.action === 'PROCTOR_FLAG' || log.action === 'ASSESSMENT_AUTO_SUBMIT'
                                ? 'warning'
                                : 'primary'
                          }
                        >
                          {log.action}
                        </Badge>
                      </td>
                      <td className="px-4 py-3 font-mono text-[11.5px] text-stone-700">
                        {log.target_type}
                        {log.target_id ? `:${log.target_id.slice(0, 12)}` : ''}
                      </td>
                      <td className="max-w-md px-4 py-3 font-mono text-[11px] text-stone-600">
                        <div className="truncate">{JSON.stringify(log.details_json ?? {})}</div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          {meta.totalPages > 1 && (
            <div className="flex items-center justify-between border-t border-stone-200 px-4 py-3">
              <Button
                size="sm"
                variant="secondary"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
              >
                Previous
              </Button>
              <span className="text-[12px] text-stone-500">
                Page {page} / {meta.totalPages}
              </span>
              <Button
                size="sm"
                variant="secondary"
                disabled={page >= meta.totalPages}
                onClick={() => setPage((p) => Math.min(meta.totalPages, p + 1))}
              >
                Next
              </Button>
            </div>
          )}
        </Card>
      )}
    </div>
  );
}
