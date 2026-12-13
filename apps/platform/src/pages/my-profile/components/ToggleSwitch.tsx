// apps/platform/src/pages/my-profile/components/ToggleSwitch.tsx (new)
interface ToggleSwitchProps {
  checked: boolean;
  label: string;
  disabled?: boolean;
  onChange: (next: boolean) => void;
}

export function ToggleSwitch({ checked, label, disabled = false, onChange }: ToggleSwitchProps) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={`relative mt-1 inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full transition-colors duration-state-change focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-electric-blue disabled:cursor-not-allowed disabled:opacity-60 ${
        checked ? 'bg-electric-blue' : 'bg-light-outline-variant'
      }`}
    >
      <span
        className={`pointer-events-none mt-0.5 ml-0.5 inline-block h-5 w-5 rounded-full bg-light-on-primary shadow transition-transform duration-state-change ${
          checked ? 'translate-x-5' : 'translate-x-0'
        }`}
      />
    </button>
  );
}