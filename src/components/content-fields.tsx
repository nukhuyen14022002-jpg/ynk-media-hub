import { Area, Field, Select } from "@/components/ui";
import type { Content } from "@/generated/prisma/client";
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
  channels: { id: string; name: string }[];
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
        options={{ "": "Chưa gắn kênh", ...Object.fromEntries(channels.map((x) => [x.id, x.name])) }}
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
      <Field label="Thể loại" name="genre" placeholder="VD: Vlog, Review, Hướng dẫn, Tin tức" defaultValue={c?.genre ?? ""} />
      <Field label="Chủ đề" name="topic" defaultValue={c?.topic ?? ""} />
      <Field label="Ngày sản xuất" name="producedOn" type="date" defaultValue={iso(c?.producedOn)} />
      <Field label="Ngày dự kiến xuất bản" name="plannedPublishOn" type="date" defaultValue={iso(c?.plannedPublishOn)} />
      <Field label="Chi phí sản xuất (VNĐ)" name="productionCost" type="number" min={0} defaultValue={c?.productionCost?.toString() ?? "0"} />
      <div className="hidden sm:block" />
      <Field label="Từ khóa SEO (ngăn cách bằng dấu phẩy)" name="keywords" wide placeholder="ai, quay video, youtube" defaultValue={c?.keywords.join(", ") ?? ""} />
      <Field label="Hashtags (ngăn cách bằng dấu phẩy)" name="hashtags" wide placeholder="#ynkmedia, #youtube, #sangtaonoidung" defaultValue={c?.hashtags.join(", ") ?? ""} />
      <Area label="Mô tả / Tóm tắt nội dung" name="description" defaultValue={c?.description ?? ""} />
    </>
  );
}
