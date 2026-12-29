import { ExternalLink } from "lucide-react";
import { Area, Field, Select } from "@/components/ui";
import type { Content } from "@/generated/prisma/client";
import { channelSelectOptions, type ChannelLabelInput } from "@/lib/channel-label";
import { iso } from "@/lib/dates";
import { CONTENT_STAGE, VARIANT_KIND } from "@/lib/labels";

export function ContentFields({
  c,
  channels,
  projects,
  parents,
  defaultProjectId,
  defaultChannelId,
}: {
  c?: Content;
  channels: ChannelLabelInput[];
  projects: { id: string; name: string }[];
  parents?: { id: string; code: string; title: string }[];
  defaultProjectId?: string;
  defaultChannelId?: string;
}) {
  return (
    <>
      {c && <input type="hidden" name="id" value={c.id} />}
      <Field label="Tiêu đề nội dung" name="title" required wide defaultValue={c?.title} />
      <Field label="Mã nội dung (để trống để tự sinh)" name="code" placeholder="VD: YNK-202612-001" defaultValue={c?.code ?? ""} />
      <Select label="Giai đoạn sản xuất" name="stage" options={CONTENT_STAGE} defaultValue={c?.stage ?? "IDEA"} />
      <Select
        label="Kênh xuất bản"
        name="channelId"
        options={channelSelectOptions(channels, "Chưa gắn kênh")}
        defaultValue={c?.channelId ?? defaultChannelId ?? ""}
      />
      <Select
        label="Thuộc dự án"
        name="projectId"
        options={{ "": "Không gắn dự án", ...Object.fromEntries(projects.map((x) => [x.id, x.name])) }}
        defaultValue={c?.projectId ?? defaultProjectId ?? ""}
      />
      <Select label="Định dạng / Phiên bản" name="variant" options={VARIANT_KIND} defaultValue={c?.variant ?? "ORIGINAL"} />
      {parents && (
        <Select
          label="Nội dung gốc (nếu là bản cắt/biến thể)"
          name="parentId"
          options={{
            "": "Không (đây là bản gốc)",
            ...Object.fromEntries(parents.filter((p) => p.id !== c?.id).map((p) => [p.id, `${p.code} – ${p.title}`])),
          }}
          defaultValue={c?.parentId ?? ""}
        />
      )}
      <Field label="Thể loại" name="genre" placeholder="VD: Phim AI, Vlog, Review, Hướng dẫn" defaultValue={c?.genre ?? ""} />
      <Field label="Chủ đề" name="topic" defaultValue={c?.topic ?? ""} />
      <Field label="Ngày bắt đầu làm" name="startDate" type="date" defaultValue={iso(c?.startDate ?? c?.producedOn)} />
      <Field label="Hạn chót deadline (Dự kiến xuất bản)" name="dueDate" type="date" defaultValue={iso(c?.dueDate ?? c?.plannedPublishOn)} />
      <div className="col-span-full grid gap-2 sm:grid-cols-[1fr_auto] sm:items-end">
        <Field
          label="Link video đã đăng tải (URL YouTube / TikTok / Facebook)"
          name="publishedUrl"
          type="url"
          placeholder="https://youtube.com/watch?v=... hoặc https://tiktok.com/@..."
          defaultValue={c?.publishedUrl ?? ""}
        />
        {c?.publishedUrl && (
          <a
            href={c.publishedUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="btn !py-2 text-xs whitespace-nowrap"
          >
            Mở video <ExternalLink className="w-3.5 h-3.5" />
          </a>
        )}
      </div>
      <Field label="Chi phí sản xuất (VNĐ)" name="productionCost" type="number" min={0} defaultValue={c?.productionCost?.toString() ?? "0"} />
      <div className="hidden sm:block" />
      <Field label="Từ khóa SEO (ngăn cách bằng dấu phẩy)" name="keywords" wide placeholder="ai, quay video, youtube" defaultValue={c?.keywords.join(", ") ?? ""} />
      <Field label="Hashtags (ngăn cách bằng dấu phẩy)" name="hashtags" wide placeholder="#ynkmedia, #youtube, #sangtaonoidung" defaultValue={c?.hashtags.join(", ") ?? ""} />
      <Area label="Mô tả / Tóm tắt nội dung" name="description" defaultValue={c?.description ?? ""} />
    </>
  );
}
