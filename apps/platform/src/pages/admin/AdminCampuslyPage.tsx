import { useCallback, useEffect, useState } from 'react';
import { cardClass, errorClass, inputClass, primaryButton } from '../../lib/ui';
import { callFunction } from '../../services/adminFunction';
import { KnowledgePanel } from './KnowledgePanel';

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
interface Settings { enabled: boolean; maintenance_message: string; daily_limit: number; max_upload_mb: number; live_search: boolean }
interface UsageRow { provider: string; answered: number; failed: number }
interface Usage { days: number; today: number; providers: UsageRow[] }
interface DiagStep { name: string; ok: boolean; detail: string }
interface DocRow { title: string; url: string; status: string; error: string | null; published_at: string | null; retrieved_at: string | null }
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

const PROVIDER_NAMES: Record<string, string> = { groq: 'Groq', gemini: 'Google Gemini', nvidia: 'NVIDIA Nemotron' };
const PERIODS = [
  { days: 1, label: 'Today' },
  { days: 7, label: '7 days' },
  { days: 30, label: '30 days' },
  { days: 90, label: '90 days' },
  { days: 365, label: '1 year' },
];

const secondaryButton =
  'rounded-xl border border-light-outline-variant bg-light-surface-container-lowest px-3.5 py-2 font-label text-label-md text-light-primary disabled:opacity-50';

