// apps/platform/src/components/CampusBadge.tsx (NEW)
// Shows which campus a student is hosted at: a location icon, a small glowing green dot and the campus name.
// Used on student cards, the home page, public profiles and My Profile, so it looks the same everywhere.

interface CampusBadgeProps {
  campus: string | null | undefined;
  className?: string;
}

export function CampusBadge({ campus, className = '' }: CampusBadgeProps) {
  if (!campus) return null;

  return (
    <span
      className={`inline-flex items-center gap-1 font-label text-label-md text-light-on-surface-variant ${className}`}
      title={`Campus: ${campus}`}
    >
      <span className="material-symbols-outlined text-[15px] text-light-secondary" aria-hidden="true">location_on</span>
      {/* Small green dot with a soft glow. The pulse is switched off for people who prefer reduced motion. */}
      <span
        aria-hidden="true"
        className="h-1.5 w-1.5 shrink-0 rounded-full bg-[#22C55E] shadow-[0_0_6px_2px_rgba(34,197,94,0.55)] motion-safe:animate-pulse"
      />
      <span className="truncate">{campus}</span>
    </span>
  );
}
