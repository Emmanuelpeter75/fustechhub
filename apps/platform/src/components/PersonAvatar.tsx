interface PersonAvatarProps {
  name: string;
  url?: string | null;
  size?: number;
}

export function PersonAvatar({ name, url, size = 44 }: PersonAvatarProps) {
  const initials = name.split(/\s+/).filter(Boolean).slice(0, 2).map((part) => part[0]!.toUpperCase()).join('');
  return url ? (
    <img loading="lazy" decoding="async" src={url} alt="" style={{ width: size, height: size }} className="shrink-0 rounded-full object-cover" />
  ) : (
    <span
      aria-hidden="true"
      style={{ width: size, height: size }}
      className="flex shrink-0 items-center justify-center rounded-full bg-sky-tint font-label text-label-md text-electric-blue"
    >
      {initials || '?'}
    </span>
  );
}
