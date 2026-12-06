import clsx from 'clsx';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router';
import { ChevronLeftIcon, ChevronRightIcon } from '@/components/ui/icons';
import { Skeleton } from '@/components/ui/misc';
import type { Banner } from '@/types';

const INTERVAL = 6000;

/**
 * Banner carousel. Banner artwork already contains its title and button, so each slide is a
 * single link whose accessible name is the banner title + subtitle (no duplicated text on top).
 * Autoplay pauses on hover/focus and is disabled for prefers-reduced-motion.
 */
export function HeroCarousel({ banners, loading }: { banners?: Banner[]; loading?: boolean }) {
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const touchX = useRef<number | null>(null);
  const count = banners?.length ?? 0;

  const go = useCallback((i: number) => setIndex(((i % count) + count) % count), [count]);

  useEffect(() => {
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (paused || count < 2 || reduce) return;
    const t = window.setInterval(() => setIndex((i) => (i + 1) % count), INTERVAL);
    return () => window.clearInterval(t);
  }, [paused, count]);

  if (loading || !banners) {
    return <Skeleton className="aspect-[4/3] w-full rounded-none sm:aspect-[8/3]" />;
  }
  if (!count) return null;

  return (
    <section
      aria-roledescription="carrousel"
      aria-label="À la une"
      className="relative overflow-hidden bg-brand"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
      onTouchStart={(e) => (touchX.current = e.touches[0].clientX)}
      onTouchEnd={(e) => {
        if (touchX.current == null) return;
        const dx = e.changedTouches[0].clientX - touchX.current;
        if (Math.abs(dx) > 40) go(index + (dx < 0 ? 1 : -1));
        touchX.current = null;
      }}
    >
      <div className="mx-auto max-w-[1920px]">
        <div className="relative aspect-[4/3] overflow-hidden sm:aspect-[8/3]">
          <div
            className="flex h-full transition-transform duration-700 ease-[cubic-bezier(0.2,0.8,0.2,1)]"
            style={{ transform: `translateX(-${index * 100}%)` }}
          >
            {banners.map((b, i) => (
              <Link
                key={b.slug}
                to={b.ctaHref}
                aria-roledescription="diapositive"
                aria-label={`${b.title} — ${b.subtitle} ${b.ctaLabel}`}
                aria-hidden={i !== index}
                tabIndex={i === index ? 0 : -1}
                className="block h-full w-full shrink-0"
              >
                <img
                  src={b.image}
                  alt=""
                  loading={i === 0 ? 'eager' : 'lazy'}
                  fetchPriority={i === 0 ? 'high' : 'auto'}
                  className="size-full object-cover object-[8%_50%] sm:object-center"
                />
              </Link>
            ))}
          </div>

          {count > 1 && (
            <>
              <button
                type="button"
                onClick={() => go(index - 1)}
                aria-label="Bannière précédente"
                className="absolute top-1/2 left-3 z-20 hidden size-12 -translate-y-1/2 items-center justify-center rounded-full bg-surface/15 text-surface backdrop-blur transition-colors hover:bg-surface/30 md:flex"
              >
                <ChevronLeftIcon className="size-6" />
              </button>
              <button
                type="button"
                onClick={() => go(index + 1)}
                aria-label="Bannière suivante"
                className="absolute top-1/2 right-3 z-20 hidden size-12 -translate-y-1/2 items-center justify-center rounded-full bg-surface/15 text-surface backdrop-blur transition-colors hover:bg-surface/30 md:flex"
              >
                <ChevronRightIcon className="size-6" />
              </button>
              <div className="absolute inset-x-0 bottom-3 z-20 flex justify-center gap-1 sm:bottom-5">
                {banners.map((b, i) => (
                  <button
                    key={b.slug}
                    type="button"
                    onClick={() => go(i)}
                    aria-label={`Afficher : ${b.title}`}
                    aria-current={i === index}
                    className="flex h-8 items-center px-1"
                  >
                    <span className={clsx('block h-1.5 rounded-full transition-all duration-300', i === index ? 'w-8 bg-gold' : 'w-3 bg-surface/50 hover:bg-surface/80')} />
                  </button>
                ))}
              </div>
            </>
          )}
        </div>
      </div>
    </section>
  );
}
