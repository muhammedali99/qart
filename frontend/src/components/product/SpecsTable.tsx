export function SpecsTable({ specs, warrantyMonths }: { specs: { label: string; value: string }[]; warrantyMonths?: number }) {
  const rows = warrantyMonths ? [...specs, { label: 'Garantie', value: `${warrantyMonths} mois` }] : specs;
  return (
    <dl className="divide-y divide-line overflow-hidden rounded-[var(--radius-card)] border border-line bg-surface">
      {rows.map((s) => (
        <div key={s.label} className="grid gap-1 px-5 py-3.5 sm:grid-cols-[200px_1fr] sm:gap-6">
          <dt className="text-[14px] text-muted">{s.label}</dt>
          <dd className="font-mono text-[14px] text-ink">{s.value}</dd>
        </div>
      ))}
    </dl>
  );
}
