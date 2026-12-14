import { useCallback, useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight, Pause, Play } from 'lucide-react';

/** Photos live in /public/hero as hero-N.webp (wide) and hero-N-m.webp (portrait, used on phones). */
export const HERO_COUNT = 7;

export function useHeroCarousel(intervalMs = 6500) {
  const [index, setIndex] = useState(0);
  const [playing, setPlaying] = useState(true);
  // Respect the "reduce motion" system setting: no zoom effect
  const [reduced] = useState(
    () => typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches,
  );

  // The timer restarts after every change, so clicking an arrow or dot never causes an instant jump
  useEffect(() => {
    if (!playing) return;
    const id = window.setTimeout(() => setIndex((i) => (i + 1) % HERO_COUNT), intervalMs);
    return () => window.clearTimeout(id);
  }, [index, playing, intervalMs]);

  const go = useCallback((i: number) => setIndex(((i % HERO_COUNT) + HERO_COUNT) % HERO_COUNT), []);

  return {
    index,
    go,
    next: () => go(index + 1),
    prev: () => go(index - 1),
    playing,
    toggle: () => setPlaying((p) => !p),
    reduced,
  };
}

/** Full-page background: cross-fading photos with a slow zoom and a dark overlay so text stays readable. */
export function HeroBackground({ index, reduced }: { index: number; reduced: boolean }) {
  // Only the current and next photo are downloaded; the rest load when they are about to be shown
  const [loaded, setLoaded] = useState<number[]>([0, 1]);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const t = window.setTimeout(() => setReady(true), 50);
    return () => window.clearTimeout(t);
  }, []);

  useEffect(() => {
    setLoaded((prev) => {
      const add = [index, (index + 1) % HERO_COUNT].filter((i) => !prev.includes(i));
      return add.length ? [...prev, ...add] : prev;
    });
  }, [index]);

  return (
    <div className="fixed inset-0 z-0 bg-gray-900" aria-hidden="true">
      {loaded.map((i) => {
        const active = i === index;
        const n = i + 1;
        return (
          <div
            key={i}
            className={`absolute inset-0 transition-opacity duration-[1400ms] ease-in-out ${active ? 'opacity-100' : 'opacity-0'}`}
          >
            <picture className="block h-full w-full">
              <source media="(max-width: 767px)" srcSet={`/hero/hero-${n}-m.webp`} />
              <img
                src={`/hero/hero-${n}.webp`}
                alt=""
                draggable={false}
                className="h-full w-full object-cover"
                style={
                  reduced
                    ? undefined
                    : {
                        transform: active && ready ? 'scale(1.08)' : 'scale(1)',
                        // slow zoom while visible; snap back only after the fade-out has finished
                        transition: active ? 'transform 9s linear' : 'transform 0s linear 1.4s',
                      }
                }
              />
            </picture>
          </div>
        );
      })}
      <div className="absolute inset-0 bg-gradient-to-br from-black/75 via-black/45 to-black/70" />
      <div className="absolute inset-x-0 bottom-0 h-40 bg-gradient-to-t from-black/60 to-transparent" />
    </div>
  );
}

/** Previous / next, dots and pause. */
export function HeroControls({ carousel }: { carousel: ReturnType<typeof useHeroCarousel> }) {
  const { index, go, next, prev, playing, toggle } = carousel;
  const btn = 'rounded-full p-1.5 text-white/80 transition-colors hover:bg-white/20 hover:text-white';
  return (
    <div className="flex items-center gap-1.5 rounded-full border border-white/15 bg-black/30 px-2.5 py-1.5 backdrop-blur-md">
      <button type="button" onClick={prev} className={btn} aria-label="Previous photo">
        <ChevronLeft className="h-4 w-4" />
      </button>
      <div className="flex items-center gap-1.5 px-1">
        {Array.from({ length: HERO_COUNT }, (_, i) => (
          <button
            key={i}
            type="button"
            onClick={() => go(i)}
            aria-label={`Show photo ${i + 1}`}
            aria-current={i === index}
            className={`h-2 rounded-full transition-all ${i === index ? 'w-6 bg-white' : 'w-2 bg-white/45 hover:bg-white/80'}`}
          />
        ))}
      </div>
      <button type="button" onClick={next} className={btn} aria-label="Next photo">
        <ChevronRight className="h-4 w-4" />
      </button>
      <span className="mx-0.5 h-4 w-px bg-white/20" />
      <button type="button" onClick={toggle} className={btn} aria-label={playing ? 'Pause slideshow' : 'Play slideshow'}>
        {playing ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
      </button>
    </div>
  );
}
