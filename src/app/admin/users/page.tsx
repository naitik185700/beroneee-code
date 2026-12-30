'use client';

import { useEffect, useState } from 'react';
import { AdminShell } from '@/components/admin/AdminShell';

interface StaffRow { id: string; name: string; email: string; status: string; roles: string[]; }
interface LogRow { id: string; action: string; entity: string; createdAt: string; actor: { email: string } | null; }

export default function AdminUsersPage() {
  const [staff, setStaff] = useState<StaffRow[]>([]);
  const [logs, setLogs] = useState<LogRow[]>([]);
  useEffect(() => {
    fetch('/api/admin/users', { cache: 'no-store' }).then((r) => r.json()).then((j) => {
      if (j?.success) {
        setStaff(j.data.staff);
        setLogs(j.data.auditLogs);
      }
    });
  }, []);
  return (
    <AdminShell title="Admin Users & RBAC">
      <div className="border border-black/10 bg-white">
        <table className="w-full text-left text-xs">
          <thead className="border-b border-black/10 bg-[#f5f5f5] text-[10px] uppercase tracking-[0.18em] text-[#777777]">
            <tr><th className="px-4 py-3">Name</th><th>Email</th><th>Role</th><th>Status</th></tr>
          </thead>
          <tbody className="divide-y divide-black/10">
            {staff.map((u) => (
              <tr key={u.id}><td className="px-4 py-3 font-medium">{u.name}</td><td>{u.email}</td><td className="text-[10px] uppercase">{u.roles.join(', ')}</td><td className="text-[10px] uppercase">{u.status}</td></tr>
            ))}
          </tbody>
        </table>
      </div>
      <h2 className="mt-8 mb-3 text-[10px] font-medium uppercase tracking-[0.22em]">Security Audit Log</h2>
      <div className="border border-black/10 bg-white">
        <table className="w-full text-left text-xs">
          <thead className="border-b border-black/10 bg-[#f5f5f5] text-[10px] uppercase tracking-[0.18em] text-[#777777]">
            <tr><th className="px-4 py-2.5">Action</th><th>Entity</th><th>Actor</th><th>Time</th></tr>
          </thead>
          <tbody className="divide-y divide-black/10">
            {logs.map((l) => (
              <tr key={l.id}><td className="px-4 py-2 font-mono text-[11px]">{l.action}</td><td>{l.entity}</td><td className="text-[#777777]">{l.actor?.email ?? 'system'}</td><td className="text-[11px] text-[#777777]">{new Date(l.createdAt).toLocaleString('en-IN')}</td></tr>
            ))}
          </tbody>
        </table>
      </div>
    </AdminShell>
  );
}
