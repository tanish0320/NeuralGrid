import React, { useState, useEffect } from 'react';
import {
  RefreshCw,
  Search,
  ShieldAlert,
  ShieldCheck,
  User,
} from 'lucide-react';
import { Badge } from '../components/common/Badge';
import { api } from '../services/api';
import { AuditRecord } from '../types/api';

export const GovernanceAudit: React.FC = () => {
  const [logs, setLogs] = useState<AuditRecord[]>([]);
  const [filterText, setFilterText] = useState<string>('');
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [selectedLog, setSelectedLog] = useState<AuditRecord | null>(null);

  const loadLogs = async () => {
    setIsLoading(true);
    try {
      const data = await api.getAuditLogs(150);
      setLogs(data);
    } catch (_) {
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadLogs();
  }, []);

  const filteredLogs = logs.filter(
    (l) =>
      l.action.toLowerCase().includes(filterText.toLowerCase()) ||
      l.actor.toLowerCase().includes(filterText.toLowerCase()) ||
      l.entity_type.toLowerCase().includes(filterText.toLowerCase()) ||
      (l.entity_id && l.entity_id.toLowerCase().includes(filterText.toLowerCase()))
  );

  return (
    <div className="space-y-5">
      {/* Top Header Card */}
      <div className="bg-white border border-slate-200 rounded-xl px-5 py-4 shadow-card flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center flex-shrink-0">
            <ShieldAlert className="w-4 h-4" />
          </div>
          <div>
            <div className="text-sm font-semibold text-slate-900 flex flex-wrap items-center gap-2">
              <span>Immutable Governance &amp; Audit Ledger</span>
              <Badge type="PUBLIC_SOURCE" label="Tamper-Evident UTC Log" />
            </div>
            <p className="text-xs text-slate-500 mt-0.5">
              Traceable accountability for external discovery, model forecasts, operator approvals, and TwinNode transfers.
            </p>
          </div>
        </div>

        <button
          onClick={loadLogs}
          disabled={isLoading}
          className="px-3.5 py-2 bg-white hover:bg-slate-50 border border-slate-200 rounded-lg text-xs font-medium text-slate-700 flex items-center gap-1.5 transition-colors flex-shrink-0"
        >
          <RefreshCw className={`w-3.5 h-3.5 text-slate-500 ${isLoading ? 'animate-spin' : ''}`} />
          <span>Refresh Audit Trail</span>
        </button>
      </div>

      {/* Search & Audit Table */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Table of Events */}
        <div className="lg:col-span-8 bg-white border border-slate-200 rounded-xl shadow-card overflow-hidden flex flex-col">
          <div className="px-5 py-3.5 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
            <div className="relative flex-1 max-w-sm">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                placeholder="Filter by action, actor, or entity..."
                value={filterText}
                onChange={(e) => setFilterText(e.target.value)}
                className="w-full bg-white border border-slate-200 rounded-lg pl-9 pr-3 py-1.5 text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
              />
            </div>
            <span className="text-xs text-slate-500 font-mono tabular-nums">
              {filteredLogs.length} records
            </span>
          </div>

          <div className="overflow-x-auto max-h-[560px] overflow-y-auto">
            <table className="w-full text-left text-xs">
              <thead className="sticky top-0 bg-slate-50 border-b border-slate-200 text-slate-500 font-medium z-10">
                <tr>
                  <th className="py-2.5 px-5">Timestamp (UTC)</th>
                  <th className="py-2.5 px-4">Actor</th>
                  <th className="py-2.5 px-4">Action</th>
                  <th className="py-2.5 px-4">Entity</th>
                  <th className="py-2.5 px-5">Version</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-slate-700">
                {filteredLogs.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-10 text-center text-slate-500">
                      No audit records found.
                    </td>
                  </tr>
                ) : (
                  filteredLogs.map((log) => {
                    const isSelected = selectedLog?.id === log.id;
                    return (
                      <tr
                        key={log.id}
                        onClick={() => setSelectedLog(log)}
                        className={`cursor-pointer transition-colors ${
                          isSelected ? 'bg-blue-50/70' : 'hover:bg-slate-50'
                        }`}
                      >
                        <td className="py-3 px-5 text-slate-500 font-mono tabular-nums text-[11px]">
                          {log.timestamp.substring(11, 19)}
                        </td>
                        <td className="py-3 px-4 font-medium text-slate-900">
                          <span className="inline-flex items-center gap-1.5">
                            <User className="w-3.5 h-3.5 text-slate-400" />
                            <span>{log.actor}</span>
                          </span>
                        </td>
                        <td className="py-3 px-4 font-mono text-blue-600 font-medium">{log.action}</td>
                        <td className="py-3 px-4 font-mono text-slate-500 truncate max-w-[140px]">
                          {log.entity_type}
                        </td>
                        <td className="py-3 px-5 font-mono text-violet-700 font-semibold tabular-nums">
                          {log.state_version ?? '—'}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Selected Record Detail Drawer */}
        <div className="lg:col-span-4 bg-white border border-slate-200 rounded-xl p-5 shadow-card flex flex-col justify-between overflow-y-auto h-[630px]">
          {selectedLog ? (
            <div className="space-y-4">
              <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                <span className="text-sm font-semibold font-mono text-slate-900">
                  Audit Record #{String(selectedLog.id).substring(0, 8)}
                </span>
                <Badge type="PUBLIC_SOURCE" label="Log Entry" />
              </div>

              <div className="space-y-3 text-xs bg-slate-50 p-3.5 rounded-lg border border-slate-200/80">
                <div>
                  <span className="text-slate-500 text-[11px] block">Action</span>
                  <span className="text-blue-600 font-mono font-semibold">{selectedLog.action}</span>
                </div>
                <div>
                  <span className="text-slate-500 text-[11px] block">Actor</span>
                  <span className="text-slate-900 font-medium">{selectedLog.actor}</span>
                </div>
                <div>
                  <span className="text-slate-500 text-[11px] block">Entity</span>
                  <span className="text-slate-900 font-mono">
                    {selectedLog.entity_type} ({selectedLog.entity_id || 'N/A'})
                  </span>
                </div>
                <div>
                  <span className="text-slate-500 text-[11px] block">Timestamp</span>
                  <span className="text-slate-700 font-mono tabular-nums">{selectedLog.timestamp}</span>
                </div>
              </div>

              <div>
                <span className="text-slate-900 text-xs font-semibold block mb-1.5">Payload Details</span>
                <pre className="p-3.5 bg-slate-50 border border-slate-200 rounded-lg text-[11px] font-mono text-slate-700 overflow-x-auto max-h-72 leading-relaxed">
                  {JSON.stringify(selectedLog.details, null, 2)}
                </pre>
              </div>
            </div>
          ) : (
            <div className="h-full flex items-center justify-center text-xs text-slate-500 text-center px-4">
              Select an audit record to inspect full JSON details and provenance.
            </div>
          )}

          <div className="pt-3 mt-4 border-t border-slate-100 text-[11px] text-slate-500 flex items-center gap-1.5">
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
            <span>SQLite WAL-backed append-only trail</span>
          </div>
        </div>
      </div>
    </div>
  );
};
