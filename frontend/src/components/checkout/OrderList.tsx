import { Link } from 'react-router';
import { Badge } from '@/components/ui/Badge';
import { ChevronRightIcon } from '@/components/ui/icons';
import { Img } from '@/components/ui/misc';
import { formatDate, formatTND, plural } from '@/lib/format';
import { orderStore } from '@/lib/storage';
import type { Order, OrderStatus } from '@/types';

export const STATUS_TONE: Record<OrderStatus, 'success' | 'error' | 'gold' | 'brand' | 'neutral'> = {
  pending: 'neutral',
  paid: 'gold',
  failed: 'error',
  cancelled: 'neutral',
  shipped: 'brand',
  delivered: 'success',
};

export const itemCount = (o: Order) => o.items.reduce((a, i) => a + i.quantity, 0);

/** Up to three overlapping product thumbnails, with a "+n" chip for the rest. */
export function OrderThumbs({ order, size = 'md' }: { order: Order; size?: 'sm' | 'md' }) {
  const shown = order.items.slice(0, 3);
  const rest = order.items.length - shown.length;
  const box = size === 'sm' ? 'size-10' : 'size-12 sm:size-14';
  return (
    <div className="flex shrink-0 -space-x-3" aria-hidden="true">
      {shown.map((i) => (
        <span key={i.variantSku} className={`${box} overflow-hidden rounded-xl border-2 border-surface bg-sand`}>
          <Img src={i.image} alt="" className="size-full object-contain p-1" sizes="56px" />
        </span>
      ))}
      {rest > 0 && (
        <span className={`${box} grid place-items-center rounded-xl border-2 border-surface bg-sand font-mono text-[12px] font-medium text-muted`}>
          +{rest}
        </span>
      )}
    </div>
  );
}

export function OrderList({ orders }: { orders: Order[] }) {
  return (
    <ul className="divide-y divide-line overflow-hidden rounded-[var(--radius-card)] border border-line bg-surface">
      {orders.map((o) => {
        const token = orderStore.tokenFor(o.id);
        const first = o.items[0];
        const others = o.items.length - 1;
        return (
          <li key={o.id}>
            <Link
              to={`/commande/${o.id}${token ? `?token=${token}` : ''}`}
              className="flex items-center gap-4 px-4 py-4 transition-colors hover:bg-sand/50 sm:px-5"
            >
              <OrderThumbs order={o} />
              <div className="min-w-0 flex-1">
                <p className="truncate text-[15px] font-semibold">
                  {first?.name}
                  {others > 0 && <span className="font-normal text-muted"> + {plural(others, 'autre article', 'autres articles')}</span>}
                </p>
                <p className="mt-0.5 text-[13px] text-muted">
                  <span className="font-mono">{o.number}</span> · {formatDate(o.createdAt)}
                </p>
                <div className="mt-2 flex items-center gap-3 sm:hidden">
                  <Badge tone={STATUS_TONE[o.status]}>{o.statusLabel}</Badge>
                  <span className="font-mono text-[14px]">{formatTND(o.total)}</span>
                </div>
              </div>
              <div className="hidden shrink-0 flex-col items-end gap-1.5 sm:flex">
                <span className="font-mono text-[15px] font-medium">{formatTND(o.total)}</span>
                <Badge tone={STATUS_TONE[o.status]}>{o.statusLabel}</Badge>
              </div>
              <ChevronRightIcon className="size-5 shrink-0 text-muted" />
              <span className="sr-only">{plural(itemCount(o), 'article')}</span>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
