export function Card({ title, action, children, className = "" }: {
  title?: string;
  action?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <section className={`card ${className}`}>
      {(title || action) && (
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          {title && <h2 className="font-semibold">{title}</h2>}
          {action}
        </div>
      )}
      {children}
    </section>
  );
}

export function Field({ label, wide, ...p }: { label: string; wide?: boolean } & React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <label className={`label ${wide ? "col-span-full" : ""}`}>
      {label}
      <input className="input" {...p} />
    </label>
  );
}

export function Area({ label, ...p }: { label: string } & React.TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return (
    <label className="label col-span-full">
      {label}
      <textarea className="input min-h-20" {...p} />
    </label>
  );
}

export function Select({ label, options, wide, ...p }: {
  label: string;
  options: Record<string, string>;
  wide?: boolean;
} & React.SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <label className={`label ${wide ? "col-span-full" : ""}`}>
      {label}
      <select className="input" {...p}>
        {Object.entries(options).map(([v, t]) => <option key={v} value={v}>{t}</option>)}
      </select>
    </label>
  );
}

const TONE: Record<string, string> = {
  neutral: "bg-slate-500/15 text-slate-600 dark:text-slate-300",
  info: "bg-blue-500/15 text-blue-600 dark:text-blue-400",
  success: "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400",
  warn: "bg-amber-500/15 text-amber-600 dark:text-amber-400",
  danger: "bg-red-500/15 text-red-600 dark:text-red-400",
  gold: "bg-[#D4AF37]/20 text-[#9c7d1a] dark:text-[#D4AF37]",
};

export function Badge({ children, tone = "neutral", className = "" }: {
  children: React.ReactNode;
  tone?: "neutral" | "info" | "success" | "warn" | "danger" | "gold";
  className?: string;
}) {
  return <span className={`badge ${TONE[tone]} ${className}`}>{children}</span>;
}

export function ProgressBar({ value, danger }: { value: number; danger?: boolean }) {
  const pct = Math.max(0, Math.min(100, Math.round(value)));
  return (
    <div className="h-2 w-full overflow-hidden rounded-full bg-line">
      <div
        className={`h-full rounded-full transition-all ${danger ? "bg-red-500" : pct >= 100 ? "bg-emerald-500" : "bg-[#D4AF37]"}`}
        style={{ width: `${pct}%` }}
      />
    </div>
  );
}

export const Empty = ({ children }: { children: React.ReactNode }) => (
  <p className="rounded-lg border border-dashed border-line p-6 text-center text-sm text-muted">{children}</p>
);
