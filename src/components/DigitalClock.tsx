import { useState } from 'react';
import { useNow } from '@/utils/sla';

const pad = (n: number) => String(n).padStart(2, '0');

function greeting(hour: number): string {
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
}

/** "UTC+05:30" for the device's current offset. */
function utcOffset(d: Date): string {
  const total = -d.getTimezoneOffset();
  const sign = total >= 0 ? '+' : '-';
  const abs = Math.abs(total);
  return `UTC${sign}${pad(Math.floor(abs / 60))}:${pad(abs % 60)}`;
}

/** Live digital clock (device time zone). Starts in the device's usual 12h/24h format; switchable. */
export function DigitalClock() {
  const now = useNow(1000);
  const [h12, setH12] = useState(
    () => new Intl.DateTimeFormat(undefined, { hour: 'numeric' }).resolvedOptions().hour12 ?? false,
  );

  const d = new Date(now);
  const hours24 = d.getHours();
  const shown = h12 ? hours24 % 12 || 12 : hours24;
  const ampm = hours24 >= 12 ? 'PM' : 'AM';
  const zone = Intl.DateTimeFormat().resolvedOptions().timeZone?.replace(/_/g, ' ') ?? '';
  const dateText = d.toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
  const spoken = d.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit', hour12: h12 });

  const digits = 'font-extralight tabular-nums leading-none tracking-tight text-white';
  const size = 'text-6xl sm:text-7xl lg:text-8xl';

  return (
    <div
      className="inline-block rounded-3xl border border-white/20 bg-white/10 px-6 py-5 shadow-2xl backdrop-blur-md sm:px-8 sm:py-6"
      role="timer"
      aria-label={`Current time ${spoken}`}
    >
      <style>{`
        @keyframes gdBlink { 0%, 55% { opacity: 1 } 56%, 100% { opacity: .2 } }
        .gd-blink { animation: gdBlink 1s steps(1, end) infinite }
        @media (prefers-reduced-motion: reduce) { .gd-blink { animation: none } }
      `}</style>

      <p className="mb-3 text-xs font-medium uppercase tracking-[0.3em] text-white/60">{greeting(hours24)}</p>

      <div className="flex items-end">
        <span className={`${digits} ${size}`}>{pad(shown)}</span>
        <span className={`gd-blink ${digits} ${size} px-1 pb-[0.08em]`}>:</span>
        <span className={`${digits} ${size}`}>{pad(d.getMinutes())}</span>
        <div className="mb-1 ml-3 flex flex-col items-start gap-1.5 leading-none">
          <span className="text-2xl font-light tabular-nums text-white/80 sm:text-3xl">{pad(d.getSeconds())}</span>
          {h12 && <span className="text-sm font-semibold tracking-[0.2em] text-brand-200">{ampm}</span>}
        </div>
      </div>

      <p className="mt-4 text-sm text-white/85 sm:text-base">{dateText}</p>

      <div className="mt-2 flex items-center justify-between gap-4">
        <span className="text-xs uppercase tracking-widest text-white/50">
          {zone}{zone ? ' · ' : ''}{utcOffset(d)}
        </span>
        <span className="flex rounded-full border border-white/20 p-0.5 text-[11px] font-medium">
          {[true, false].map((is12) => (
            <button
              key={String(is12)}
              type="button"
              onClick={() => setH12(is12)}
              aria-pressed={h12 === is12}
              className={`rounded-full px-2.5 py-0.5 transition-colors ${
                h12 === is12 ? 'bg-white text-gray-900' : 'text-white/70 hover:text-white'
              }`}
            >
              {is12 ? '12h' : '24h'}
            </button>
          ))}
        </span>
      </div>
    </div>
  );
}
