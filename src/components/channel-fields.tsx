import { Area, Field, Select } from "@/components/ui";
import type { Channel } from "@/generated/prisma/client";
import { iso } from "@/lib/dates";
import { CHANNEL_STATUS, PLATFORM } from "@/lib/labels";

export function ChannelFields({ c }: { c?: Channel }) {
  return (
    <>
      {c && <input type="hidden" name="id" value={c.id} />}
      <Field label="Tên kênh" name="name" required defaultValue={c?.name} />
      <Select label="Nền tảng" name="platform" options={PLATFORM} defaultValue={c?.platform} />
      <Field label="Đường dẫn kênh" name="url" type="url" defaultValue={c?.url ?? ""} />
      <Field label="Ảnh đại diện (đường dẫn)" name="avatarUrl" type="url" defaultValue={c?.avatarUrl ?? ""} />
      <Field label="Chủ đề nội dung" name="topic" defaultValue={c?.topic ?? ""} />
      <Field label="Ngày thành lập" name="foundedOn" type="date" defaultValue={iso(c?.foundedOn)} />
      <Select label="Trạng thái" name="status" options={CHANNEL_STATUS} defaultValue={c?.status} />
      <Area label="Mô tả" name="description" defaultValue={c?.description ?? ""} />
      <Area label="Mục tiêu phát triển" name="goal" defaultValue={c?.goal ?? ""} />
    </>
  );
}