function yesNo(value: boolean | null): string {
  return value === null ? 'Not tested' : value ? 'Yes' : 'No';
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

  const [settings, setSettings] = useState<Settings | null>(null);
  const [usage, setUsage] = useState<Usage | null>(null);
  const [days, setDays] = useState(30);
  const [settingsMsg, setSettingsMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [savingSettings, setSavingSettings] = useState(false);

  const [diag, setDiag] = useState<{ steps: DiagStep[]; samples: string[] } | null>(null);
  const [pageUrl, setPageUrl] = useState('');
  const [docs, setDocs] = useState<DocRow[] | null>(null);
  const [kbNote, setKbNote] = useState<string | null>(null);

  const loadOverview = useCallback(async (period: number) => {
    try {
      const result = await callFunction<{ settings: Settings; usage: Usage }>('campusly-admin', { action: 'overview', days: period });
      setSettings((old) => old ?? result.settings);
      setUsage(result.usage);
      setSettingsMsg(null);
    } catch (error) {
      setSettingsMsg({ ok: false, text: (error as Error).message });
    }
  }, []);

  useEffect(() => {
    void loadOverview(days);
  }, [days, loadOverview]);

  async function saveSettings() {
    if (!settings) return;
    setSavingSettings(true);
    setSettingsMsg(null);
    try {
      const result = await callFunction<{ settings: Settings }>('campusly-admin', { action: 'save', ...settings });
      setSettings(result.settings);
      setSettingsMsg({ ok: true, text: 'Saved. Students see the change straight away.' });
    } catch (error) {
      setSettingsMsg({ ok: false, text: (error as Error).message });
    } finally {
      setSavingSettings(false);
    }
  }

  async function checkWebsite() {
    setKbBusy('diagnose');
    setKbError(null);
    setDiag(null);
    try {
      setDiag(await callFunction<{ steps: DiagStep[]; samples: string[] }>('campusly-ingest', { action: 'diagnose', slug: 'fustech-website' }));
    } catch (error) {
      setKbError((error as Error).message);
    } finally {
      setKbBusy(null);
    }
  }

  async function addPage() {
    setKbBusy('add');
    setKbError(null);
    setKbNote(null);
    try {
      const result = await callFunction<{ added: { outcome: string; title: string; characters: number } }>('campusly-ingest', { action: 'add_page', slug: 'fustech-website', url: pageUrl });
      setKbNote(`${result.added.outcome === 'unchanged' ? 'Already up to date' : 'Saved'}: "${result.added.title || pageUrl}" (${result.added.characters} characters read).`);
      setPageUrl('');
      await loadSources();
    } catch (error) {
      setKbError((error as Error).message);
    } finally {
      setKbBusy(null);
    }
  }

  async function showDocuments() {
    setKbBusy('docs');
    setKbError(null);
    try {
      const result = await callFunction<{ documents: DocRow[] }>('campusly-ingest', { action: 'documents', slug: 'fustech-website' });
      setDocs(result.documents);
    } catch (error) {
      setKbError((error as Error).message);
    } finally {
      setKbBusy(null);
    }
  }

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
      <section className={`${cardClass} flex flex-col gap-4`}>
        <div>
          <h2 className="font-headline text-title-md text-light-primary">Settings</h2>
          <p className="font-body text-body-sm text-light-on-surface-variant">Changes apply to students straight away.</p>
        </div>
        {settings ? (
          <>
            <label className="flex items-center justify-between gap-3 rounded-xl border border-light-outline-variant p-3">
              <span className="flex flex-col">
                <span className="font-label text-label-lg text-light-primary">Campusly AI is {settings.enabled ? 'ON' : 'OFF (maintenance)'}</span>
                <span className="font-body text-body-sm text-light-on-surface-variant">Turn it off to pause chat for every student.</span>
              </span>
              <input type="checkbox" role="switch" className="h-6 w-11 shrink-0 accent-electric-blue" checked={settings.enabled} onChange={(e) => setSettings({ ...settings, enabled: e.target.checked })} />
            </label>
            <label className="flex items-center justify-between gap-4 rounded-xl bg-light-surface-container-low p-4">
              <span>
                <span className="block font-label text-label-lg text-light-primary">Live web search</span>
                <span className="block font-body text-body-sm text-light-on-surface-variant">
                  When Campusly cannot find the answer in its own knowledge, it checks trusted web sources and labels the result as unofficial.
                </span>
              </span>
              <input type="checkbox" role="switch" className="h-6 w-11 shrink-0 accent-electric-blue" checked={settings.live_search} onChange={(e) => setSettings({ ...settings, live_search: e.target.checked })} />
            </label>
            <div className="flex flex-col gap-1.5">
              <label htmlFor="maint" className="font-label text-label-md text-light-primary">Maintenance message (shown when it is off)</label>
              <textarea id="maint" rows={3} maxLength={300} className={inputClass} value={settings.maintenance_message} onChange={(e) => setSettings({ ...settings, maintenance_message: e.target.value })} />
              <span className="font-body text-body-sm text-light-on-surface-variant">{settings.maintenance_message.length}/300</span>
            </div>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="flex flex-col gap-1.5">
                <label htmlFor="limit" className="font-label text-label-md text-light-primary">Questions per student per day</label>
                <input id="limit" type="number" min={1} max={500} className={inputClass} value={settings.daily_limit} onChange={(e) => setSettings({ ...settings, daily_limit: Number(e.target.value) })} />
              </div>
              <div className="flex flex-col gap-1.5">
                <label htmlFor="upload" className="font-label text-label-md text-light-primary">Largest upload (MB, 1 to 10)</label>
                <input id="upload" type="number" min={1} max={10} className={inputClass} value={settings.max_upload_mb} onChange={(e) => setSettings({ ...settings, max_upload_mb: Number(e.target.value) })} />
              </div>
            </div>
            {settingsMsg ? <p role="status" className={settingsMsg.ok ? 'font-body text-body-sm text-success' : errorClass}>{settingsMsg.text}</p> : null}
            <button type="button" className={primaryButton} disabled={savingSettings} onClick={() => void saveSettings()}>{savingSettings ? 'Saving…' : 'Save settings'}</button>
          </>
        ) : settingsMsg ? (
          <p role="alert" className={errorClass}>{settingsMsg.text}</p>
        ) : (
          <p className="font-body text-body-sm text-light-on-surface-variant">Loading…</p>
        )}
      </section>

      <section className={`${cardClass} flex flex-col gap-3`}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-headline text-title-md text-light-primary">Which AI answers students</h2>
            <p className="font-body text-body-sm text-light-on-surface-variant">Share of answers by each service. Counts only; no questions are recorded.</p>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {PERIODS.map((p) => (
              <button key={p.days} type="button" onClick={() => setDays(p.days)} className={`rounded-full border px-3 py-1 font-label text-label-sm ${days === p.days ? 'border-electric-blue bg-sky-tint text-electric-blue' : 'border-light-outline-variant text-light-on-surface-variant'}`}>{p.label}</button>
            ))}
          </div>
        </div>
        {usage ? (
          (() => {
            const total = usage.providers.reduce((sum, r) => sum + r.answered, 0);
            if (usage.providers.length === 0 || (total === 0 && usage.providers.every((r) => r.failed === 0))) {
              return <p className="font-body text-body-sm text-light-on-surface-variant">No questions answered in this period yet.</p>;
            }
            const top = [...usage.providers].sort((a, b) => b.answered - a.answered)[0];
            return (
              <>
                <p className="font-body text-body-sm text-light-on-surface">
                  {total} answers in this period{total > 0 ? `. Most used: ` : '.'}
                  {total > 0 ? <strong>{PROVIDER_NAMES[top.provider] ?? top.provider} ({Math.round((top.answered / total) * 100)}%)</strong> : null}
                  {days !== 1 ? ` · ${usage.today} today` : ''}
                </p>
                {usage.providers.map((r) => {
                  const pct = total > 0 ? Math.round((r.answered / total) * 100) : 0;
                  return (
                    <div key={r.provider} className="flex flex-col gap-1">
                      <div className="flex items-center justify-between gap-2 font-body text-body-sm">
                        <span className="font-label text-label-md text-light-primary">{PROVIDER_NAMES[r.provider] ?? r.provider}</span>
                        <span className="text-light-on-surface-variant">{r.answered} answers · {pct}%{r.failed ? ` · ${r.failed} failed attempts` : ''}</span>
                      </div>
                      <div className="h-2.5 overflow-hidden rounded-full bg-light-surface-container-high" role="img" aria-label={`${PROVIDER_NAMES[r.provider] ?? r.provider} ${pct} percent`}>
                        <div className="h-full rounded-full bg-electric-blue" style={{ width: `${pct}%` }} />
                      </div>
                    </div>
                  );
                })}
                <p className="font-body text-body-sm text-light-on-surface-variant">A "failed attempt" means that service could not answer, so the next one was tried.</p>
              </>
            );
          })()
        ) : null}
      </section>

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

        <div className="flex flex-wrap gap-2">
          <button type="button" className={secondaryButton} disabled={kbBusy !== null} onClick={() => void checkWebsite()}>
            {kbBusy === 'diagnose' ? 'Checking…' : 'Check website'}
          </button>
          <button type="button" className={secondaryButton} disabled={kbBusy !== null} onClick={() => void showDocuments()}>
            {kbBusy === 'docs' ? 'Loading…' : 'Show pages Campusly has read'}
          </button>
        </div>

        <div className="flex flex-col gap-2 sm:flex-row">
          <input className={inputClass} value={pageUrl} onChange={(e) => setPageUrl(e.target.value)} placeholder="Add one page, e.g. the admissions page address" aria-label="Page address to add" />
          <button type="button" className={secondaryButton} disabled={kbBusy !== null || !pageUrl.trim()} onClick={() => void addPage()}>
            {kbBusy === 'add' ? 'Reading…' : 'Add page'}
          </button>
        </div>
        {kbNote ? <p role="status" className="font-body text-body-sm text-success">{kbNote}</p> : null}

        {diag ? (
          <div className="flex flex-col gap-1.5 rounded-xl bg-light-surface-container-low p-3 font-body text-body-sm">
            <span className="font-label text-label-md text-light-primary">What Campusly sees on the website</span>
            {diag.steps.map((st) => (
              <div key={st.name} className={st.ok ? 'text-light-on-surface' : 'text-light-error'}>
                {st.ok ? '✓' : '✗'} <strong>{st.name}:</strong> {st.detail}
              </div>
            ))}
          </div>
        ) : null}

        {docs ? (
          <div className="flex flex-col gap-1.5 rounded-xl bg-light-surface-container-low p-3 font-body text-body-sm">
            <span className="font-label text-label-md text-light-primary">Pages read from the official website ({docs.length})</span>
            {docs.length === 0 ? <span className="text-light-on-surface-variant">Nothing yet. Press "Read website now" or "Add page".</span> : null}
            {docs.map((d) => (
              <div key={d.url} className={d.status === 'ready' ? 'text-light-on-surface' : 'text-light-error'}>
                {d.status === 'ready' ? '✓' : '✗'} {d.title || d.url} <span className="text-light-on-surface-variant">({d.url}){d.error ? ` — ${d.error}` : ''}</span>
              </div>
            ))}
          </div>
        ) : null}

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

      <KnowledgePanel />
    </div>
  );
}
