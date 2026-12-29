import Link from "next/link";
import { notFound } from "next/navigation";
import { ExternalLink } from "lucide-react";
import { BackButton } from "@/components/BackButton";
import ContentProgressStepper from "@/components/ContentProgressStepper";
import { ContentFields } from "@/components/content-fields";
import { ActionForm, ConfirmButton } from "@/components/form";
import { Area, Badge, Card, Empty, Field, ProgressBar, Select } from "@/components/ui";
import { requireOwner } from "@/lib/auth";
import { channelSelectOptions, formatChannelLabel } from "@/lib/channel-label";
import { clampStep, stageToStep } from "@/lib/content-steps";
import { todayISO, vn, vnDateTime } from "@/lib/dates";
import { db } from "@/lib/db";
import { formatBytes, vnd } from "@/lib/forms";
import { CONTENT_STAGE, FILE_KIND, PLATFORM, PUBLISH_STATUS, STEP_STATUS, VARIANT_KIND, statusTone } from "@/lib/labels";
import { saveSchedule } from "@/modules/calendar";
import {
  addContentStep,
  applyWorkflowToContent,
  createContentVariant,
  deleteContent,
  deleteContentFile,
  deleteScript,
  saveContent,
  saveContentVersion,
  saveScript,
  setContentStage,
  type StepCheckItem,
  updateContentStep,
  uploadContentFile,
} from "@/modules/contents";

