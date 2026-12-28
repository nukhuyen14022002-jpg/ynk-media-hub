import Link from "next/link";
import { ActionForm } from "@/components/form";
import { Badge, Card, Empty, Field } from "@/components/ui";
import { requireOwner } from "@/lib/auth";
import { db } from "@/lib/db";
import { saveWorkflow, seedDefaultWorkflows } from "@/modules/workflows";

export default async function WorkflowsPage() {
  await requireOwner();
  const workflows = await db.productionWorkflow.findMany({
    include: { steps: { orderBy: { position: "asc" } } },
    orderBy: { createdAt: "desc" },
  });

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-2xl font-bold">Quy trình sản xuất</h1>
          <p className="text-sm text-muted">Xây dựng quy trình chuẩn (SOP) để áp dụng tự động cho từng nội dung.</p>
        </div>
        <form action={seedDefaultWorkflows}>
          <button className="btn-ghost">+ Nạp 3 quy trình mẫu chuẩn</button>
        </form>
      </div>

      <details className="card">
        <summary className="cursor-pointer font-semibold">+ Tạo quy trình sản xuất mới</summary>
        <div className="mt-4">
          <ActionForm action={saveWorkflow} submit="Tạo quy trình">
            <Field label="Tên quy trình" name="name" required placeholder="VD: Sản xuất Video YouTube 15 phút" />
            <Field label="Loại nội dung áp dụng" name="contentType" required placeholder="VD: YouTube Full, TikTok Short, Podcast" />
          </ActionForm>
        </div>
      </details>

      {!workflows.length ? (
        <Empty>Chưa có quy trình sản xuất nào. Bấm “+ Nạp 3 quy trình mẫu chuẩn” hoặc tự tạo quy trình mới.</Empty>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {workflows.map((w) => {
            const totalDays = w.steps.reduce((s, st) => s + st.defaultDays, 0);
            return (
              <Link key={w.id} href={`/workflows/${w.id}`}>
                <Card className="flex h-full flex-col justify-between gap-3 transition hover:border-[#D4AF37]">
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <Badge tone="gold">{w.contentType}</Badge>
                      <span className="text-xs text-muted">{w.steps.length} bước · ~{totalDays} ngày</span>
                    </div>
                    <h2 className="mt-2 text-lg font-semibold">{w.name}</h2>
                    {w.steps.length > 0 && (
                      <ol className="mt-3 space-y-1 text-xs text-muted">
                        {w.steps.slice(0, 5).map((s) => (
                          <li key={s.id} className="truncate">
                            {s.position}. {s.name} ({s.defaultDays} ngày · {s.checklist.length} mục)
                          </li>
                        ))}
                        {w.steps.length > 5 && <li>… và {w.steps.length - 5} bước khác</li>}
                      </ol>
                    )}
                  </div>
                  <p className="text-xs font-medium text-[#D4AF37]">Chỉnh sửa các bước →</p>
                </Card>
              </Link>
            );
          })}
        </div>
      )}
    </>
  );
}
