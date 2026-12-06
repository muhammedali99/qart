import clsx from 'clsx';
import { useEffect, useId, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router';
import { useProducts } from '@/hooks/queries';
import { formatTND } from '@/lib/format';
import { useDebounced } from '@/hooks/useDebounced';
import { Img } from '@/components/ui/misc';
import { ArrowRightIcon, SearchIcon, CloseIcon } from '@/components/ui/icons';
import { Spinner } from '@/components/ui/Spinner';

/**
 * Search field with instant suggestions (ARIA combobox). Enter opens the full results page.
 */
export function SearchBox({ className, onNavigate }: { className?: string; onNavigate?: () => void }) {
  const [params] = useSearchParams();
  const [value, setValue] = useState(params.get('q') ?? '');
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const debounced = useDebounced(value.trim(), 220);
  const navigate = useNavigate();
  const listId = useId();
  const rootRef = useRef<HTMLFormElement>(null);

  const enabled = debounced.length >= 2;
  const { data, isFetching } = useProducts({ q: debounced, limit: 5 }, enabled);
  const suggestions = enabled ? (data?.items ?? []) : [];

  useEffect(() => {
    const onDoc = (e: MouseEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', onDoc);
    return () => document.removeEventListener('mousedown', onDoc);
  }, []);

  const go = (to: string) => {
    setOpen(false);
    onNavigate?.();
    navigate(to);
  };

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (active >= 0 && suggestions[active]) return go(`/produit/${suggestions[active].slug}`);
    const q = value.trim();
    go(q ? `/catalogue?q=${encodeURIComponent(q)}` : '/catalogue');
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (!open || !suggestions.length) return;
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActive((i) => (i + 1) % suggestions.length);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActive((i) => (i <= 0 ? suggestions.length - 1 : i - 1));
    } else if (e.key === 'Escape') {
      setOpen(false);
    }
  };

  const showPanel = open && enabled;

  return (
    <form ref={rootRef} role="search" onSubmit={submit} className={clsx('relative', className)}>
      <label htmlFor={`${listId}-input`} className="sr-only">
        Rechercher un produit
      </label>
      <SearchIcon className="pointer-events-none absolute top-1/2 left-4 size-5 -translate-y-1/2 text-muted" />
      <input
        id={`${listId}-input`}
        type="search"
        role="combobox"
        aria-expanded={showPanel}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-activedescendant={active >= 0 ? `${listId}-opt-${active}` : undefined}
        autoComplete="off"
        enterKeyHint="search"
        placeholder="Rechercher un produit, une marque…"
        value={value}
        onChange={(e) => {
          setValue(e.target.value);
          setActive(-1);
          setOpen(true);
        }}
        onFocus={() => setOpen(true)}
        onKeyDown={onKeyDown}
        className="h-12 w-full rounded-[var(--radius-ui)] border border-line-strong/60 bg-sand/60 pr-11 pl-12 text-[15px] transition-[border-color,box-shadow,background-color] outline-none placeholder:text-muted/80 focus:border-brand focus:bg-surface focus:ring-4 focus:ring-brand/10 [&::-webkit-search-cancel-button]:hidden"
      />
      {value && (
        <button
          type="button"
          onClick={() => {
            setValue('');
            setOpen(false);
          }}
          className="absolute top-1/2 right-2 flex size-9 -translate-y-1/2 items-center justify-center rounded-lg text-muted hover:bg-ink/5 hover:text-ink"
          aria-label="Effacer la recherche"
        >
          <CloseIcon className="size-4" />
        </button>
      )}

      {showPanel && (
        <div className="absolute inset-x-0 top-[calc(100%+8px)] z-50 animate-fade-in overflow-hidden rounded-2xl border border-line bg-surface shadow-[var(--shadow-pop)]">
          {isFetching && !suggestions.length ? (
            <div className="flex items-center gap-3 px-4 py-4 text-[14px] text-muted">
              <Spinner size={20} /> Recherche…
            </div>
          ) : suggestions.length === 0 ? (
            <p className="px-4 py-4 text-[14px] text-muted">Aucun produit ne correspond à « {debounced} ».</p>
          ) : (
            <ul id={listId} role="listbox" aria-label="Suggestions">
              {suggestions.map((p, i) => (
                <li
                  key={p.id}
                  id={`${listId}-opt-${i}`}
                  role="option"
                  aria-selected={i === active}
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => go(`/produit/${p.slug}`)}
                  onMouseEnter={() => setActive(i)}
                  className={clsx('flex cursor-pointer items-center gap-3 px-3 py-2.5', i === active && 'bg-brand-50')}
                >
                  <Img src={p.image} alt="" className="size-12 shrink-0 rounded-lg bg-sand-200 object-cover" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[15px] font-medium">{p.name}</p>
                    <p className="text-[12px] text-muted">
                      {p.brand} · {p.subcategory}
                    </p>
                  </div>
                  <span className="font-mono text-[13px] whitespace-nowrap">{formatTND(p.price)}</span>
                </li>
              ))}
            </ul>
          )}
          {data && data.total > 0 && (
            <button
              type="submit"
              className="flex w-full items-center justify-between border-t border-line px-4 py-3 text-[14px] font-semibold text-brand hover:bg-brand-50"
            >
              Voir les {data.total} résultat{data.total > 1 ? 's' : ''}
              <ArrowRightIcon className="size-4" />
            </button>
          )}
        </div>
      )}
    </form>
  );
}
