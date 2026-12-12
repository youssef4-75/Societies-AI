import { useEffect, useRef } from 'react';
import { STRINGS } from '../content/strings';
import type { LogEntry } from '../types';

export function EventLog({ log }: { log: LogEntry[] }) {
  const ref = useRef<HTMLOListElement>(null);
  useEffect(() => {
    ref.current?.scrollTo({ top: ref.current.scrollHeight, behavior: 'smooth' });
  }, [log.length]);
  return (
    <section className="log">
      <h3 className="panel-title">{STRINGS.log}</h3>
      <ol ref={ref} className="log__list">
        {log.map((e) => (
          <li key={e.id} style={e.color ? { borderLeftColor: e.color } : undefined}>
            {e.text}
          </li>
        ))}
      </ol>
    </section>
  );
}
