import type { Config } from 'tailwindcss';
import plugin from 'tailwindcss/plugin';

// Light and dark values for theme-aware colours. Names match the classes used in the app.
const lightTheme: Record<string, string> = {
  'light-primary': '#0B2545',
  'light-on-primary': '#FFFFFF',
  'light-primary-container': '#193151',
  'light-on-primary-container': '#EBF1FF',
  'light-secondary': '#006398',
  'light-on-secondary': '#FFFFFF',
  'light-secondary-container': '#CCE5FF',
  'light-on-secondary-container': '#003351',
  'light-tertiary': '#004B73',
  'light-on-tertiary': '#FFFFFF',
  'light-tertiary-container': '#E7F2FF',
  'light-on-tertiary-container': '#001D31',
  'light-error': '#BA1A1A',
  'light-on-error': '#FFFFFF',
  'light-error-container': '#FFDAD6',
  'light-on-error-container': '#93000A',
  'light-background': '#FAF9FC',
  'light-on-background': '#1B1B1E',
  'light-surface': '#FAF9FC',
  'light-surface-dim': '#DBD9DD',
  'light-surface-bright': '#FFFFFF',
  'light-surface-container-lowest': '#FFFFFF',
  'light-surface-container-low': '#F5F3F6',
  'light-surface-container': '#EFEDF0',
  'light-surface-container-high': '#E9E7EB',
  'light-surface-container-highest': '#E3E2E5',
  'light-on-surface': '#1B1B1E',
  'light-surface-variant': '#E0E2EB',
  'light-on-surface-variant': '#44474E',
  'light-outline': '#74777F',
  'light-outline-variant': '#C4C6CF',
  'light-inverse-surface': '#0B2545',
  'light-inverse-on-surface': '#F2F0F3',
  'light-inverse-primary': '#93CCFF',
  'sky-tint': '#E7F2FF',
};

const darkTheme: Record<string, string> = {
  'light-primary': '#93CCFF',
  'light-on-primary': '#FFFFFF',
  'light-primary-container': '#0B2545',
  'light-on-primary-container': '#EBF1FF',
  'light-secondary': '#54B3F8',
  'light-on-secondary': '#FFFFFF',
  'light-secondary-container': '#004B73',
  'light-on-secondary-container': '#CCE5FF',
  'light-tertiary': '#B1C7F0',
  'light-on-tertiary': '#FFFFFF',
  'light-tertiary-container': '#314769',
  'light-on-tertiary-container': '#EBF1FF',
  'light-error': '#FFB4AB',
  'light-on-error': '#FFFFFF',
  'light-error-container': '#93000A',
  'light-on-error-container': '#FFDAD6',
  'light-background': '#0D131F',
  'light-on-background': '#E3E2E5',
  'light-surface': '#121824',
  'light-surface-dim': '#0D131F',
  'light-surface-bright': '#293244',
  'light-surface-container-lowest': '#0A0F1A',
  'light-surface-container-low': '#161E2E',
  'light-surface-container': '#1C2538',
  'light-surface-container-high': '#242F45',
  'light-surface-container-highest': '#2E3A54',
  'light-on-surface': '#E3E2E5',
  'light-surface-variant': '#314769',
  'light-on-surface-variant': '#C4C6CF',
  'light-outline': '#8E9098',
  'light-outline-variant': '#314769',
  'light-inverse-surface': '#E3E2E5',
  'light-inverse-on-surface': '#1B1B1E',
  'light-inverse-primary': '#0B2545',
  'sky-tint': '#193151',
};

// "#RRGGBB" -> "R G B" so Tailwind can add opacity (e.g. bg-light-surface/80)
const toChannels = (hex: string): string => {
  const value = parseInt(hex.slice(1), 16);
  return `${(value >> 16) & 255} ${(value >> 8) & 255} ${value & 255}`;
};

const themeVariables = (theme: Record<string, string>) =>
  Object.fromEntries(Object.entries(theme).map(([name, hex]) => [`--c-${name}`, toChannels(hex)]));

