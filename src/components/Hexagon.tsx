import { contrastText } from './common';

interface Props {
  color: string;
  size?: number;
  label?: string;
  active?: boolean;
  title?: string;
}

/** Team pawn: a hexagon in the team color. */
export function Hexagon({ color, size = 28, label, active, title }: Props) {
  return (
    <svg
      className={`hex${active ? ' hex--active' : ''}`}
      width={size}
      height={size}
      viewBox="0 0 100 100"
      role="img"
      aria-label={title}
    >
      {title && <title>{title}</title>}
      <polygon
        points="50,4 92,27 92,73 50,96 8,73 8,27"
        fill={color}
        stroke="#1b1a17"
        strokeWidth="6"
        strokeLinejoin="round"
      />
      {label && (
        <text x="50" y="62" textAnchor="middle" fontSize="40" fontWeight="800" fill={contrastText(color)}>
          {label}
        </text>
      )}
    </svg>
  );
}
