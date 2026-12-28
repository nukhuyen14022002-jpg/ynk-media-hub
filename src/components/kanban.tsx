"use client";
import Link from "next/link";
import { useOptimistic, useState, useTransition } from "react";
import { TASK_STATUS } from "@/lib/labels";
import { setTaskStatus } from "@/modules/tasks";

export type Item = {
  id: string;
  title: string;
  status: string;
  priority: string;
  priorityCode?: string;
  deadline: string;
  overdue: boolean;
  progress: number;
  tag?: string;
};

export function Kanban({ items }: { items: Item[] }) {
  const [list, move] = useOptimistic(items, (cur, m: { id: string; status: string }) =>
    cur.map((t) => (t.id === m.id ? { ...t, status: m.status } : t)),
  );
  const [, start] = useTransition();
  const [error, setError] = useState("");
  const [dragCol, setDragCol] = useState<string | null>(null);

  const change = (id: string, status: string) => {
    if (!id) return;
    start(async () => {
      move({ id, status });
      setError("");
      try {
        await setTaskStatus(id, status);
      } catch {
        setError("Không đổi được trạng thái. Hãy tải lại trang.");
      }
    });
  };

  return (
    <>
      {error && <p role="alert" className="text-sm text-red-500">{error}</p>}
      <div className="flex gap-3 overflow-x-auto pb-3">
        {Object.entries(TASK_STATUS).map(([status, label]) => (
          <div
            key={status}
            data-status={status}
            className={`w-64 shrink-0 rounded-xl border p-2 transition ${dragCol === status ? "border-[#D4AF37] bg-[#D4AF37]/5" : "border-line"}`}
            onDragOver={(e) => {
              e.preventDefault();
              setDragCol(status);
            }}
            onDragLeave={() => setDragCol(null)}
            onDrop={(e) => {
              e.preventDefault();
              setDragCol(null);
              const droppedId = e.dataTransfer.getData("id");
              if (droppedId) change(droppedId, status);
            }}
          >
            <h3 className="px-1 pb-2 text-sm font-semibold">{label} ({list.filter((t) => t.status === status).length})</h3>
            <div className="min-h-16 space-y-2">
              {list.filter((t) => t.status === status).map((t) => (
                <article key={t.id} draggable onDragStart={(e) => e.dataTransfer.setData("id", t.id)} className="card cursor-grab !p-3 hover:border-[#D4AF37]">
                  <Link href={`/tasks/${t.id}`} className="text-sm font-medium hover:underline">{t.title}</Link>
                  {t.tag && <p className="mt-0.5 truncate text-[11px] text-[#D4AF37]">{t.tag}</p>}
                  <p className={`mt-1 text-xs ${t.overdue ? "font-semibold text-red-500" : "text-muted"}`}>
                    {t.priority} · {t.deadline} {t.overdue && "· Quá hạn"} · {t.progress}%
                  </p>
                  <select aria-label={`Trạng thái của ${t.title}`} className="input mt-2 !py-1 text-xs" value={t.status} onChange={(e) => change(t.id, e.target.value)}>
                    {Object.entries(TASK_STATUS).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                  </select>
                </article>
              ))}
            </div>
          </div>
        ))}
      </div>
    </>
  );
}
