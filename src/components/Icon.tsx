import type { MetricKey } from '../types';

/** Hand-drawn style line icons (stroke = currentColor). */
const PATHS = {
  // metrics
  chip: 'M7 7h10v10H7z M10 3v4 M14 3v4 M10 17v4 M14 17v4 M3 10h4 M3 14h4 M17 10h4 M17 14h4 M10 10h4v4h-4z',
  bolt: 'M13 2 5 13.5h6L10 22l8-11.5h-6z',
  cap: 'M2 9.5 12 5l10 4.5-10 4.5z M6 11.5V16c2 2 10 2 12 0v-4.5 M21 10v5',
  trust: 'M8.5 15.5a4.5 4.5 0 1 1 0-9 M15.5 6.5a4.5 4.5 0 1 1 0 9 M8.5 6.5c3 0 4 2 4 4.5 M15.5 15.5c-3 0-4-2-4-4.5',
  scales: 'M12 3v17 M7 20h10 M4 7h16 M4 7l-2.5 6a3 3 0 0 0 5 0z M20 7l-2.5 6a3 3 0 0 0 5 0z',
  bulb: 'M9 18h6 M10 21h4 M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.3 1 2.1h5c0-.8.4-1.6 1-2.1A6 6 0 0 0 12 3z',
  people: 'M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7z M2.5 20c.5-4 3-6 6.5-6s6 2 6.5 6 M16 4.3a3.5 3.5 0 0 1 0 6.4 M18 14.3c2 .8 3.2 2.7 3.5 5.7',
  // cells
  flag: 'M5 21V3 M5 4h11l-2 4 2 4H5',
  dot: 'M12 9.5a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5z',
  rise: 'M3 17l6-6 4 4 8-8 M15 7h6v6',
  warning: 'M12 3 2 20h20z M12 10v4.5 M12 17.3v.2',
  pillar: 'M3 9 12 4l9 5z M5 9v9 M9.7 9v9 M14.3 9v9 M19 9v9 M3 20h18',
  star: 'M12 3l2.7 5.6 6.1.8-4.5 4.2 1.1 6.1L12 16.8l-5.4 2.9 1.1-6.1-4.5-4.2 6.1-.8z',
  sun: 'M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8z M12 2v2.5 M12 19.5V22 M2 12h2.5 M19.5 12H22 M4.9 4.9l1.8 1.8 M17.3 17.3l1.8 1.8 M4.9 19.1l1.8-1.8 M17.3 6.7l1.8-1.8',
  // ui
  plus: 'M12 5v14 M5 12h14',
  minus: 'M5 12h14',
  target: 'M12 4a8 8 0 1 0 0 16 8 8 0 0 0 0-16z M12 1v5 M12 18v5 M1 12h5 M18 12h5',
  fit: 'M4 9V4h5 M15 4h5v5 M20 15v5h-5 M9 20H4v-5',
  scroll: 'M7 3h11a2 2 0 0 1 2 2v1h-4 M7 3a2 2 0 0 0-2 2v13a3 3 0 0 0 3 3h9a3 3 0 0 0 3-3V8 M9 9h6 M9 13h6 M9 17h4',
  close: 'M6 6l12 12 M18 6 6 18',
  upload: 'M12 16V4 M7 9l5-5 5 5 M4 16v3a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-3',
  shuffle: 'M3 7h4c4 0 6 10 10 10h4 M3 17h4c1.5 0 2.7-1.4 3.7-3 M14 7.5c.9-.4 1.9-.5 3-.5h4 M18 4l3 3-3 3 M18 14l3 3-3 3',
  // items & status
  key: 'M14.5 3.5a6.5 6.5 0 1 0 6.4 8.4L15 6.9 M14.5 3.5L21 10 M17.5 13.5l3 3 M14.5 16.5l2 2',
  shield: 'M12 3l7 3v5c0 5-3 8.2-7 10-4-1.8-7-5-7-10V6z M9 11.5l2 2 4-4',
  ticket: 'M4 8.5h16v2.6a2.4 2.4 0 0 0 0 4.8V18.5H4v-2.6a2.4 2.4 0 0 0 0-4.8z M14 10v2 M14 14v2.5',
  battery: 'M3 8h14v8H3z M20.5 10.8v2.4 M6.5 10.8v2.4 M10 10.8v2.4 M13.5 10.8v2.4',
  letter: 'M3 6.5h18v11H3z M3.5 7.5L12 13l8.5-5.5',
  lock: 'M6 11h12v9H6z M9 11V8a3 3 0 0 1 6 0v3 M12 14.5v2',
  repeat: 'M20 8h-12l3-3 M4 16h12l-3 3',
  eye: 'M2.5 12S6 5.8 12 5.8 21.5 12 21.5 12 18 18.2 12 18.2 2.5 12 2.5 12z M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z',
  alert: 'M12 4L2.8 20h18.4z M12 10v4.5 M12 17.2v.3',
} as const;

export type IconName = keyof typeof PATHS;

export const METRIC_ICON: Record<MetricKey, IconName> = {
  compute: 'chip',
  engineers: 'cap',
  governance: 'scales',
  innovation: 'bulb',
  population: 'people',
};

interface Props {
  name: IconName;
  size?: number | string;
  strokeWidth?: number;
  className?: string;
  title?: string;
}

export function Icon({ name, size = '1em', strokeWidth = 1.7, className, title }: Props) {
  return (
    <svg
      className={`icon${className ? ` ${className}` : ''}`}
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden={title ? undefined : true}
      role={title ? 'img' : undefined}
    >
      {title && <title>{title}</title>}
      <path d={PATHS[name]} />
    </svg>
  );
}
