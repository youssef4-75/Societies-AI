import { useEffect, useState } from 'react';

const PIPS: Record<number, [number, number][]> = {
  1: [[50, 50]],
  2: [[30, 30], [70, 70]],
  3: [[28, 28], [50, 50], [72, 72]],
  4: [[30, 30], [70, 30], [30, 70], [70, 70]],
  5: [[28, 28], [72, 28], [50, 50], [28, 72], [72, 72]],
  6: [[30, 26], [70, 26], [30, 50], [70, 50], [30, 74], [70, 74]],
};

interface Props {
  value: number;
  onClick?: () => void;
  selected?: boolean;
  disabled?: boolean;
  title?: string;
  /** Changing this key replays the tumble animation. */
  rollKey?: string | number;
  delay?: number;
  size?: number;
}

/** Ivory die that tumbles (with random faces flickering) whenever rollKey changes. */
export function Die({ value, onClick, selected, disabled, title, rollKey, delay = 0, size = 64 }: Props) {
  const [face, setFace] = useState(value);
  const [tumbling, setTumbling] = useState(rollKey !== undefined);

  useEffect(() => {
    if (rollKey === undefined) {
      setFace(value);
      return;
    }
    setTumbling(true);
    let ticks = 0;
    let id: number | undefined;
    const start = window.setTimeout(() => {
      id = window.setInterval(() => {
        ticks++;
        setFace(1 + Math.floor(Math.random() * 6));
        if (ticks > 7) {
          window.clearInterval(id);
          setFace(value);
          setTumbling(false);
        }
      }, 70);
    }, delay);
    return () => {
      window.clearTimeout(start);
      window.clearInterval(id);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rollKey]);

  useEffect(() => {
    if (!tumbling) setFace(value);
  }, [value, tumbling]);

  const cls = ['die', onClick && !disabled ? 'die--clickable' : '', selected ? 'die--selected' : '', tumbling ? 'die--tumbling' : '']
    .filter(Boolean)
    .join(' ');
  return (
    <button
      type="button"
      className={cls}
      style={{ width: size, height: size, animationDelay: `${delay}ms` }}
      onClick={(e) => {
        e.stopPropagation();
        onClick?.();
      }}
      disabled={disabled || !onClick}
      title={title}
      aria-label={`Card showing ${value}`}
    >
      <svg viewBox="0 0 100 100" width="100%" height="100%">
        <rect x="5" y="7" width="90" height="90" rx="14" fill="#B9AE95" />
        <rect x="5" y="3" width="90" height="90" rx="14" fill="#FBF6EA" stroke="#2A261F" strokeWidth="3.5" />
        <text
          x="50"
          y="50"
          textAnchor="middle"
          dominantBaseline="central"
          fontSize="58"
          fontWeight="700"
          fontFamily="inherit"
          fill={face === 1 ? '#A33522' : '#2A261F'}
        >
          {face}
        </text>
      </svg>
    </button>
  );
}