const themePlugin = plugin(({ addBase }) => {
  addBase({
    ':root': { ...themeVariables(lightTheme), colorScheme: 'light' },
    '.dark': { ...themeVariables(darkTheme), colorScheme: 'dark' },
  });
});

const themedColors = Object.fromEntries(
  Object.keys(lightTheme).map((name) => [name, `rgb(var(--c-${name}) / <alpha-value>)`]),
);

const uiPreset = {
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        ...themedColors,
        'hero-top': '#0E1726',
        'hero-bottom': '#1E46D2',
        'navy-deep': '#0B2545',
        'electric-blue': '#295BFF',
        'electric-blue-hover': '#1E4AE6',
        'glass-surface': '#263B6B',
        'glass-border': '#4B679E',
        'sky-bright': '#38BDF8',
        success: '#15803D',
        warning: '#B45309',
      },
      borderRadius: {
        sm: '6px',
        DEFAULT: '10px',
        md: '12px',
        lg: '16px',
        xl: '20px',
        '2xl': '24px',
        full: '9999px',
      },
      spacing: {
        'gutter-xs': '4px',
        'gutter-sm': '8px',
        'gutter-md': '16px',
        'gutter-lg': '24px',
        'gutter-xl': '32px',
        'section-sm': '40px',
        'section-lg': '64px',
        'page-margin-mobile': '20px',
        'page-margin-desktop': '32px',
      },
      fontFamily: {
        display: ['"Red Hat Text"', 'sans-serif'],
        headline: ['"Red Hat Text"', 'sans-serif'],
        title: ['"Instrument Sans"', 'sans-serif'],
        body: ['"Instrument Sans"', 'sans-serif'],
        label: ['"Instrument Sans"', 'sans-serif'],
      },
      fontSize: {
        'display-lg': ['48px', { lineHeight: '56px', letterSpacing: '-0.75px', fontWeight: '700' }],
        'display-lg-mobile': ['32px', { lineHeight: '38px', letterSpacing: '-0.5px', fontWeight: '700' }],
        'headline-lg': ['36px', { lineHeight: '44px', letterSpacing: '-0.5px', fontWeight: '700' }],
        'headline-lg-mobile': ['26px', { lineHeight: '32px', letterSpacing: '-0.25px', fontWeight: '700' }],
        'headline-md': ['24px', { lineHeight: '30px', letterSpacing: '-0.25px', fontWeight: '600' }],
        'headline-sm': ['20px', { lineHeight: '26px', letterSpacing: '0px', fontWeight: '600' }],
        'title-lg': ['18px', { lineHeight: '24px', letterSpacing: '0px', fontWeight: '600' }],
        'title-md': ['16px', { lineHeight: '22px', letterSpacing: '0px', fontWeight: '600' }],
        'body-lg': ['16px', { lineHeight: '24px', letterSpacing: '0px', fontWeight: '400' }],
        'body-md': ['14px', { lineHeight: '21px', letterSpacing: '0px', fontWeight: '400' }],
        'body-sm': ['13px', { lineHeight: '18px', letterSpacing: '0.1px', fontWeight: '400' }],
        'label-lg': ['14px', { lineHeight: '20px', letterSpacing: '0.1px', fontWeight: '600' }],
        'label-md': ['12px', { lineHeight: '16px', letterSpacing: '0.2px', fontWeight: '600' }],
        'label-sm': ['11px', { lineHeight: '14px', letterSpacing: '0.4px', fontWeight: '500' }],
      },
      transitionDuration: {
        'state-change': '120ms',
        'surface-enter': '220ms',
        'surface-exit': '150ms',
      },
      transitionDelay: {
        'state-change': '0ms',
        'surface-enter': '0ms',
        'surface-exit': '0ms',
      },
      transitionTimingFunction: {
        'state-change': 'ease-out',
        'surface-enter': 'cubic-bezier(0.2, 0, 0, 1)',
        'surface-exit': 'cubic-bezier(0.3, 0, 1, 1)',
      },
    },
  },
  plugins: [themePlugin],
} satisfies Config;

export default uiPreset;