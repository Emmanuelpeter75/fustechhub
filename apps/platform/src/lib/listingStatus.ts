import type { DisplayStatus } from '../services/agent';

export const STATUS_META: Record<DisplayStatus, { label: string; badge: string; note?: string }> = {
  published: { label: 'Published', badge: 'bg-light-secondary-container text-light-on-secondary-container' },
  pending: {
    label: 'Pending Approval', badge: 'bg-sky-tint text-electric-blue',
    note: 'Awaiting initial Admin review before appearing publicly.',
  },
  edit_pending: {
    label: 'Edit Pending Approval', badge: 'bg-sky-tint text-light-secondary',
    note: 'Edited version awaiting Admin approval. Previously approved listing remains live.',
  },
  deletion_pending: {
    label: 'Deletion Pending Approval', badge: 'bg-light-surface-container-high text-light-on-surface',
    note: 'Deletion request submitted. Listing remains visible until Admin approves removal.',
  },
  changes_not_approved: { label: 'Changes Not Approved', badge: 'bg-light-error-container text-light-on-error-container' },
  rejected: { label: 'Changes Not Approved', badge: 'bg-light-error-container text-light-on-error-container' },
  removed: {
    label: 'Removed', badge: 'bg-light-surface-container-high text-light-on-surface-variant',
    note: 'Deletion approved. This listing is no longer public.',
  },
};
