import { Icon } from '../navigation/shared';

type StateMessageProps = {
  icon: string;
  title: string;
  description?: string;
  actionLabel?: string;
  onAction?: () => void;
};

// Shared empty and error message, used by any section that loads data.
export function StateMessage({ icon, title, description, actionLabel, onAction }: StateMessageProps) {
  return (
    <div
      role="status"
      className="flex flex-col items-start gap-2 rounded-2xl border border-light-outline-variant bg-light-surface-container-low p-5"
    >
      <Icon name={icon} className="text-[24px] text-light-secondary" />
      <p className="font-headline text-title-md text-light-primary">{title}</p>
      {description ? (
        <p className="font-body text-body-sm text-light-on-surface-variant">{description}</p>
      ) : null}
      {actionLabel && onAction ? (
        <button
          type="button"
          onClick={onAction}
          className="font-label text-label-lg text-electric-blue hover:text-electric-blue-hover"
        >
          {actionLabel}
        </button>
      ) : null}
    </div>
  );
}