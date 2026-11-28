const STATUS_STYLES = {
  draft: 'bg-slate-100 text-slate-700 ring-slate-200',
  published: 'bg-emerald-100 text-emerald-700 ring-emerald-200',
  confirmed: 'bg-emerald-100 text-emerald-700 ring-emerald-200',
  completed: 'bg-blue-100 text-blue-700 ring-blue-200',
  cancelled: 'bg-red-100 text-red-700 ring-red-200',
};

export default function StatusBadge({ status }) {
  const normalized = String(status || 'Unknown').trim();
  const styleClass =
    STATUS_STYLES[normalized.toLowerCase()] || 'bg-slate-100 text-slate-700 ring-slate-200';

  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ring-inset ${styleClass}`}
    >
      {normalized}
    </span>
  );
}
