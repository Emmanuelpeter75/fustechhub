import type { UpdateItem } from '../services/updates';

export type UpdateCategory = 'announcements' | 'events' | 'guides';

export const CATEGORY_LABEL: Record<UpdateCategory, string> = {
  announcements: 'Announcement',
  events: 'Event',
  guides: 'Guide',
};

// Updates have no separate category field. An update with an event date is an Event,
// one with "guide" in its title is a Guide, and everything else is an Announcement.
export function categoryOf(update: UpdateItem): UpdateCategory {
  if (update.event_at) return 'events';
  if (/\bguide\b/i.test(update.title)) return 'guides';
  return 'announcements';
}
