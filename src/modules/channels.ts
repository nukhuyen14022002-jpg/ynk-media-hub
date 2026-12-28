"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import type { ChannelRecord } from "@/components/ChannelFlipCard";
import { audit, requireOwner } from "@/lib/auth";
import { db } from "@/lib/db";
import { date, optional, parse, required, webUrl, type State } from "@/lib/forms";
import { CHANNEL_STATUS, PLATFORM, keys } from "@/lib/labels";

const schema = z.object({
  name: required("Tên kênh"),
  platform: z.enum(keys(PLATFORM)),
  status: z.enum(keys(CHANNEL_STATUS)),
  url: webUrl,
  avatarUrl: webUrl,
  topic: optional(200),
  description: optional(),
  goal: optional(),
  foundedOn: date,
});

export async function getHiddenLoginChannelIds(): Promise<string[]> {
  const row = await db.systemSetting.findUnique({ where: { key: "login_hidden_channels" } });
  return Array.isArray(row?.value) ? (row.value as string[]) : [];
}

function extractHandle(url: string | null, topic: string | null, name: string) {
  if (url) {
    try {
      const u = new URL(url);
      const path = u.pathname.replace(/^\/+|\/+$/g, "");
      if (path) return path.startsWith("@") ? path : `${u.hostname.replace(/^www\./, "")}/${path}`;
      return u.hostname.replace(/^www\./, "");
    } catch {}
  }
  return topic || name;
}

export async function getChannelRecordsForLogin(): Promise<ChannelRecord[]> {
  const [channels, hiddenIds] = await Promise.all([
    db.channel.findMany({ orderBy: { createdAt: "desc" } }),
    getHiddenLoginChannelIds(),
  ]);
  const hidden = new Set(hiddenIds);
  return channels.map((c) => ({
    id: c.id,
    platform: c.platform === "OTHER" ? "Website" : PLATFORM[c.platform],
    name: c.name,
    handle: extractHandle(c.url, c.topic, c.name),
    avatar: c.avatarUrl || "/brand/mark.png",
    link: c.url || "#",
    isPublicOnLogin: !hidden.has(c.id),
  }));
}

export async function toggleChannelPublicOnLogin(form: FormData) {
  const owner = await requireOwner();
  const id = String(form.get("id") ?? "");
  if (!id) return;
  const hidden = new Set(await getHiddenLoginChannelIds());
  if (hidden.has(id)) hidden.delete(id);
  else hidden.add(id);
  await db.systemSetting.upsert({
    where: { key: "login_hidden_channels" },
    create: { key: "login_hidden_channels", value: Array.from(hidden) },
    update: { value: Array.from(hidden) },
  });
  await audit(owner.id, "TOGGLE_LOGIN_VISIBILITY", "channel", id);
  revalidatePath("/", "layout");
}

export async function saveChannel(_: State, form: FormData): Promise<State> {
  const owner = await requireOwner();
  const id = String(form.get("id") ?? "");
  const { data, error } = parse(schema, form);
  if (!data) return { error };
  const row = id ? await db.channel.update({ where: { id }, data }) : await db.channel.create({ data });
  await audit(owner.id, id ? "UPDATE" : "CREATE", "channel", row.id);
  revalidatePath("/", "layout");
  return { ok: id ? "Đã lưu thay đổi" : `Đã thêm kênh ${row.name}` };
}

export async function deleteChannel(form: FormData) {
  const owner = await requireOwner();
  const id = String(form.get("id"));
  await db.channel.delete({ where: { id } });
  const hidden = (await getHiddenLoginChannelIds()).filter((x) => x !== id);
  await db.systemSetting.upsert({
    where: { key: "login_hidden_channels" },
    create: { key: "login_hidden_channels", value: hidden },
    update: { value: hidden },
  });
  await audit(owner.id, "DELETE", "channel", id);
  revalidatePath("/", "layout");
  redirect("/channels");
}

export async function deleteChannelById(id: string) {
  const owner = await requireOwner();
  await db.channel.delete({ where: { id } });
  const hidden = (await getHiddenLoginChannelIds()).filter((x) => x !== id);
  await db.systemSetting.upsert({
    where: { key: "login_hidden_channels" },
    create: { key: "login_hidden_channels", value: hidden },
    update: { value: hidden },
  });
  await audit(owner.id, "DELETE", "channel", id);
  revalidatePath("/", "layout");
}

export async function setChannelPublicOnLogin(id: string, isPublic: boolean) {
  const owner = await requireOwner();
  const hidden = new Set(await getHiddenLoginChannelIds());
  if (isPublic) hidden.delete(id);
  else hidden.add(id);
  await db.systemSetting.upsert({
    where: { key: "login_hidden_channels" },
    create: { key: "login_hidden_channels", value: Array.from(hidden) },
    update: { value: Array.from(hidden) },
  });
  await audit(owner.id, "TOGGLE_LOGIN_VISIBILITY", "channel", id);
  revalidatePath("/", "layout");
}

const count = (label: string) =>
  z.string().regex(/^\d{1,9}$/, `${label} phải là số nguyên không âm (tối đa 9 chữ số)`);

export async function saveMetric(_: State, form: FormData): Promise<State> {
  const owner = await requireOwner();
  const { data, error } = parse(
    z.object({
      channelId: z.string().min(1),
      date: z.iso.date("Chọn ngày ghi số liệu"),
      followers: count("Người theo dõi"),
      views: z.string().regex(/^\d{1,15}$/, "Lượt xem phải là số nguyên không âm"),
    }),
    form,
  );
  if (!data) return { error };
  const channelId = data.channelId;
  const day = new Date(data.date);
  const values = { followers: Number(data.followers), views: BigInt(data.views) };
  await db.$transaction(async (tx) => {
    await tx.channelMetric.upsert({
      where: { channelId_date: { channelId, date: day } },
      create: { channelId, date: day, ...values },
      update: values,
    });
    const latest = await tx.channelMetric.findFirstOrThrow({ where: { channelId }, orderBy: { date: "desc" } });
    await tx.channel.update({ where: { id: channelId }, data: { followers: latest.followers, views: latest.views } });
  });
  await audit(owner.id, "METRIC", "channel", channelId);
  revalidatePath("/", "layout");
  return { ok: "Đã ghi số liệu" };
}
