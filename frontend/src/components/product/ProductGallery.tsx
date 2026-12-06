import clsx from 'clsx';
import { useState } from 'react';
import { Img } from '@/components/ui/misc';
import { ChevronLeftIcon, ChevronRightIcon } from '@/components/ui/icons';

/** Gallery that resets to the first image whenever the selected variant (hence `images`) changes. */
export function ProductGallery({ images, alt, badges }: { images: string[]; alt: string; badges?: React.ReactNode }) {
  const key = images.join('|');
  // Index is tied to the image set: a new variant (new images) starts again at the first image.
  const [state, setState] = useState({ key, index: 0 });
  const index = state.key === key ? state.index : 0;
  const setIndex = (fn: number | ((i: number) => number)) =>
    setState({ key, index: typeof fn === 'function' ? fn(index) : fn });

  const count = images.length;
  const prev = () => setIndex((i) => (i - 1 + count) % count);
  const next = () => setIndex((i) => (i + 1) % count);

  return (
    <div className="flex flex-col gap-3 lg:sticky lg:top-[140px]">
      <div
        className="group relative aspect-square overflow-hidden rounded-[24px] border border-line bg-sand-200"
        onKeyDown={(e) => {
          if (e.key === 'ArrowLeft') prev();
          if (e.key === 'ArrowRight') next();
        }}
      >
        {images.map((src, i) => (
          <Img
            key={src + i}
            src={src}
            alt={`${alt} — vue ${i + 1} sur ${count}`}
            eager={i === 0}
            className={clsx('absolute inset-0 size-full object-cover transition-opacity duration-300', i === index ? 'opacity-100' : 'opacity-0')}
          />
        ))}
        {badges && <div className="absolute top-4 left-4 flex gap-2">{badges}</div>}
        {count > 1 && (
          <>
            <button
              type="button"
              onClick={prev}
              aria-label="Image précédente"
              className="absolute top-1/2 left-3 flex size-11 -translate-y-1/2 items-center justify-center rounded-full bg-surface/90 text-ink shadow-sm transition-opacity hover:bg-surface sm:opacity-0 sm:group-hover:opacity-100 sm:focus-visible:opacity-100"
            >
              <ChevronLeftIcon className="size-5" />
            </button>
            <button
              type="button"
              onClick={next}
              aria-label="Image suivante"
              className="absolute top-1/2 right-3 flex size-11 -translate-y-1/2 items-center justify-center rounded-full bg-surface/90 text-ink shadow-sm transition-opacity hover:bg-surface sm:opacity-0 sm:group-hover:opacity-100 sm:focus-visible:opacity-100"
            >
              <ChevronRightIcon className="size-5" />
            </button>
            <p className="absolute right-4 bottom-4 rounded-full bg-surface/90 px-2.5 py-1 font-mono text-[12px]" aria-hidden="true">
              {index + 1} / {count}
            </p>
          </>
        )}
      </div>

      {count > 1 && (
        <div className="grid grid-cols-5 gap-2 sm:gap-3" role="tablist" aria-label="Choisir une image">
          {images.map((src, i) => (
            <button
              key={src + i}
              type="button"
              role="tab"
              aria-selected={i === index}
              aria-label={`Afficher l'image ${i + 1}`}
              onClick={() => setIndex(i)}
              className={clsx(
                'aspect-square overflow-hidden rounded-xl border-2 bg-sand-200 transition-[border-color,opacity]',
                i === index ? 'border-brand' : 'border-transparent opacity-70 hover:opacity-100'
              )}
            >
              <Img src={src} alt="" className="size-full object-cover" />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
