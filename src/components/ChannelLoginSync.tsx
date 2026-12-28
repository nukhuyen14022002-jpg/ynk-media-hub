"use client";

import { useEffect } from "react";
import type { ChannelRecord } from "@/components/ChannelFlipCard";

/** Tự động đồng bộ danh sách kênh từ DB vào localStorage("ynk-channels") và phát sự kiện cập nhật thẻ lật 3D. */
export default function ChannelLoginSync({ channels }: { channels: ChannelRecord[] }) {
  useEffect(() => {
    try {
      localStorage.setItem("ynk-channels", JSON.stringify(channels));
      window.dispatchEvent(new Event("ynk-channels-updated"));
    } catch {}
  }, [channels]);

  return null;
}
