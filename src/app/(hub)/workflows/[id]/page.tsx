import Link from "next/link";
import { notFound } from "next/navigation";
import { ActionForm, ConfirmButton } from "@/components/form";
import { Area, Badge, Card, Empty, Field } from "@/components/ui";
import { requireOwner } from "@/lib/auth";
import { db } from "@/lib/db";
import { deleteWorkflow, saveWorkflow, saveWorkflowStep, workflowStepAction } from "@/modules/workflows";

export default async function WorkflowDetailPage({ params }: { params: Promise<{ id: string }> }) {
  await requireOwner();
  const { id } = await params;
  const wf = await db.productionWorkflow.findUnique({
    where: { id },
    include: { steps: { orderBy: { position: "asc" } } },
  });
  if (!wf) notFound();

  const totalDays = wf.steps.reduce((s, st) => s + st.defaultDays, 0);

  return (
    <>
      <div>
        <Link href="/workflows" className="text-xs text-muted hover:underline">← Tất cả quy trình</Link>
        <div className="mt-1 flex flex-wrap items-center gap-2">
          <h1 className="text-2xl font-bold">{wf.name}</h1>
          <Badge tone="gold">{wf.contentType}</Badge>
          <Badge>{wf.steps.length} bước · {totalDays} ngày dự kiến</Badge>
        </div>
      </div>

      <Card title="Các bước trong quy trình">
        {wf.steps.length ? (
          <div className="space-y-3">
            {wf.steps.map((s, idx) => (
              <div key={s.id} className="rounded-lg border border-line p-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="inline-flex size-6 items-center justify-center rounded-full bg-[#D4AF37]/20 text-xs font-bold">{idx + 1}</span>
                    <span className="font-semibold">{s.name}</span>
                    <Badge tone="info">{s.defaultDays} ngày</Badge>
                  </div>
                  <div className="flex items-center gap-1.5">
                    {idx > 0 && (
                      <form action={workflowStepAction}>
                        <input type="hidden" name="id" value={s.id} />
                        <input type="hidden" name="op" value="up" />
                        <button className="btn-ghost !px-2 !py-1 text-xs" title="Đưa lên">↑</button>
                      </form>
                    )}
                    {idx < wf.steps.length - 1 && (
                      <form action={workflowStepAction}>
                        <input type="hidden" name="id" value={s.id} />
                        <input type="hidden" name="op" value="down" />
                        <button className="btn-ghost !px-2 !py-1 text-xs" title="Đưa xuống">↓</button>
                      </form>
                    )}
                    <form action={workflowStepAction}>
                      <input type="hidden" name="id" value={s.id} />
                      <input type="hidden" name="op" value="delete" />
                      <button className="btn-danger !px-2 !py-1 text-xs">Xóa</button>
                    </form>
                  </div>
                </div>
                {s.checklist.length > 0 && (
                  <ul className="mt-2 list-disc space-y-0.5 pl-10 text-xs text-muted">
                    {s.checklist.map((item, i) => <li key={i}>{item}</li>)}
                  </ul>
                )}
              </div>
            ))}
          </div>
        ) : (
          <Empty>Chưa có bước nào. Hãy thêm bước đầu tiên bên dưới.</Empty>
        )}
      </Card>

      <Card title="+ Thêm bước mới vào quy trình">
        <ActionForm action={saveWorkflowStep} submit="Thêm bước">
          <input type="hidden" name="workflowId" value={wf.id} />
          <Field label="Tên bước" name="name" required placeholder="VD: Dựng phim & chỉnh màu" />
          <Field label="Số ngày mặc định" name="defaultDays" type="number" min={0} max={365} defaultValue={1} />
          <Area label="Checklist mặc định (mỗi dòng 1 mục)" name="checklistText" placeholder="Cắt ghép thô&#10;Chèn phụ đề&#10;Xuất file 4K" />
        </ActionForm>
      </Card>

      <Card title="Thông tin quy trình">
        <ActionForm action={saveWorkflow} submit="Lưu thay đổi">
          <input type="hidden" name="id" value={wf.id} />
          <Field label="Tên quy trình" name="name" required defaultValue={wf.name} />
          <Field label="Loại nội dung" name="contentType" required defaultValue={wf.contentType} />
        </ActionForm>
      </Card>

      <form action={deleteWorkflow}>
        <input type="hidden" name="id" value={wf.id} />
        <ConfirmButton message={`Xóa quy trình "${wf.name}"? Các nội dung đã áp dụng quy trình này vẫn giữ nguyên các bước của chúng.`}>
          Xóa quy trình
        </ConfirmButton>
      </form>
    </>
  );
}
