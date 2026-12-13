import { useCallback, useEffect, useState } from 'react';
import { supabase } from '@fustechhub/shared';
import { cardClass, errorClass, inputClass, primaryButton } from '../../lib/ui';
import { functionErrorMessage } from '../../services/functionError';

// Admin-only tools for Campusly AI: test every AI service, and manage what Campusly knows.
// The AI keys never come here. The tests run on the server and return only a safe report.

interface Check { name: string; ok: boolean; detail: string }
interface Report {
  id: string; label: string; model: string; endpoint: string;
  keyConfigured: boolean; key: string;
  authenticated: boolean | null; endpointResponded: boolean; modelAccessible: boolean | null;
  responseMs: number | null; passed: boolean; error: string | null; checks: Check[];
}
interface Source {
  id: string; slug: string; name: string; kind: string; trust: string; base_url: string | null;
  enabled: boolean; max_pages: number; last_run_at: string | null; last_status: string | null; last_error: string | null;
  documents: number; ready: number; failed: number; chunks: number;
}
interface RunSummary {
  source: string; discovered: number; added: number; updated: number; unchanged: number; failed: number;
  removed: number; skippedByRobots: number; notes: string[];
}

const TARGETS = [
  { id: 'groq', label: 'Groq' },
  { id: 'gemini', label: 'Gemini' },
  { id: 'nvidia', label: 'Nemotron Super VL' },
  { id: 'embed', label: 'Embed' },
  { id: 'rerank', label: 'Rerank' },
  { id: 'parse', label: 'Parse' },
];

const secondaryButton =
  'rounded-xl border border-light-outline-variant bg-light-surface-container-lowest px-3.5 py-2 font-label text-label-md text-light-primary disabled:opacity-50';

function yesNo(value: boolean | null): string {
  return value === null ? 'Not tested' : value ? 'Yes' : 'No';
}

async function callFunction<T>(name: string, body: Record<string, unknown>): Promise<T> {
  const { data, error } = await supabase.functions.invoke<T>(name, { body });
  if (error) throw new Error(await functionErrorMessage(error, 'The request failed. Check that the function is deployed.'));
  return data as T;
}

function ReportCard({ report }: { report: Report }) {
  const rows: [string, string][] = [
    ['Model', report.model],
    ['Endpoint', report.endpoint],
    ['API key', report.key],
    ['Authentication succeeded', yesNo(report.authenticated)],
    ['Endpoint responded', yesNo(report.endpointResponded)],
    ['Model accessible', yesNo(report.modelAccessible)],
    ['Response time', report.responseMs === null ? '-' : `${report.responseMs} ms`],
  ];
  return (
    <div className={`${cardClass} flex flex-col gap-3`}>
      <div className="flex items-center justify-between gap-2">
        <h3 className="font-headline text-title-md text-light-primary">{report.label}</h3>
        <span className={`rounded-full px-2.5 py-1 font-label text-label-sm ${report.passed ? 'bg-sky-tint text-success' : 'bg-light-error-container text-light-on-error-container'}`}>
          {report.passed ? 'Passed' : 'Not passed'}
        </span>
      </div>
      <dl className="grid grid-cols-1 gap-x-4 gap-y-1 sm:grid-cols-[180px_1fr]">
        {rows.map(([k, v]) => (
          <div key={k} className="contents">
            <dt className="font-label text-label-md text-light-on-surface-variant">{k}</dt>
            <dd className="break-all font-body text-body-sm text-light-on-surface">{v}</dd>
          </div>
        ))}
      </dl>
      {report.checks.length > 0 ? (
        <ul className="flex flex-col gap-1 font-body text-body-sm">
          {report.checks.map((c) => (
            <li key={c.name} className={c.ok ? 'text-light-on-surface-variant' : 'text-light-error'}>
              {c.ok ? '✓' : '✗'} {c.name}: {c.detail}
            </li>
          ))}
        </ul>
      ) : null}
      {report.error ? <p className={errorClass}>{report.error}</p> : null}
    </div>
  );
}

