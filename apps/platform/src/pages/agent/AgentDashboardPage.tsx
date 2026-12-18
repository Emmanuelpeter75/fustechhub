import { Link } from 'react-router-dom';
import { StateMessage } from '@fustechhub/ui';
import { formatNaira } from '@fustechhub/shared';
import { useAsyncData } from '../../hooks/useAsyncData';
import { useSignedUrls } from '../../hooks/useSignedUrls';
import { STATUS_META } from '../../lib/listingStatus';
import { fetchAgentListings, fetchAgentOverview } from '../../services/agent';
import { AgentPageHeader } from './AgentLayout';
import { useAgent } from './RequireAgent';

async function loadDashboard() {
  const [overview, listings] = await Promise.all([fetchAgentOverview(), fetchAgentListings()]);
  return { overview, listings };
}

export default function AgentDashboardPage() {
  const { account } = useAgent();
  const { data, error, isLoading, reload } = useAsyncData(loadDashboard);
  const recent = (data?.listings ?? []).filter((l) => l.status !== 'removed').slice(0, 3);
  const urls = useSignedUrls(recent.map((l) => l.image_keys[0]));

  const stats = data
    ? [
        { label: 'Total Listings', value: data.overview.total, icon: 'apartment', href: '/agent/listings' },
        { label: 'Published', value: data.overview.published, icon: 'check_circle', href: '/agent/listings' },
        { label: 'Awaiting Approval', value: data.overview.awaiting, icon: 'hourglass_top', href: '/agent/listings' },
      ]
    : [];

  return (
    <>
      <AgentPageHeader
        title="Overview"
        subtitle={`Welcome, ${account.name.split(' ')[0]}`}
        action={
          <Link to="/agent/listings/new" className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-electric-blue px-4 py-2.5 font-label text-label-md text-light-on-primary hover:bg-electric-blue-hover">
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">add</span>
            <span className="hidden sm:inline">Add New Listing</span>
            <span className="sm:hidden">Add</span>
          </Link>
        }
      />
      <main className="flex w-full max-w-5xl flex-1 flex-col gap-6 p-4 sm:p-6 lg:p-8">
        {isLoading ? <p className="text-sm text-light-on-surface-variant">Loading…</p> : null}
        {error ? <StateMessage icon="error" title="Could not load your dashboard" description={error} actionLabel="Try again" onAction={reload} /> : null}

        {data ? (
          <>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              {stats.map((s) => (
                <Link key={s.label} to={s.href} className="flex flex-col gap-2 rounded-2xl border border-light-outline-variant bg-light-surface-container-lowest p-5 hover:bg-light-surface-container-low">
                  <span className="material-symbols-outlined text-electric-blue" aria-hidden="true">{s.icon}</span>
                  <span className="font-headline text-headline-md tabular-nums text-light-primary">{s.value}</span>
                  <span className="font-body text-body-sm text-light-on-surface-variant">{s.label}</span>
                </Link>
              ))}
            </div>

            <section className="flex flex-col gap-3" aria-labelledby="recent-listings">
              <div className="flex items-center justify-between">
                <h2 id="recent-listings" className="font-headline text-title-lg text-light-primary">Recent Listings</h2>
                {data.listings.length > 0 ? <Link to="/agent/listings" className="font-label text-label-md text-electric-blue hover:underline">View all</Link> : null}
              </div>
              {recent.length === 0 ? (
                <StateMessage icon="add_home" title="You have no listings yet" description="Add your first property. It will appear publicly after an Admin approves it." />
              ) : (
                <ul className="flex flex-col gap-3">
                  {recent.map((l) => {
                    const cover = l.image_keys[0] ? urls[l.image_keys[0]] : undefined;
                    const meta = STATUS_META[l.display_status];
                    return (
                      <li key={l.id} className="flex items-center gap-4 rounded-2xl border border-light-outline-variant bg-light-surface-container-lowest p-3">
                        {cover ? <img loading="lazy" decoding="async" src={cover} alt="" className="h-16 w-20 shrink-0 rounded-xl object-cover" /> : <div className="h-16 w-20 shrink-0 rounded-xl bg-light-surface-container" />}
                        <div className="min-w-0 flex-1">
                          <p className="truncate font-label text-label-lg text-light-primary">{l.title}</p>
                          <p className="truncate font-body text-body-sm text-light-on-surface-variant">{l.area} · {formatNaira(l.annual_price_naira)} / year</p>
                        </div>
                        <span className={`hidden shrink-0 rounded-full px-3 py-1 font-label text-label-sm sm:inline ${meta.badge}`}>{meta.label}</span>
                      </li>
                    );
                  })}
                </ul>
              )}
            </section>
          </>
        ) : null}
      </main>
    </>
  );
}
