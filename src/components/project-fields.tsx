import { Area, Field, Select } from "@/components/ui";
import type { Project } from "@/generated/prisma/client";
import { iso } from "@/lib/dates";
import { PRIORITY, PROJECT_STATUS } from "@/lib/labels";

export function ProjectFields({
  p,
  channels,
  selectedChannelIds = [],
}: {
  p?: Project;
  channels: { id: string; name: string }[];
  selectedChannelIds?: string[];
}) {
  const selected = new Set(selectedChannelIds);
  return (
    <>
      {p && <input type="hidden" name="id" value={p.id} />}
      <Field label="Tên dự án" name="name" required wide defaultValue={p?.name} />
      <Select label="Trạng thái" name="status" options={PROJECT_STATUS} defaultValue={p?.status ?? "PLANNING"} />
      <Select label="Mức ưu tiên" name="priority" options={PRIORITY} defaultValue={p?.priority ?? "MEDIUM"} />
      <Field label="Ngân sách dự kiến (VNĐ)" name="budgetAmount" type="number" min={0} defaultValue={p?.budgetAmount?.toString() ?? ""} />
      <div className="hidden sm:block" />
      <Field label="Ngày bắt đầu" name="startDate" type="date" defaultValue={iso(p?.startDate)} />
      <Field label="Deadline" name="deadline" type="date" defaultValue={iso(p?.deadline)} />
      {channels.length > 0 && (
        <fieldset className="col-span-full space-y-2">
          <legend className="text-sm font-medium">Kênh tham gia dự án</legend>
          <div className="flex flex-wrap gap-2">
            {channels.map((c) => (
              <label key={c.id} className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-line px-3 py-1.5 text-sm hover:border-[#D4AF37]">
                <input type="checkbox" name="channelIds" value={c.id} defaultChecked={selected.has(c.id)} />
                <span>{c.name}</span>
              </label>
            ))}
          </div>
        </fieldset>
      )}
      <Area label="Mục tiêu dự án" name="goal" defaultValue={p?.goal ?? ""} />
      <Area label="Mô tả chi tiết" name="description" defaultValue={p?.description ?? ""} />
      <Area label="Kết quả đạt được / Đánh giá" name="results" defaultValue={p?.results ?? ""} />
    </>
  );
}