export default function AdminCampuslyPage() {
  const [reports, setReports] = useState<Record<string, Report>>({});
  const [order, setOrder] = useState<string[]>([]);
  const [testing, setTesting] = useState<string | null>(null);
  const [testError, setTestError] = useState<string | null>(null);

  const [sources, setSources] = useState<Source[]>([]);
  const [kbError, setKbError] = useState<string | null>(null);
  const [kbBusy, setKbBusy] = useState<string | null>(null);
  const [runs, setRuns] = useState<RunSummary[]>([]);
  const [addresses, setAddresses] = useState<Record<string, string>>({});

  const loadSources = useCallback(async () => {
    try {
      const result = await callFunction<{ sources: Source[] }>('campusly-ingest', { action: 'status' });
      setSources(result.sources ?? []);
      setAddresses(Object.fromEntries((result.sources ?? []).map((s) => [s.slug, s.base_url ?? ''])));
      setKbError(null);
    } catch (error) {
      setKbError((error as Error).message);
    }
  }, []);

  useEffect(() => {
    void loadSources();
  }, [loadSources]);

  async function runTests(target: string) {
    setTesting(target);
    setTestError(null);
    try {
      const result = await callFunction<{ reports: Report[]; order?: string[] }>('campusly-admin-test', { target });
      setReports((old) => ({ ...old, ...Object.fromEntries(result.reports.map((r) => [r.id, r])) }));
      if (result.order) setOrder(result.order);
    } catch (error) {
      setTestError((error as Error).message);
    } finally {
      setTesting(null);
    }
  }

  async function kbAction(key: string, body: Record<string, unknown>) {
    setKbBusy(key);
    setKbError(null);
    try {
      const result = await callFunction<{ results?: RunSummary[] }>('campusly-ingest', body);
      if (result.results) setRuns(result.results);
      await loadSources();
    } catch (error) {
      setKbError((error as Error).message);
    } finally {
      setKbBusy(null);
    }
  }

  const shown = TARGETS.map((t) => reports[t.id]).filter(Boolean);

  return (
    <div className="flex flex-col gap-5">
      <section className={`${cardClass} flex flex-col gap-3`}>
        <div>
          <h2 className="font-headline text-title-md text-light-primary">API test environment</h2>
          <p className="font-body text-body-sm text-light-on-surface-variant">
            Runs on the server with the keys stored there. Only administrators can use this. Keys are never shown.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" className={primaryButton} disabled={testing !== null} onClick={() => void runTests('all')}>
            {testing === 'all' ? 'Testing all…' : 'Test everything'}
          </button>
          {TARGETS.map((t) => (
            <button key={t.id} type="button" className={secondaryButton} disabled={testing !== null} onClick={() => void runTests(t.id)}>
              {testing === t.id ? 'Testing…' : t.label}
            </button>
          ))}
        </div>
        {order.length > 0 ? (
          <p className="font-body text-body-sm text-light-on-surface-variant">Chat provider order: {order.join(' → ')}</p>
        ) : null}
        {testError ? <p role="alert" className={errorClass}>{testError}</p> : null}
      </section>

      {shown.map((r) => (
        <ReportCard key={r.id} report={r} />
      ))}

      <section className={`${cardClass} flex flex-col gap-4`}>
        <div>
          <h2 className="font-headline text-title-md text-light-primary">Knowledge base</h2>
          <p className="font-body text-body-sm text-light-on-surface-variant">
            What Campusly can answer from. The official FUSTECH website is read politely (robots.txt respected, public pages only).
            Updates and approved accommodation are copied from FUSTECHHub itself.
          </p>
        </div>
        {kbError ? <p role="alert" className={errorClass}>{kbError}</p> : null}

        {sources.map((s) => (
          <div key={s.id} className="flex flex-col gap-2 rounded-xl border border-light-outline-variant p-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-label text-label-lg text-light-primary">{s.name}</span>
              <span className="font-body text-body-sm text-light-on-surface-variant">
                {s.ready}/{s.documents} documents ready · {s.chunks} passages{s.failed ? ` · ${s.failed} failed` : ''}
              </span>
            </div>
            <p className="font-body text-body-sm text-light-on-surface-variant">
              Last run: {s.last_run_at ? new Date(s.last_run_at).toLocaleString('en-NG') : 'never'}
              {s.last_status ? ` (${s.last_status})` : ''}
              {s.last_error ? ` — ${s.last_error}` : ''}
            </p>
            {s.kind === 'official_website' ? (
              <div className="flex flex-col gap-2 sm:flex-row">
                <input
                  className={inputClass}
                  value={addresses[s.slug] ?? ''}
                  placeholder="https://official-fustech-website"
                  onChange={(e) => setAddresses((old) => ({ ...old, [s.slug]: e.target.value }))}
                  aria-label="Official website address"
                />
                <button type="button" className={secondaryButton} disabled={kbBusy !== null} onClick={() => void kbAction(`save-${s.slug}`, { action: 'set_source', slug: s.slug, base_url: addresses[s.slug] })}>
                  Save address
                </button>
                <button type="button" className={primaryButton} disabled={kbBusy !== null || !s.base_url} onClick={() => void kbAction(`run-${s.slug}`, { action: 'run_source', slug: s.slug })}>
                  {kbBusy === `run-${s.slug}` ? 'Reading website…' : 'Read website now'}
                </button>
              </div>
            ) : null}
          </div>
        ))}

        <button type="button" className={primaryButton} disabled={kbBusy !== null} onClick={() => void kbAction('sync', { action: 'sync_fustechhub' })}>
          {kbBusy === 'sync' ? 'Syncing…' : 'Sync updates and accommodation'}
        </button>

        {runs.length > 0 ? (
          <div className="flex flex-col gap-2 rounded-xl bg-light-surface-container-low p-3 font-body text-body-sm text-light-on-surface">
            <span className="font-label text-label-md">Last action</span>
            {runs.map((r) => (
              <div key={r.source}>
                <strong>{r.source}</strong>: found {r.discovered}, added {r.added}, updated {r.updated}, unchanged {r.unchanged}, failed {r.failed}, removed {r.removed}
                {r.skippedByRobots ? `, skipped by robots.txt ${r.skippedByRobots}` : ''}
                {r.notes.map((n) => (
                  <div key={n} className="text-light-on-surface-variant">• {n}</div>
                ))}
              </div>
            ))}
          </div>
        ) : null}
      </section>
    </div>
  );
}
