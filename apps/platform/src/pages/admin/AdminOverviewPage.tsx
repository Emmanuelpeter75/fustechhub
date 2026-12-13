import { useCallback, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { StateMessage } from '@fustechhub/ui';
import { ConfirmDialog } from '../../components/Modal';
import { useAsyncData } from '../../hooks/useAsyncData';
import { cardClass, timeAgo } from '../../lib/ui';
import {
  dismissActivity, fetchOverview, fetchRecentActivity, type ActivityItem,
} from '../../services/adminData';

const ACTIVITY: Record<string, { icon: string; title: string }> = {
  student_registered: { icon: 'person_add', title: 'New student registered' },
  agent_registered: { icon: 'real_estate_agent', title: 'New agent registered' },
  listing_submitted: { icon: 'apartment', title: 'Accommodation submitted' },
  listing_approved: { icon: 'check_circle', title: 'Accommodation approved' },
  listing_rejected: { icon: 'cancel', title: 'Accommodation not approved' },
  edit_requested: { icon: 'edit_note', title: 'Listing edit requested' },
  edit_approved: { icon: 'task_alt', title: 'Listing edit approved' },
  edit_rejected: { icon: 'cancel', title: 'Listing edit not approved' },
  deletion_requested: { icon: 'delete_sweep', title: 'Listing deletion requested' },
  deletion_approved: { icon: 'delete', title: 'Listing removed' },
  deletion_rejected: { icon: 'cancel', title: 'Listing deletion not approved' },
  admin_update_published: { icon: 'campaign', title: 'Admin update published' },
  hod_update_published: { icon: 'school', title: 'HOD update published' },
  student_suspended: { icon: 'block', title: 'Student suspended' },
  student_reactivated: { icon: 'lock_open', title: 'Student reactivated' },
  hod_accepted: { icon: 'verified', title: 'HOD invitation accepted' },
  hod_revoked: { icon: 'person_remove', title: 'HOD access revoked' },
};

type Period = 'today' | '7d' | '30d';
const PERIOD_LABEL: Record<Period, string> = { today: 'Today', '7d': 'Last 7 days', '30d': 'Last month' };
const TODAY_LIMIT = 5;
const DAY_LIMIT = 10;

// Days are counted in Lagos time so "Today" matches the admin's own day.
const DAY_FORMAT = new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Lagos', year: 'numeric', month: '2-digit', day: '2-digit' });
const dayKey = (value: string | number | Date) => DAY_FORMAT.format(new Date(value));
const dayLabel = (key: string, todayKey: string) => {
  if (key === todayKey) return 'Today';
  if (key === dayKey(Date.now() - 86_400_000)) return 'Yesterday';
  return new Date(`${key}T12:00:00+01:00`).toLocaleDateString('en-NG', { weekday: 'long', day: 'numeric', month: 'short' });
};

function ActivityRow({ item, onDelete }: { item: ActivityItem; onDelete: () => void }) {
  const meta = ACTIVITY[item.kind] ?? { icon: 'info', title: item.kind };
  return (
    <li className="flex items-center gap-3">
      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-sky-tint text-electric-blue">
        <span className="material-symbols-outlined text-[20px]" aria-hidden="true">{meta.icon}</span>
      </span>
      <div className="min-w-0 flex-1">
        <p className="font-label text-label-lg text-light-primary">{meta.title}</p>
        <p className="truncate font-body text-body-sm text-light-on-surface-variant">
          {item.name ? `${item.name} · ` : ''}{timeAgo(item.at)}
        </p>
      </div>
      <button
        type="button"
        onClick={onDelete}
        aria-label={`Remove “${meta.title}” from recent activity`}
        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-light-on-surface-variant hover:bg-light-surface-container hover:text-light-error"
      >
        <span className="material-symbols-outlined text-[20px]" aria-hidden="true">delete</span>
      </button>
    </li>
  );
}

function RecentActivity() {
  const load = useCallback(fetchRecentActivity, []);
  const { data, error, isLoading, reload } = useAsyncData(load);
  const [period, setPeriod] = useState<Period>('today');
  const [showAllToday, setShowAllToday] = useState(false);
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});
  const [pending, setPending] = useState<{ keys: string[]; label: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  const todayKey = dayKey(Date.now());

  // Items inside the chosen period, newest first, grouped by day.
  const { groups, count } = useMemo(() => {
    const items = data ?? [];
    const cutoff = Date.now() - (period === '7d' ? 7 : 31) * 86_400_000;
    const inPeriod = items.filter((i) => (period === 'today' ? dayKey(i.at) === todayKey : new Date(i.at).getTime() >= cutoff));
    const map = new Map<string, ActivityItem[]>();
    for (const item of inPeriod) {
      const key = dayKey(item.at);
      map.set(key, [...(map.get(key) ?? []), item]);
    }
    return { groups: [...map.entries()].sort((a, b) => (a[0] < b[0] ? 1 : -1)), count: inPeriod.length };
  }, [data, period, todayKey]);

  async function confirmDelete() {
    if (!pending) return;
    setBusy(true);
    setActionError(null);
    try {
      await dismissActivity(pending.keys);
      setPending(null);
      reload();
    } catch (caught) {
      setActionError(caught instanceof Error ? caught.message : 'Something went wrong.');
    } finally {
      setBusy(false);
    }
  }

  const allKeys = groups.flatMap(([, items]) => items.map((i) => i.key));

  return (
    <section className={cardClass} aria-labelledby="recent-activity">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h2 id="recent-activity" className="font-headline text-title-md text-light-primary">Recent Activity</h2>
        <div className="flex items-center gap-2">
          <label htmlFor="activity-period" className="sr-only">Show activity for</label>
          <select
            id="activity-period"
            value={period}
            onChange={(e) => setPeriod(e.target.value as Period)}
            className="rounded-full border border-light-outline-variant bg-light-surface-container-lowest py-1.5 pl-3 pr-8 font-label text-label-md text-light-primary focus:border-electric-blue focus:outline-none"
          >
            {(Object.keys(PERIOD_LABEL) as Period[]).map((p) => <option key={p} value={p}>{PERIOD_LABEL[p]}</option>)}
          </select>
          {count > 0 ? (
            <button
              type="button"
              onClick={() => setPending({ keys: allKeys, label: `all ${count} activities shown for ${PERIOD_LABEL[period].toLowerCase()}` })}
              className="font-label text-label-md text-light-error hover:underline"
            >
              Clear
            </button>
          ) : null}
        </div>
      </div>

      {isLoading ? <p className="font-body text-body-sm text-light-on-surface-variant">Loading…</p> : null}
      {error ? <StateMessage icon="error" title="Could not load activity" description={error} actionLabel="Try again" onAction={reload} /> : null}
      {data && count === 0 ? (
        <p className="font-body text-body-sm text-light-on-surface-variant">
          {period === 'today' ? 'No activity today.' : 'No activity in this period.'}
        </p>
      ) : null}

      <div className="flex flex-col gap-5">
        {groups.map(([key, items]) => {
          const isToday = period === 'today';
          const limit = isToday ? TODAY_LIMIT : DAY_LIMIT;
          const open = isToday ? showAllToday : expanded[key];
          const shown = open ? items : items.slice(0, limit);
          return (
            <div key={key} className="flex flex-col gap-3">
              {!isToday ? (
                <div className="flex items-center justify-between border-b border-light-outline-variant/60 pb-1.5">
                  <h3 className="font-label text-label-md text-light-on-surface-variant">{dayLabel(key, todayKey)}</h3>
                  <span className="font-body text-body-sm tabular-nums text-light-on-surface-variant">{items.length}</span>
                </div>
              ) : null}
              <ul className="flex flex-col gap-3">
                {shown.map((item) => (
                  <ActivityRow key={item.key} item={item} onDelete={() => setPending({ keys: [item.key], label: 'this activity' })} />
                ))}
              </ul>
              {items.length > limit ? (
                <button
                  type="button"
                  onClick={() => (isToday ? setShowAllToday(!open) : setExpanded((c) => ({ ...c, [key]: !open })))}
                  className="self-start font-label text-label-md text-electric-blue hover:underline"
                >
                  {open ? 'Show less' : `Show ${items.length - limit} more`}
                </button>
              ) : null}
            </div>
          );
        })}
      </div>

      {pending ? (
        <ConfirmDialog
          title="Remove from recent activity?"
          message={`This removes ${pending.label} from this list. The students, listings and updates themselves are not changed.`}
          confirmLabel="Remove"
          danger
          busy={busy}
          error={actionError}
          onConfirm={() => void confirmDelete()}
          onCancel={() => { setPending(null); setActionError(null); }}
        />
      ) : null}
    </section>
  );
}

