import { useEffect, useState } from 'react';

interface Props {
  value: number;
  highlighted?: boolean;
  magic?: boolean;
  onClick?: () => void;
  selected?: boolean;
  disabled?: boolean;
  title?: string;
  /** Changing this key replays the tumble animation. */
  rollKey?: string | number;
  delay?: number;
  size?: number;
}

/** A fate stone: an ivory pebble showing a number 1–6 that tumbles when rollKey changes. */
export function FateStone({ value, highlighted, magic, onClick, selected, disabled, title, rollKey, delay = 0, size = 64 }: Props) {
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

  // Glow only once the stone has settled — never while it is still tumbling.
  const cls = ['stone', onClick && !disabled ? 'stone--clickable' : '', selected ? 'stone--selected' : '', highlighted && !tumbling ? 'stone--combo' : '', magic && !tumbling ? 'stone--magic' : '', tumbling ? 'stone--tumbling' : '']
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
      aria-label={`Stone showing ${value}`}
    >
      <svg viewBox="0 0 100 100" width="100%" height="100%">
        <rect x="5" y="7" width="90" height="90" rx="22" fill="#B9AE95" />
        <rect x="5" y="3" width="90" height="90" rx="22" fill="#FBF6EA" stroke="#2A261F" strokeWidth="3.5" />
        <text
          x="50"
          y="50"
          textAnchor="middle"
          dominantBaseline="central"
          fontSize="52"
          fontWeight="700"
          fontFamily="Georgia, serif"
          fill={face === 1 ? '#A33522' : '#2A261F'}
        >
          {face}
        </text>
      </svg>
    </button>
  );
}
