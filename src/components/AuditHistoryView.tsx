import { useState } from 'react';
import { ChevronDown, ChevronRight } from 'lucide-react';
import type { AuditLogRecord } from '../types/sokostyle';

interface AuditHistoryViewProps {
  logs: AuditLogRecord[];
}

export function AuditHistoryView({ logs }: AuditHistoryViewProps) {
  const [scopeFilter, setScopeFilter] = useState<string>('all');
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const filtered =
    scopeFilter === 'all' ? logs : logs.filter((l) => l.scope === scopeFilter);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs text-neutral-500">Immutable change record</p>
          <h2 className="font-display text-2xl font-bold text-neutral-950 mt-0.5">
            Configuration History
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-1 p-1 bg-neutral-200/70 rounded-lg">
          {['all', 'business', 'template', 'branch', 'service', 'member', 'resource', 'queue', 'appointment', 'admin'].map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => setScopeFilter(s)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md capitalize cursor-pointer ${
                scopeFilter === s ? 'bg-white text-neutral-950 shadow-sm' : 'text-neutral-600'
              }`}
            >
              {s}
            </button>
          ))}
        </div>
      </div>

      <div className="bg-white border border-neutral-200 rounded-xl overflow-hidden">
        {filtered.length === 0 ? (
          <p className="p-10 text-sm text-neutral-500 text-center">
            No audit events recorded for this filter yet.
          </p>
        ) : (
          <div className="divide-y divide-neutral-200">
            {filtered.map((log) => {
              const isOpen = expandedId === log.id;
              return (
                <div key={log.id} className="p-4 hover:bg-neutral-50/70 transition-colors">
                  <button
                    type="button"
                    onClick={() => setExpandedId(isOpen ? null : log.id)}
                    className="w-full text-left flex items-start justify-between gap-4 cursor-pointer"
                  >
                    <div className="flex items-start gap-2.5">
                      {isOpen ? (
                        <ChevronDown className="w-4 h-4 text-neutral-500 mt-0.5 shrink-0" />
                      ) : (
                        <ChevronRight className="w-4 h-4 text-neutral-500 mt-0.5 shrink-0" />
                      )}
                      <div>
                        <p className="text-sm font-medium text-neutral-950">{log.summary}</p>
                        <p className="text-xs text-neutral-500 mt-1">
                          <span className="capitalize">{log.scope}</span> · {log.scopeName} · Changed by{' '}
                          <span className="text-neutral-700">{log.changedByName}</span> · Effective{' '}
                          <span className="font-mono">{log.effectiveAt}</span>
                        </p>
                      </div>
                    </div>
                    <span className="font-mono text-xs text-neutral-500 tabular-nums shrink-0">
                      v{log.version}
                    </span>
                  </button>

                  {isOpen && (
                    <div className="mt-4 ml-6 grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                      <div className="p-3 rounded-lg bg-[#f6f7f8] border border-neutral-200">
                        <p className="font-medium text-neutral-700 mb-1.5">Previous values</p>
                        <pre className="font-mono text-[11px] text-neutral-600 whitespace-pre-wrap break-words">
                          {JSON.stringify(log.previousValues, null, 2)}
                        </pre>
                      </div>
                      <div className="p-3 rounded-lg bg-teal-50/50 border border-teal-200">
                        <p className="font-medium text-teal-900 mb-1.5">New values</p>
                        <pre className="font-mono text-[11px] text-teal-950 whitespace-pre-wrap break-words">
                          {JSON.stringify(log.newValues, null, 2)}
                        </pre>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
