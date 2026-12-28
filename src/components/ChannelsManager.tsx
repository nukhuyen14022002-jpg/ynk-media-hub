"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import React, { useEffect, useState, useTransition } from "react";
import { Eye, EyeOff, Plus, Trash2 } from "lucide-react";
import type { ChannelRecord } from "@/components/ChannelFlipCard";
import { Badge, Card, Empty } from "@/components/ui";
import { CHANNEL_STATUS, PLATFORM } from "@/lib/labels";
import { deleteChannelById, saveChannel, setChannelPublicOnLogin } from "@/modules/channels";

export type ManagedChannelItem = ChannelRecord & {
  platformCode: keyof typeof PLATFORM;
  statusCode: keyof typeof CHANNEL_STATUS;
  topic: string | null;
  followers: number;
  views: string;
};

function toLoginRecords(items: ManagedChannelItem[]): ChannelRecord[] {
  return items.map((c) => ({
    id: c.id,
    platform: c.platform,
    name: c.name,
    handle: c.handle,
    avatar: c.avatar,
    link: c.link,
    isPublicOnLogin: c.isPublicOnLogin !== false,
  }));
}

export default function ChannelsManager({ initialChannels }: { initialChannels: ManagedChannelItem[] }) {
  const router = useRouter();
  const [channels, setChannels] = useState<ManagedChannelItem[]>(initialChannels);
  const [error, setError] = useState("");
  const [ok, setOk] = useState("");
  const [pending, startTransition] = useTransition();

  const [form, setForm] = useState({
    name: "",
    platform: "YOUTUBE" as keyof typeof PLATFORM,
    status: "ACTIVE" as keyof typeof CHANNEL_STATUS,
    url: "",
    avatarUrl: "",
    topic: "",
    description: "",
    goal: "",
    foundedOn: "",
  });

  useEffect(() => {
    setChannels(initialChannels);
    try {
      localStorage.setItem("ynk-channels", JSON.stringify(toLoginRecords(initialChannels)));
      window.dispatchEvent(new Event("ynk-channels-updated"));
    } catch {}
  }, [initialChannels]);

  // 1. Hàm lưu chung & báo cho thẻ lật 3D tự cập nhật
  const saveChannels = (nextChannels: ManagedChannelItem[]) => {
    setChannels(nextChannels);
    try {
      localStorage.setItem("ynk-channels", JSON.stringify(toLoginRecords(nextChannels)));
      window.dispatchEvent(new Event("ynk-channels-updated"));
    } catch {}
  };

  // 2. Thêm kênh mới (lưu ngay + đồng bộ PostgreSQL)
  const handleAddChannel = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim()) return;
    setError("");
    setOk("");

    const optimistic: ManagedChannelItem = {
      id: `ch-${Date.now()}`,
      platform: form.platform === "OTHER" ? "Website" : PLATFORM[form.platform],
      platformCode: form.platform,
      statusCode: form.status,
      name: form.name.trim(),
      handle: form.topic.trim() || form.url.trim() || form.name.trim(),
      avatar: form.avatarUrl.trim() || "/brand/mark.png",
      link: form.url.trim() || "#",
      isPublicOnLogin: true,
      topic: form.topic.trim() || null,
      followers: 0,
      views: "0",
    };

    const fd = new FormData();
    fd.set("name", form.name);
    fd.set("platform", form.platform);
    fd.set("status", form.status);
    fd.set("url", form.url);
    fd.set("avatarUrl", form.avatarUrl);
    fd.set("topic", form.topic);
    fd.set("description", form.description);
    fd.set("goal", form.goal);
    fd.set("foundedOn", form.foundedOn);

    startTransition(async () => {
      const res = await saveChannel({}, fd);
      if (res.error) {
        setError(res.error);
        return;
      }
      saveChannels([optimistic, ...channels]);
      setOk(res.ok ?? "Đã thêm kênh mới");
      setForm({
        name: "",
        platform: "YOUTUBE",
        status: "ACTIVE",
        url: "",
        avatarUrl: "",
        topic: "",
        description: "",
        goal: "",
        foundedOn: "",
      });
      router.refresh();
    });
  };

  // 3. Sửa thông tin kênh / bật tắt hiển thị trên trang Đăng nhập
  const handleUpdateChannel = (id: string, patch: Partial<ManagedChannelItem>) => {
    const next = channels.map((ch) => (ch.id === id ? { ...ch, ...patch } : ch));
    saveChannels(next);
    if (typeof patch.isPublicOnLogin === "boolean") {
      startTransition(async () => {
        await setChannelPublicOnLogin(id, patch.isPublicOnLogin!);
        router.refresh();
      });
    }
  };

  // 4. Xóa kênh
  const handleDeleteChannel = (id: string) => {
    if (!confirm("Bạn có chắc muốn xóa kênh này khỏi hệ thống?")) return;
    saveChannels(channels.filter((ch) => ch.id !== id));
    startTransition(async () => {
      await deleteChannelById(id);
      router.refresh();
    });
  };

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-2xl font-bold">Quản lý kênh</h1>
          <p className="text-sm text-muted">
            Thêm, sửa, xóa hoặc bật/tắt hiển thị kênh — thẻ lật 3D ở trang Đăng nhập sẽ tự động cập nhật tức thì.
          </p>
        </div>
        {pending && <span className="text-xs text-muted">Đang đồng bộ…</span>}
      </div>

      <details className="card">
        <summary className="cursor-pointer font-semibold">+ Thêm kênh mới</summary>
        <form onSubmit={handleAddChannel} className="mt-4 grid gap-3 sm:grid-cols-2">
          <label className="label">
            Tên kênh
            <input className="input" required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="VD: YNK Cinema AI" />
          </label>
          <label className="label">
            Nền tảng
            <select className="input" value={form.platform} onChange={(e) => setForm({ ...form, platform: e.target.value as keyof typeof PLATFORM })}>
              {Object.entries(PLATFORM).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
          </label>
          <label className="label">
            Đường dẫn kênh
            <input className="input" type="url" value={form.url} onChange={(e) => setForm({ ...form, url: e.target.value })} placeholder="https://youtube.com/@..." />
          </label>
          <label className="label">
            Ảnh đại diện (URL)
            <input className="input" type="url" value={form.avatarUrl} onChange={(e) => setForm({ ...form, avatarUrl: e.target.value })} placeholder="https://..." />
          </label>
          <label className="label">
            Chủ đề nội dung
            <input className="input" value={form.topic} onChange={(e) => setForm({ ...form, topic: e.target.value })} placeholder="Phim AI, Review, Kiến thức…" />
          </label>
          <label className="label">
            Trạng thái
            <select className="input" value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value as keyof typeof CHANNEL_STATUS })}>
              {Object.entries(CHANNEL_STATUS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
          </label>
          <label className="label">
            Ngày thành lập
            <input className="input" type="date" value={form.foundedOn} onChange={(e) => setForm({ ...form, foundedOn: e.target.value })} />
          </label>
          <label className="label col-span-full">
            Mô tả
            <textarea className="input min-h-16" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
          </label>
          <label className="label col-span-full">
            Mục tiêu phát triển
            <textarea className="input min-h-16" value={form.goal} onChange={(e) => setForm({ ...form, goal: e.target.value })} />
          </label>
          <div className="col-span-full flex flex-wrap items-center gap-3">
            <button type="submit" disabled={pending} className="btn">
              <Plus className="size-4" /> Thêm kênh
            </button>
            {error && <p className="text-sm text-red-500">{error}</p>}
            {ok && <p className="text-sm text-emerald-500">{ok}</p>}
          </div>
        </form>
      </details>

      {!channels.length ? (
        <Empty>Chưa có kênh nào. Bấm “+ Thêm kênh mới” để bắt đầu.</Empty>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {channels.map((c) => {
            const isPublic = c.isPublicOnLogin !== false;
            return (
              <Card key={c.id} className="flex h-full flex-col justify-between gap-3 transition hover:border-[#D4AF37]">
                <Link href={`/channels/${c.id}`} className="block space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-xs text-muted">
                      {PLATFORM[c.platformCode]} · {CHANNEL_STATUS[c.statusCode]}
                    </p>
                    <Badge tone={isPublic ? "success" : "neutral"}>
                      {isPublic ? "Hiện ở Đăng nhập" : "Đang ẩn"}
                    </Badge>
                  </div>
                  <div className="flex items-center gap-3 pt-1">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={c.avatar || "/brand/mark.png"}
                      alt={c.name}
                      className="size-10 shrink-0 rounded-lg border border-line object-contain p-0.5"
                    />
                    <div className="min-w-0">
                      <h2 className="truncate text-lg font-semibold hover:underline">{c.name}</h2>
                      <p className="truncate text-xs text-muted">{c.topic ?? c.handle}</p>
                    </div>
                  </div>
                  <p className="pt-2 text-sm">
                    {c.followers.toLocaleString("vi-VN")} theo dõi · {Number(c.views).toLocaleString("vi-VN")} lượt xem
                  </p>
                </Link>

                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line pt-2.5">
                  <button
                    type="button"
                    onClick={() => handleUpdateChannel(c.id, { isPublicOnLogin: !isPublic })}
                    className="btn-ghost !py-1 text-xs cursor-pointer"
                  >
                    {isPublic ? <><EyeOff className="size-3.5" /> Ẩn ở Đăng nhập</> : <><Eye className="size-3.5" /> Hiện ở Đăng nhập</>}
                  </button>
                  <div className="flex items-center gap-2">
                    <Link href={`/channels/${c.id}`} className="text-xs text-muted hover:underline">
                      Chi tiết →
                    </Link>
                    <button
                      type="button"
                      onClick={() => handleDeleteChannel(c.id)}
                      className="text-xs text-red-500 hover:underline cursor-pointer"
                      title="Xóa kênh"
                    >
                      <Trash2 className="size-4" />
                    </button>
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      )}
    </>
  );
}