export default async function ContentDetailPage({ params }: { params: Promise<{ id: string }> }) {
  await requireOwner();
  const { id } = await params;

  const [c, channels, projects, parents, workflows] = await Promise.all([
    db.content.findUnique({
      where: { id },
      include: {
        channel: true,
        project: true,
        parent: { select: { id: true, code: true, title: true } },
        variants: { orderBy: { createdAt: "desc" } },
        scripts: { orderBy: { version: "desc" } },
        files: { orderBy: { createdAt: "desc" } },
        versions: { orderBy: { version: "desc" }, take: 20 },
        steps: { orderBy: { position: "asc" } },
        schedules: { orderBy: { scheduledAt: "asc" }, include: { post: true } },
      },
    }),
    db.channel.findMany({ select: { id: true, name: true, platform: true, url: true }, orderBy: [{ name: "asc" }, { platform: "asc" }] }),
    db.project.findMany({ select: { id: true, name: true }, orderBy: { name: "asc" } }),
    db.content.findMany({ select: { id: true, code: true, title: true }, orderBy: { createdAt: "desc" }, take: 50 }),
    db.productionWorkflow.findMany({ include: { _count: { select: { steps: true } } }, orderBy: { name: "asc" } }),
  ]);
  if (!c) notFound();

  const doneSteps = c.steps.filter((s) => s.status === "DONE" || s.status === "SKIPPED").length;
  const stepPct = c.steps.length ? Math.round((doneSteps / c.steps.length) * 100) : 0;
  const currentStep = clampStep(c.currentStep || stageToStep(c.stage));
  const effStart = c.startDate ?? c.producedOn;
  const effDue = c.dueDate ?? c.plannedPublishOn;

  return (
    <>
      {/* Header với nút ← Quay lại rõ ràng và nút Mở video ↗ */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1.5">
          <div>
            <BackButton href="/contents" label="Quay lại Quản lý nội dung" />
          </div>
          <div className="flex flex-wrap items-center gap-2 pt-1">
            <span className="font-mono text-sm text-muted">{c.code}</span>
            <Badge tone="gold">{VARIANT_KIND[c.variant]}</Badge>
            <Badge tone={statusTone(c.stage)}>{CONTENT_STAGE[c.stage]}</Badge>
          </div>
          <h1 className="text-2xl font-bold">{c.title}</h1>
          <p className="text-sm text-muted">
            {c.channel ? (
              <Link href={`/channels/${c.channel.id}`} className="font-medium text-fg hover:underline">
                {formatChannelLabel(c.channel)}
              </Link>
            ) : "Chưa gắn kênh"}
            {c.project && <> · <Link href={`/projects/${c.project.id}`} className="hover:underline">Dự án: {c.project.name}</Link></>}
            {c.parent && <> · Bản gốc: <Link href={`/contents/${c.parent.id}`} className="hover:underline">{c.parent.code}</Link></>}
            {" · "}Bắt đầu: {vn(effStart)} · Deadline: {vn(effDue)} · Chi phí SX: {vnd(c.productionCost)}
          </p>
        </div>

        {c.publishedUrl && (
          <a
            href={c.publishedUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="btn shrink-0"
          >
            Mở video <ExternalLink className="w-4 h-4" />
          </a>
        )}
      </div>

      {/* Thanh tiến trình 5 bước bấm tự động nhảy bước */}
      <Card title="Tiến trình sản xuất nhanh (bấm vào bước bất kỳ để cập nhật)">
        <ContentProgressStepper contentId={c.id} initialStep={currentStep} />
      </Card>

      {/* Stage pipeline chi tiết 10 giai đoạn */}
      <Card title="Chuyển nhanh giai đoạn chi tiết">
        <div className="flex flex-wrap gap-1.5">
          {Object.entries(CONTENT_STAGE).map(([st, label]) => (
            <form key={st} action={setContentStage}>
              <input type="hidden" name="id" value={c.id} />
              <input type="hidden" name="stage" value={st} />
              <button
                className={`rounded-lg px-3 py-1.5 text-xs font-medium transition cursor-pointer ${
                  c.stage === st ? "" : "border border-line hover:border-[#F59E0B]"
                }`}
                style={
                  c.stage === st
                    ? { backgroundColor: "var(--accent-primary)", color: "var(--accent-text)", fontWeight: 700 }
                    : undefined
                }
              >
                {label}
              </button>
            </form>
          ))}
        </div>
      </Card>

      {/* Production Steps */}
      <Card
        title={`Quy trình sản xuất (${doneSteps}/${c.steps.length} bước · ${stepPct}%)`}
        action={<Link href="/workflows" className="btn-ghost !py-1 text-xs">Quản lý mẫu quy trình →</Link>}
      >
        {c.steps.length > 0 && <div className="mb-4"><ProgressBar value={stepPct} /></div>}

        <div className="mb-4 rounded-lg border border-line p-3">
          <ActionForm action={applyWorkflowToContent} submit="Áp dụng mẫu quy trình" className="grid gap-3 sm:grid-cols-[1fr_11rem_auto]">
            <input type="hidden" name="contentId" value={c.id} />
            <Select
              label="Chọn quy trình mẫu (sẽ thay thế các bước hiện tại)"
              name="workflowId"
              options={{
                "": "-- Chọn quy trình mẫu --",
                ...Object.fromEntries(workflows.map((w) => [w.id, `${w.name} (${w._count.steps} bước)`])),
              }}
            />
            <Field label="Ngày bắt đầu" name="startDate" type="date" defaultValue={todayISO()} />
          </ActionForm>
        </div>

        {c.steps.length ? (
          <div className="space-y-3">
            {c.steps.map((s) => {
              const checks = Array.isArray(s.checklist) ? (s.checklist as StepCheckItem[]) : [];
              return (
                <div key={s.id} className="rounded-lg border border-line p-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="inline-flex size-6 items-center justify-center rounded-full bg-[#F59E0B]/20 text-xs font-bold">{s.position}</span>
                      <span className="font-semibold">{s.name}</span>
                      <span className="text-xs text-muted">Hạn: {vn(s.dueOn)}</span>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <form action={updateContentStep} className="flex items-center gap-1">
                        <input type="hidden" name="id" value={s.id} />
                        <input type="hidden" name="op" value="status" />
                        <select name="status" defaultValue={s.status} className="input !w-auto !py-1 text-xs">
                          {Object.entries(STEP_STATUS).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                        </select>
                        <button className="btn-ghost !py-1 text-xs">Lưu</button>
                      </form>
                      <form action={updateContentStep}>
                        <input type="hidden" name="id" value={s.id} />
                        <input type="hidden" name="op" value="delete" />
                        <button className="text-xs text-red-500 hover:underline">Xóa</button>
                      </form>
                    </div>
                  </div>
                  {checks.length > 0 && (
                    <ul className="mt-2 space-y-1 pl-8">
                      {checks.map((item, idx) => (
                        <li key={idx}>
                          <form action={updateContentStep} className="flex items-center gap-2 text-sm">
                            <input type="hidden" name="id" value={s.id} />
                            <input type="hidden" name="op" value="toggle_check" />
                            <input type="hidden" name="index" value={idx} />
                            <button className="btn-ghost !px-2 !py-0.5 text-xs">{item.done ? "✓" : "○"}</button>
                            <span className={item.done ? "text-muted line-through" : ""}>{item.label}</span>
                          </form>
                        </li>
                      ))}
                    </ul>
                  )}
                  <form action={updateContentStep} className="mt-2 flex gap-2 pl-8">
                    <input type="hidden" name="id" value={s.id} />
                    <input type="hidden" name="op" value="add_check" />
                    <input name="label" className="input max-w-sm !py-1 text-xs" placeholder="+ Thêm mục checklist cho bước này" />
                    <button className="btn-ghost !py-1 text-xs">Thêm</button>
                  </form>
                </div>
              );
            })}
          </div>
        ) : (
          <Empty>Chưa có bước sản xuất nào. Chọn mẫu quy trình ở trên hoặc thêm bước thủ công bên dưới.</Empty>
        )}

        <div className="mt-4 border-t border-line pt-3">
          <ActionForm action={addContentStep} submit="Thêm bước lẻ" className="grid gap-3 sm:grid-cols-3">
            <input type="hidden" name="contentId" value={c.id} />
            <Field label="Tên bước mới" name="name" required />
            <Field label="Hạn hoàn thành" name="dueOn" type="date" />
            <Field label="Ghi chú" name="note" />
          </ActionForm>
        </div>
      </Card>

      {/* Scripts & Files */}
      <div className="grid gap-4 lg:grid-cols-2">
        <Card title={`Kịch bản theo phiên bản (${c.scripts.length})`}>
          <ActionForm action={saveScript} submit="Lưu phiên bản kịch bản mới" className="grid gap-3">
            <input type="hidden" name="contentId" value={c.id} />
            <Area
              label={`Soạn kịch bản (phiên bản tiếp theo: v${(c.scripts[0]?.version ?? 0) + 1})`}
              name="body"
              rows={8}
              required
              defaultValue={c.scripts[0]?.body ?? ""}
              placeholder="[00:00 - Hook] ...&#10;[00:30 - Nội dung chính] ...&#10;[CTA] ..."
            />
          </ActionForm>
          {c.scripts.length > 0 && (
            <div className="mt-4 space-y-2 border-t border-line pt-3">
              <p className="text-xs font-semibold text-muted">Lịch sử phiên bản kịch bản</p>
              {c.scripts.map((s) => (
                <details key={s.id} className="rounded-lg border border-line p-2.5">
                  <summary className="flex cursor-pointer items-center justify-between text-sm font-medium">
                    <span>Phiên bản v{s.version} · {vnDateTime(s.createdAt)}</span>
                  </summary>
                  <pre className="mt-2 max-h-60 overflow-auto whitespace-pre-wrap rounded bg-bg p-3 text-xs">{s.body}</pre>
                  <form action={deleteScript} className="mt-2">
                    <input type="hidden" name="id" value={s.id} />
                    <ConfirmButton message={`Xóa kịch bản v${s.version}?`} className="btn-danger !py-1 text-xs">Xóa bản này</ConfirmButton>
                  </form>
                </details>
              ))}
            </div>
          )}
        </Card>

        <Card title={`Tệp đính kèm sản xuất (${c.files.length})`}>
          <ActionForm action={uploadContentFile} submit="Tải tệp lên" className="grid gap-3 sm:grid-cols-2">
            <input type="hidden" name="contentId" value={c.id} />
            <Select label="Phân loại tệp" name="kind" options={FILE_KIND} defaultValue="THUMBNAIL" />
            <label className="label">
              Chọn tệp (tối đa 100MB)
              <input className="input" type="file" name="file" required />
            </label>
          </ActionForm>
          <div className="mt-4">
            {c.files.length ? (
              <ul className="divide-y divide-line text-sm">
                {c.files.map((f) => (
                  <li key={f.id} className="flex items-center justify-between gap-2 py-2">
                    <div className="min-w-0">
                      <a href={`/api/files/${f.storageKey}`} className="block truncate font-medium text-blue-400 hover:underline">
                        {f.fileName}
                      </a>
                      <p className="text-xs text-muted">{FILE_KIND[f.kind]} · v{f.version} · {formatBytes(f.sizeBytes)}</p>
                    </div>
                    <form action={deleteContentFile}>
                      <input type="hidden" name="id" value={f.id} />
                      <button className="text-xs text-red-500 hover:underline">Xóa</button>
                    </form>
                  </li>
                ))}
              </ul>
            ) : (
              <Empty>Chưa có tệp nào (video thô, thumbnail, phụ đề, thiết kế…).</Empty>
            )}
          </div>
        </Card>
      </div>

      {/* Variants & Publishing Schedule */}
      <div className="grid gap-4 lg:grid-cols-2">
        <Card title={`Biến thể / Bản cắt (${c.variants.length})`}>
          {c.variants.length ? (
            <ul className="mb-3 divide-y divide-line text-sm">
              {c.variants.map((v) => (
                <li key={v.id} className="flex items-center justify-between gap-2 py-2">
                  <Link href={`/contents/${v.id}`} className="font-medium hover:underline">
                    <span className="mr-2 font-mono text-xs text-muted">{v.code}</span>
                    {v.title}
                  </Link>
                  <div className="flex gap-1">
                    <Badge tone="gold">{VARIANT_KIND[v.variant]}</Badge>
                    <Badge tone={statusTone(v.stage)}>{CONTENT_STAGE[v.stage]}</Badge>
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mb-3 text-sm text-muted">Tạo nhanh phiên bản Short/Teaser/Trailer kế thừa chủ đề, từ khóa và hashtag từ nội dung này.</p>
          )}
          <ActionForm action={createContentVariant} submit="Tạo biến thể" className="grid gap-3 sm:grid-cols-2">
            <input type="hidden" name="parentId" value={c.id} />
            <Field label="Tiêu đề biến thể" name="title" wide required defaultValue={`${c.title} (Short)`} />
            <Select label="Loại biến thể" name="variant" options={VARIANT_KIND} defaultValue="TIKTOK_SHORT" />
            <Select
              label="Kênh đăng"
              name="channelId"
              options={channelSelectOptions(channels, "Giống bản gốc")}
            />
          </ActionForm>
        </Card>

        <Card
          title={`Lịch xuất bản (${c.schedules.length})`}
          action={<Link href="/calendar" className="btn-ghost !py-1 text-xs">Mở lịch tổng →</Link>}
        >
          {c.schedules.length > 0 && (
            <ul className="mb-3 divide-y divide-line text-sm">
              {c.schedules.map((s) => (
                <li key={s.id} className="flex items-center justify-between gap-2 py-2">
                  <div>
                    <p className="font-medium">{PLATFORM[s.platform]} · {vnDateTime(s.scheduledAt)}</p>
                    {s.post?.url && <a href={s.post.url} target="_blank" rel="noreferrer" className="text-xs text-blue-400 underline">{s.post.url}</a>}
                  </div>
                  <Badge tone={statusTone(s.status)}>{PUBLISH_STATUS[s.status]}</Badge>
                </li>
              ))}
            </ul>
          )}
          <ActionForm action={saveSchedule} submit="Lên lịch xuất bản" className="grid gap-3 sm:grid-cols-2">
            <input type="hidden" name="contentId" value={c.id} />
            <Select label="Nền tảng" name="platform" options={PLATFORM} defaultValue={c.channel?.platform ?? "YOUTUBE"} />
            <Field label="Thời gian đăng (giờ VN)" name="scheduledAt" type="datetime-local" required />
            <Select label="Trạng thái" name="status" options={PUBLISH_STATUS} defaultValue="AWAITING_CONFIRMATION" wide />
          </ActionForm>
        </Card>
      </div>

      {/* Snapshots */}
      <Card title={`Bản chụp phiên bản nội dung (${c.versions.length})`}>
        <ActionForm action={saveContentVersion} submit="Lưu bản chụp (Snapshot)" className="mb-3 flex flex-wrap items-end gap-3">
          <input type="hidden" name="contentId" value={c.id} />
          <Field label="Ghi chú phiên bản" name="note" placeholder="VD: Đã duyệt kịch bản & thumbnail" />
        </ActionForm>
        {c.versions.length > 0 && (
          <ul className="divide-y divide-line text-xs">
            {c.versions.map((v) => (
              <li key={v.id} className="flex flex-wrap justify-between gap-2 py-2">
                <span><strong>v{v.version}</strong> · {v.note ?? "Không ghi chú"}</span>
                <span className="text-muted">{vnDateTime(v.createdAt)}</span>
              </li>
            ))}
          </ul>
        )}
      </Card>

      <Card title="Thông tin chi tiết nội dung">
        <ActionForm action={saveContent} submit="Lưu thay đổi">
          <ContentFields c={c} channels={channels} projects={projects} parents={parents} />
        </ActionForm>
      </Card>

      <form action={deleteContent}>
        <input type="hidden" name="id" value={c.id} />
        <ConfirmButton message={`Xóa nội dung "${c.title}" cùng toàn bộ kịch bản, tệp đính kèm và lịch xuất bản?`}>
          Xóa nội dung
        </ConfirmButton>
      </form>
    </>
  );
}
