// Shared by the public Accommodation pages, the Agent Portal and the admin review screen.
export const AREAS = ['Epe Phase 2', 'Mojoda', 'Ita-Opo', 'Itamarun', 'LASU Epe Road'];

export const FACILITIES = ['Water', 'Electricity', 'Kitchen', 'Bathroom', 'Security', 'Solar Panel', 'Others'] as const;

export const FACILITY_ICONS: Record<string, string> = {
  Water: 'water_drop',
  Electricity: 'bolt',
  Kitchen: 'kitchen',
  Bathroom: 'bathtub',
  Security: 'security',
  'Solar Panel': 'solar_power',
  Others: 'add_circle',
};

export const MIN_PHOTOS = 3;
export const MAX_PHOTOS = 4;
// A whole-house walkthrough fits in 60-90 seconds at 720p. Keeping it small saves storage and loads fast.
export const MAX_VIDEO_MB = 25;
export const MAX_VIDEO_SECONDS = 90;

export const BUDGETS = [
  { value: 'u100', label: 'Up to ₦100,000' },
  { value: '100-200', label: '₦100,000 – ₦200,000' },
  { value: '200+', label: '₦200,000+' },
  { value: '300+', label: '₦300,000+' },
];

export function matchesBudget(rent: number, key: string): boolean {
  if (!key) return true;
  if (key === 'u100') return rent <= 100000;
  if (key === '100-200') return rent >= 100000 && rent <= 200000;
  if (key === '200+') return rent >= 200000;
  if (key === '300+') return rent >= 300000;
  return true;
}

export function capacityLabel(n: number | null | undefined): string {
  if (!n) return '';
  return n === 1 ? 'Max 1 student' : `Max ${n} students`;
}