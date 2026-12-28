"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { audit, requireOwner } from "@/lib/auth";
import { decryptSecret, encryptSecret } from "@/lib/crypto";
import { today } from "@/lib/dates";
import { db } from "@/lib/db";
import { csvList, parse, required, type State } from "@/lib/forms";

const refresh = () => revalidatePath("/", "layout");

export async function savePlatformConnection(_: State, form: FormData): Promise<State> {
  const owner = await requireOwner();
  const { data, error } = parse(
    z.object({
      channelId: required("Kênh"),
      externalId: required("ID kênh trên nền tảng (Channel ID / Page ID)", 160),
      accessToken: z.string().trim().max(4000).default(""),
      refreshToken: z.string().trim().max(4000).default(""),
      scopes: csvList().default([]),
    }),
    form,
  );
  if (!data) return { error };

  const existing = await db.channelConnection.findUnique({ where: { channelId: data.channelId } });
  if (!existing && !data.accessToken) {
    return { error: "Vui lòng nhập Access Token hoặc API Key cho kết nối mới" };
  }

  const accessTokenEnc = data.accessToken ? encryptSecret(data.accessToken) : existing!.accessTokenEnc;
  const refreshTokenEnc = data.refreshToken ? encryptSecret(data.refreshToken) : (existing?.refreshTokenEnc ?? null);

  await db.channelConnection.upsert({
    where: { channelId: data.channelId },
    create: {
      channelId: data.channelId,
      externalId: data.externalId,
      accessTokenEnc,
      refreshTokenEnc,
      scopes: data.scopes,
      lastError: null,
    },
    update: {
      externalId: data.externalId,
      accessTokenEnc,
      refreshTokenEnc,
      scopes: data.scopes,
      lastError: null,
    },
  });

  await audit(owner.id, "CONNECT_PLATFORM", "channel", data.channelId);
  refresh();
  return { ok: "Đã lưu thông tin kết nối (token được mã hóa AES-256-GCM)" };
}

export async function disconnectPlatform(form: FormData) {
  const owner = await requireOwner();
  const channelId = String(form.get("channelId"));
  await db.channelConnection.deleteMany({ where: { channelId } });
  await audit(owner.id, "DISCONNECT_PLATFORM", "channel", channelId);
  refresh();
}

async function runSyncForChannel(channelId: string): Promise<{ ok: boolean; message: string }> {
  const channel = await db.channel.findUnique({
    where: { id: channelId },
    include: { connection: true },
  });
  if (!channel || !channel.connection) {
    return { ok: false, message: "Kênh chưa có thông tin kết nối" };
  }

  let token: string;
  try {
    token = decryptSecret(channel.connection.accessTokenEnc);
  } catch {
    return { ok: false, message: "Không giải mã được token (kiểm tra SESSION_SECRET)" };
  }

  try {
    let followers: number | null = null;
    let views: bigint | null = null;
    let source = "api";

    if (channel.platform === "YOUTUBE") {
      source = "youtube_api";
      const isApiKey = token.startsWith("AIza");
      const url = new URL("https://www.googleapis.com/youtube/v3/channels");
      url.searchParams.set("part", "statistics");
      url.searchParams.set("id", channel.connection.externalId);
      if (isApiKey) url.searchParams.set("key", token);

      const res = await fetch(url.toString(), {
        headers: isApiKey ? {} : { Authorization: `Bearer ${token}` },
        cache: "no-store",
      });
      if (!res.ok) throw new Error(`YouTube API lỗi HTTP ${res.status}`);
      const json = (await res.json()) as {
        items?: { statistics?: { subscriberCount?: string; viewCount?: string } }[];
      };
      const stats = json.items?.[0]?.statistics;
      if (!stats) throw new Error("Không tìm thấy kênh YouTube với Channel ID đã nhập");
      followers = Number(stats.subscriberCount ?? 0);
      views = BigInt(stats.viewCount ?? "0");
    } else if (channel.platform === "FACEBOOK") {
      source = "facebook_api";
      const url = `https://graph.facebook.com/v20.0/${encodeURIComponent(channel.connection.externalId)}?fields=followers_count,fan_count&access_token=${encodeURIComponent(token)}`;
      const res = await fetch(url, { cache: "no-store" });
      if (!res.ok) throw new Error(`Facebook Graph API lỗi HTTP ${res.status}`);
      const json = (await res.json()) as { followers_count?: number; fan_count?: number };
      followers = Number(json.followers_count ?? json.fan_count ?? channel.followers);
      views = channel.views;
    } else if (channel.platform === "TIKTOK") {
      source = "tiktok_api";
      const res = await fetch("https://open.tiktokapis.com/v2/user/info/?fields=follower_count,likes_count,video_count", {
        headers: { Authorization: `Bearer ${token}` },
        cache: "no-store",
      });
      if (!res.ok) throw new Error(`TikTok API lỗi HTTP ${res.status}`);
      const json = (await res.json()) as { data?: { user?: { follower_count?: number } } };
      followers = Number(json.data?.user?.follower_count ?? channel.followers);
      views = channel.views;
    } else {
      throw new Error("Nền tảng Khác chưa hỗ trợ đồng bộ tự động");
    }

    const day = today();
    await db.$transaction(async (tx) => {
      await tx.channelMetric.upsert({
        where: { channelId_date: { channelId: channel.id, date: day } },
        create: { channelId: channel.id, date: day, followers: followers!, views: views!, source },
        update: { followers: followers!, views: views!, source },
      });
      await tx.channel.update({
        where: { id: channel.id },
        data: { followers: followers!, views: views! },
      });
      await tx.channelConnection.update({
        where: { channelId: channel.id },
        data: { lastSyncAt: new Date(), lastError: null },
      });
    });

    return { ok: true, message: `Đã đồng bộ ${channel.name}: ${followers.toLocaleString("vi-VN")} theo dõi` };
  } catch (e: unknown) {
    const msg = e instanceof Error ? e.message : "Lỗi kết nối API nền tảng";
    await db.channelConnection.update({
      where: { channelId: channel.id },
      data: { lastError: msg.slice(0, 500) },
    });
    return { ok: false, message: msg };
  }
}

export async function syncChannelConnection(form: FormData) {
  const owner = await requireOwner();
  const channelId = String(form.get("channelId"));
  await runSyncForChannel(channelId);
  await audit(owner.id, "SYNC_PLATFORM", "channel", channelId);
  refresh();
}

export async function syncAllConnections() {
  const owner = await requireOwner();
  const conns = await db.channelConnection.findMany({ select: { channelId: true } });
  for (const c of conns) {
    await runSyncForChannel(c.channelId);
  }
  await audit(owner.id, "SYNC_ALL_PLATFORMS", "channel");
  refresh();
}
