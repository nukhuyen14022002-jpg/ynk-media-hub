import Link from "next/link";
import { AlertTriangle, BellRing, Clock, ExternalLink } from "lucide-react";
import { BackButton } from "@/components/BackButton";
import ContentProgressStepper from "@/components/ContentProgressStepper";
import CreateContentToggle from "@/components/CreateContentToggle";
import { ContentFields } from "@/components/content-fields";
import { ActionForm } from "@/components/form";
import { Badge, Card, Empty, Select } from "@/components/ui";
import { requireOwner } from "@/lib/auth";
import { channelSelectOptions, formatChannelLabel } from "@/lib/channel-label";
import { clampStep, stageToStep } from "@/lib/content-steps";
import { addDays, today, vn } from "@/lib/dates";
import { db } from "@/lib/db";
import { vnd } from "@/lib/forms";
import { CONTENT_STAGE, VARIANT_KIND, statusTone } from "@/lib/labels";
import { saveContent } from "@/modules/contents";
import { syncSmartNotifications } from "@/modules/notifications";

export default async function ContentsPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  await requireOwner();
  const q = await searchParams;
  // Mặc định luôn là "Tất cả giai đoạn" (stage = undefined) để thấy ngay nội dung vừa tạo
  const stage = q.stage && q.stage in CONTENT_STAGE ? (q.stage as keyof typeof CONTENT_STAGE) : undefined;
  const channelId = q.channel || undefined;
  const projectId = q.project || undefined;
  const mode = q.mode === "board" ? "board" : "list";

  const [alerts, channels, projects, contents] = await Promise.all([
    syncSmartNotifications(),
    db.channel.findMany({ select: { id: true, name: true, platform: true, url: true }, orderBy: [{ name: "asc" }, { platform: "asc" }] }),
    db.project.findMany({ select: { id: true, name: true }, orderBy: { name: "asc" } }),
    db.content.findMany({
      where: { stage, channelId, projectId },
      include: {
        channel: { select: { id: true, name: true, platform: true, url: true } },
        project: { select: { name: true } },
        _count: { select: { scripts: true, files: true, steps: true, variants: true } },
      },
      orderBy: [{ updatedAt: "desc" }],
    }),
  ]);

  const parents = contents.map((c) => ({ id: c.id, code: c.code, title: c.title }));
  const todayDate = today();
  const in2Days = addDays(todayDate, 2);

  const filterQS = `${stage ? `&stage=${stage}` : ""}${channelId ? `&channel=${channelId}` : ""}${projectId ? `&project=${projectId}` : ""}`;

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-1">
          {mode === "board" && (
            <div className="mb-1">
              <BackButton href={`/contents?mode=list${filterQS}`} label="Quay lại Danh sách" />
            </div>
          )}
          <h1 className="text-2xl font-bold">Quản lý nội dung</h1>
          <p className="text-sm text-muted">
            {contents.length} nội dung · {contents.filter((c) => c.stage === "PUBLISHED" || c.currentStep === 5).length} đã xuất bản · Tổng chi phí SX: {vnd(contents.reduce((s, c) => s + Number(c.productionCost), 0))}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link href={`/contents?mode=list${filterQS}`} className={mode === "list" ? "btn" : "btn-ghost"}>
            Danh sách
          </Link>
          <Link href={`/contents?mode=board${filterQS}`} className={mode === "board" ? "btn" : "btn-ghost"}>
            Bảng tiến trình
          </Link>
        </div>
      </div>

      {/* Banner nhắc nhở ngắn gọn khi có nội dung đến ngày bắt đầu hoặc sắp/quá deadline */}
      {alerts.length > 0 && (
        <div
          className="rounded-2xl border p-4 space-y-2.5"
          style={{
            backgroundColor: "var(--bg-card)",
            borderColor: alerts.some((a) => a.severity === "danger")
              ? "rgba(239, 68, 68, 0.55)"
              : "rgba(245, 158, 11, 0.5)",
            boxShadow: "var(--card-shadow)",
          }}
        >
          <div className="flex items-center justify-between gap-2">
            <p className="text-sm font-bold flex items-center gap-2">
              <BellRing className="w-4 h-4" style={{ color: "var(--accent-primary)" }} />
              Nhắc nhở tiến độ nội dung ({alerts.length})
            </p>
            <Link href="/notifications" className="text-xs text-muted hover:underline">
              Xem tất cả thông báo →
            </Link>
          </div>
          <div className="space-y-2">
            {alerts.slice(0, 4).map((a) => (
              <div
                key={a.id}
                className={`flex flex-wrap items-center justify-between gap-2 rounded-xl border px-3 py-2 text-xs ${
                  a.severity === "danger"
                    ? "border-red-500/40 bg-red-500/10 text-red-300"
                    : a.severity === "warn"
                      ? "border-amber-500/40 bg-amber-500/10 text-amber-300"
                      : "border-cyan-500/40 bg-cyan-500/10 text-cyan-200"
                }`}
              >
                <span className="flex items-center gap-2 font-medium">
                  {a.severity === "danger" ? (
                    <AlertTriangle className="w-4 h-4 shrink-0 text-red-400" />
                  ) : (
                    <Clock className="w-4 h-4 shrink-0" />
                  )}
                  {a.message}
                </span>
                <Link
                  href={a.link}
                  className="shrink-0 rounded-lg px-2.5 py-1 font-bold transition hover:brightness-110"
                  style={{ backgroundColor: "var(--accent-primary)", color: "var(--accent-text)" }}
                >
                  Mở ngay →
                </Link>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Form + Tạo nội dung mới có nút ← Quay lại trong header */}
      <CreateContentToggle>
        <ActionForm action={saveContent} submit="Tạo nội dung">
          <ContentFields
            channels={channels}
            projects={projects}
            parents={parents}
            defaultChannelId={channelId}
            defaultProjectId={projectId}
          />
        </ActionForm>
      </CreateContentToggle>

      {/* Bộ lọc — Mặc định luôn là Tất cả giai đoạn & Kênh có Tên + Nền tảng + Handle */}
      <form className="flex flex-wrap items-end gap-3">
        <input type="hidden" name="mode" value={mode} />
        <Select label="Giai đoạn" name="stage" defaultValue={stage ?? ""} options={{ "": "Tất cả giai đoạn", ...CONTENT_STAGE }} />
        <Select label="Kênh xuất bản" name="channel" defaultValue={channelId ?? ""} options={channelSelectOptions(channels, "Tất cả kênh")} />
        <Select label="Dự án" name="project" defaultValue={projectId ?? ""} options={{ "": "Tất cả dự án", ...Object.fromEntries(projects.map((p) => [p.id, p.name])) }} />
        <button className="btn-ghost">Lọc</button>
      </form>

      {!contents.length ? (
        <Empty>Chưa có nội dung nào phù hợp bộ lọc. Bấm “+ Tạo nội dung mới” để bắt đầu sản xuất.</Empty>
      ) : mode === "board" ? (
        <div className="flex gap-3 overflow-x-auto pb-3">
          {Object.entries(CONTENT_STAGE).map(([st, label]) => {
            const list = contents.filter((c) => c.stage === st);
            return (
              <div key={st} className="w-72 shrink-0 rounded-xl border border-line p-2.5">
                <h3 className="px-1 pb-2 text-sm font-semibold">{label} ({list.length})</h3>
                <div className="space-y-2.5">
                  {list.map((c) => {
                    const step = clampStep(c.currentStep || stageToStep(c.stage));
                    const effDue = c.dueDate ?? c.plannedPublishOn;
                    return (
                      <div key={c.id} className="card space-y-2 !p-3 transition hover:border-[#F59E0B]">
                        <Link href={`/contents/${c.id}`} className="block">
                          <p className="font-mono text-[11px] text-muted">{c.code} · {VARIANT_KIND[c.variant]}</p>
                          <p className="mt-0.5 text-sm font-semibold hover:underline">{c.title}</p>
                          <p className="mt-1 text-xs text-muted">
                            {c.channel ? formatChannelLabel(c.channel) : "Chưa gắn kênh"}
                          </p>
                          <p className="mt-0.5 text-[11px] text-muted">
                            Deadline: {vn(effDue)} · Bước {step}/5 ({step * 20}%)
                          </p>
                        </Link>
                        {c.publishedUrl && (
                          <a
                            href={c.publishedUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-xs font-semibold text-amber-400 hover:underline"
                          >
                            Mở video <ExternalLink className="w-3 h-3" />
                          </a>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="grid gap-4 lg:grid-cols-2">
          {contents.map((c) => {
            const step = clampStep(c.currentStep || stageToStep(c.stage));
            const effStart = c.startDate ?? c.producedOn;
            const effDue = c.dueDate ?? c.plannedPublishOn;
            const isPublished = step === 5 || c.stage === "PUBLISHED" || c.stage === "ANALYSIS";
            const isOverdue = !isPublished && !!effDue && effDue < todayDate;
            const isDueSoon = !isPublished && !!effDue && effDue >= todayDate && effDue <= in2Days;

            return (
              <Card key={c.id} className="flex flex-col justify-between gap-4 transition hover:border-[#F59E0B]">
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-mono text-xs text-muted">{c.code}</span>
                    <div className="flex flex-wrap gap-1.5">
                      <Badge tone="gold">{VARIANT_KIND[c.variant]}</Badge>
                      <Badge tone={statusTone(c.stage)}>{CONTENT_STAGE[c.stage]}</Badge>
                      {isOverdue && <Badge tone="danger">Quá hạn</Badge>}
                      {isDueSoon && <Badge tone="warn">Sắp deadline</Badge>}
                    </div>
                  </div>

                  <div className="flex items-start justify-between gap-2">
                    <Link href={`/contents/${c.id}`} className="text-lg font-bold hover:underline">
                      {c.title}
                    </Link>
                    {c.publishedUrl && (
                      <a
                        href={c.publishedUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="shrink-0 inline-flex items-center gap-1 rounded-lg border border-amber-500/40 bg-amber-500/10 px-2.5 py-1 text-xs font-semibold text-amber-400 hover:bg-amber-500/20"
                      >
                        Mở video <ExternalLink className="w-3.5 h-3.5" />
                      </a>
                    )}
                  </div>

                  <p className="text-xs text-muted">
                    <strong className="text-fg">{c.channel ? formatChannelLabel(c.channel) : "Chưa gắn kênh"}</strong>
                    {c.project ? ` · Dự án: ${c.project.name}` : ""}
                  </p>

                  <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted">
                    <span>Bắt đầu: <strong className="text-fg">{vn(effStart)}</strong></span>
                    <span className={isOverdue ? "text-red-400 font-semibold" : isDueSoon ? "text-amber-400 font-semibold" : ""}>
                      Deadline: {vn(effDue)}
                    </span>
                    <span>Kịch bản: {c._count.scripts} · Tệp: {c._count.files}</span>
                  </div>
                </div>

                {/* Thanh tiến trình 5 bước bấm trực tiếp */}
                <div className="border-t border-line pt-3">
                  <ContentProgressStepper contentId={c.id} initialStep={step} compact />
                </div>
              </Card>
            );
          })}
        </div>
      )}
    </>
  );
}