export default function AdminOverviewPage() {
  const { data, error, isLoading, reload } = useAsyncData(fetchOverview);

  if (isLoading) return <p className="text-sm text-light-on-surface-variant">Loading…</p>;
  if (error || !data) {
    return <StateMessage icon="error" title="Could not load the overview" description={error ?? undefined} actionLabel="Try again" onAction={reload} />;
  }

  const stats = [
    { label: 'Total Students', value: data.students, href: '/admin/students', icon: 'groups' },
    { label: 'Accommodation Listings', value: data.listings, href: '/admin/accommodation', icon: 'apartment' },
    { label: 'Published Updates', value: data.updates, href: '/admin/updates', icon: 'campaign' },
    { label: 'Total HODs', value: data.hods, href: '/admin/hod', icon: 'school' },
  ];

  return (
    <div className="flex flex-col gap-5">
      <div className="grid grid-cols-2 gap-3">
        {stats.map((stat) => (
          <Link key={stat.label} to={stat.href} className={`${cardClass} flex flex-col gap-2 hover:bg-light-surface-container-low`}>
            <span className="material-symbols-outlined text-electric-blue" aria-hidden="true">{stat.icon}</span>
            <span className="font-headline text-headline-md text-light-primary">{stat.value}</span>
            <span className="font-body text-body-sm text-light-on-surface-variant">{stat.label}</span>
          </Link>
        ))}
      </div>

      {data.pending_listings > 0 ? (
        <Link to="/admin/accommodation" className={`${cardClass} flex items-center gap-3 hover:bg-light-surface-container-low`}>
          <span className="material-symbols-outlined text-warning" aria-hidden="true">pending_actions</span>
          <span className="font-label text-label-lg text-light-primary">
            {data.pending_listings} accommodation {data.pending_listings === 1 ? 'item needs' : 'items need'} your review
          </span>
          <span className="material-symbols-outlined ml-auto text-light-on-surface-variant" aria-hidden="true">chevron_right</span>
        </Link>
      ) : null}

      <RecentActivity />
    </div>
  );
}
