"use client";

import React, { useState, useRef, useEffect, useCallback } from "react";
import { motion } from "framer-motion";
import {
  Sparkles,
  ExternalLink,
  Globe,
  RotateCw,
  LayoutGrid,
} from "lucide-react";

const YouTubeIcon = ({ className }: { className?: string }) => (
  <svg className={className} viewBox="0 0 24 24" fill="currentColor">
    <path d="M23.5 6.19a3.02 3.02 0 0 0-2.12-2.14C19.5 3.5 12 3.5 12 3.5s-7.5 0-9.38.55A3.02 3.02 0 0 0 .5 6.19 31.6 31.6 0 0 0 0 12a31.6 31.6 0 0 0 .5 5.81 3.02 3.02 0 0 0 2.12 2.14c1.88.55 9.38.55 9.38.55s7.5 0 9.38-.55a3.02 3.02 0 0 0 2.12-2.14A31.6 31.6 0 0 0 24 12a31.6 31.6 0 0 0-.5-5.81ZM9.55 15.57V8.43L15.82 12l-6.27 3.57Z" />
  </svg>
);

const FacebookIcon = ({ className }: { className?: string }) => (
  <svg className={className} viewBox="0 0 24 24" fill="currentColor">
    <path d="M13.5 21v-8.2h2.76l.41-3.2H13.5V7.55c0-.93.26-1.56 1.59-1.56h1.7V3.13A22.7 22.7 0 0 0 14.31 3c-2.45 0-4.13 1.5-4.13 4.24v2.36H7.4v3.2h2.78V21h3.32Z" />
  </svg>
);

const TikTokIcon = ({ className }: { className?: string }) => (
  <svg className={className} viewBox="0 0 24 24" fill="currentColor">
    <path d="M19.59 6.69a4.83 4.83 0 0 1-3.77-4.25V2h-3.45v13.67a2.89 2.89 0 0 1-2.88 2.5 2.89 2.89 0 0 1-2.89-2.89 2.89 2.89 0 0 1 2.89-2.89c.28 0 .54.04.79.1V9.01a6.27 6.27 0 0 0-.79-.05 6.34 6.34 0 0 0-6.34 6.34 6.34 6.34 0 0 0 6.34 6.34 6.34 6.34 0 0 0 6.33-6.34V8.69a8.18 8.18 0 0 0 4.78 1.52V6.75a4.85 4.85 0 0 1-1.01-.06z" />
  </svg>
);

export type ChannelRecord = {
  id: string;
  platform: "YouTube" | "Facebook" | "TikTok" | "Website" | string;
  name: string;
  handle: string;
  avatar?: string;
  link: string;
  isPublicOnLogin?: boolean;
};

// Tự động gán màu & icon theo nền tảng
function getPlatformMeta(platform: string) {
  const key = (platform || "").toLowerCase();
  if (key.includes("youtube")) return { color: "#EF4444", icon: YouTubeIcon };
  if (key.includes("facebook")) return { color: "#3B82F6", icon: FacebookIcon };
  if (key.includes("tiktok")) return { color: "#EC4899", icon: TikTokIcon };
  return { color: "#06B6D4", icon: Globe };
}

// Dữ liệu dự phòng nếu database & localStorage chưa có kênh nào
const FALLBACK_CHANNELS: ChannelRecord[] = [
  {
    id: "default-yt",
    platform: "YouTube",
    name: "YNK Cinema AI",
    handle: "@ynkcinema",
    avatar: "/brand/mark.png",
    link: "https://youtube.com",
    isPublicOnLogin: true,
  },
];

interface Props {
  typedText: string;
  initialChannels?: ChannelRecord[];
}

export default function ChannelFlipCard({ typedText, initialChannels }: Props) {
  const serverVisible = (initialChannels ?? []).filter((c) => c.isPublicOnLogin !== false);
  const baseList = serverVisible.length > 0 ? serverVisible : FALLBACK_CHANNELS;

  const [channels, setChannels] = useState<ChannelRecord[]>(baseList);
  const [mode, setMode] = useState<"front" | "single" | "all">("front");
  const [channelIndex, setChannelIndex] = useState(0);
  const [tilt, setTilt] = useState({ rotateX: 0, rotateY: 0 });
  const clickTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Hàm đọc kênh động từ database hoặc localStorage (chỉ lấy kênh bật Hiển thị trên trang Đăng nhập)
  const loadChannels = useCallback(() => {
    try {
      const raw = localStorage.getItem("ynk-channels");
      if (raw) {
        const parsed: ChannelRecord[] = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          const visible = parsed.filter((c) => c.isPublicOnLogin !== false);
          if (visible.length > 0) {
            setChannels(visible);
            setChannelIndex((prev) => (prev >= visible.length ? 0 : prev));
            return;
          }
        }
      }
      setChannels(serverVisible.length > 0 ? serverVisible : FALLBACK_CHANNELS);
    } catch {
      setChannels(serverVisible.length > 0 ? serverVisible : FALLBACK_CHANNELS);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialChannels]);

  useEffect(() => {
    if (serverVisible.length > 0) {
      setChannels(serverVisible);
    } else {
      loadChannels();
    }
    const onStorage = (e: StorageEvent) => {
      if (e.key === "ynk-channels") loadChannels();
    };
    const onCustomUpdate = () => loadChannels();
    window.addEventListener("storage", onStorage);
    window.addEventListener("ynk-channels-updated", onCustomUpdate);
    return () => {
      if (clickTimer.current) clearTimeout(clickTimer.current);
      window.removeEventListener("storage", onStorage);
      window.removeEventListener("ynk-channels-updated", onCustomUpdate);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loadChannels]);

  const handleCardClick = () => {
    if (clickTimer.current) return;
    clickTimer.current = setTimeout(() => {
      clickTimer.current = null;
      if (mode === "front") {
        setMode("single");
        setChannelIndex(0);
      } else if (mode === "single") {
        const nextIndex = channelIndex + 1;
        if (nextIndex >= channels.length) {
          setMode("front");
        } else {
          setChannelIndex(nextIndex);
        }
      } else {
        setMode("front");
      }
    }, 240);
  };

  const handleCardDoubleClick = () => {
    if (clickTimer.current) {
      clearTimeout(clickTimer.current);
      clickTimer.current = null;
    }
    setMode((prev) => (prev === "all" ? "front" : "all"));
  };

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = (e.clientX - rect.left) / rect.width - 0.5;
    const y = (e.clientY - rect.top) / rect.height - 0.5;
    setTilt({ rotateX: -y * 12, rotateY: x * 12 });
  };

  const handleMouseLeave = () => {
    setTilt({ rotateX: 0, rotateY: 0 });
  };

  const safeIndex = Math.min(channelIndex, Math.max(0, channels.length - 1));
  const currentChannel = channels[safeIndex];
  const { color: currentColor, icon: CurrentIcon } = getPlatformMeta(
    currentChannel?.platform || ""
  );
  const isFlipped = mode !== "front";

  return (
    <div
      className="flip-perspective w-full max-w-xl mx-auto lg:mx-0 select-none"
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
    >
      <motion.div
        animate={{ rotateX: tilt.rotateX, rotateY: tilt.rotateY }}
        transition={{ type: "spring", stiffness: 180, damping: 18 }}
        style={{ transformStyle: "preserve-3d" }}
      >
        <div
          className={`flip-card-inner cursor-pointer ${isFlipped ? "is-flipped" : ""}`}
          onClick={handleCardClick}
          onDoubleClick={handleCardDoubleClick}
          title="Bấm 1 lần để lật xem từng kênh • Bấm 2 lần để xem tất cả kênh"
        >
          {/* ================= MẶT TRƯỚC ================= */}
          <div
            className="flip-face p-7 sm:p-8 rounded-3xl border backdrop-blur-md w-full min-h-[270px] flex flex-col justify-between"
            style={{
              backgroundColor: "rgba(255,255,255,0.03)",
              borderColor: "var(--border-color)",
              boxShadow: "var(--card-shadow)",
            }}
          >
            <div>
              <div className="flex items-center justify-center lg:justify-start gap-4">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src="/brand/mark.png"
                  alt="YNK Logo"
                  className="w-16 h-16 sm:w-20 sm:h-20 object-contain drop-shadow-[0_0_20px_rgba(236,72,153,0.4)]"
                />
                <div className="text-left">
                  <h2 className="text-2xl sm:text-3xl font-extrabold tracking-wider">
                    YNK
                  </h2>
                  <p
                    className="text-xs font-semibold tracking-[0.3em] uppercase"
                    style={{ color: "var(--accent-secondary)" }}
                  >
                    MEDIA HUB
                  </p>
                </div>
              </div>

              <div className="mt-5 text-center lg:text-left">
                <span
                  className="inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-1 rounded-full mb-3"
                  style={{
                    backgroundColor: "var(--accent-primary)",
                    color: "var(--accent-text)",
                  }}
                >
                  <Sparkles className="w-3.5 h-3.5" /> Studio Phim AI Đa Nền Tảng
                </span>

                <p className="text-base sm:text-lg xl:text-[21px] font-bold leading-snug whitespace-nowrap min-h-[2rem]">
                  {typedText}
                  <span className="animate-pulse ml-0.5">|</span>
                </p>

                <p className="mt-2.5 text-sm" style={{ color: "var(--text-muted)" }}>
                  Quản lý tập trung TikTok, YouTube, Facebook, kịch bản phân cảnh AI,
                  lịch xuất bản và dòng tiền trên một bảng điều khiển duy nhất.
                </p>
              </div>
            </div>

            <div
              className="mt-4 pt-3 border-t flex items-center justify-between text-[11px]"
              style={{
                borderColor: "var(--border-color)",
                color: "var(--text-muted)",
              }}
            >
              <span className="flex items-center gap-1.5">
                <RotateCw className="w-3.5 h-3.5" /> Bấm 1 lần: Xem từng kênh ({channels.length})
              </span>
              <span className="flex items-center gap-1.5">
                <LayoutGrid className="w-3.5 h-3.5" /> Bấm 2 lần: Tất cả kênh
              </span>
            </div>
          </div>

          {/* ================= MẶT SAU ================= */}
          <div
            className="flip-face flip-face-back absolute inset-0 p-6 sm:p-7 rounded-3xl border backdrop-blur-md flex flex-col justify-between overflow-hidden"
            style={{
              backgroundColor: "var(--bg-card)",
              borderColor: "var(--border-color)",
              boxShadow: "var(--card-shadow)",
            }}
          >
            {mode === "single" ? (
              <>
                <div className="flex items-center justify-between">
                  <span
                    className="inline-flex items-center gap-2 text-xs font-bold px-3 py-1 rounded-full text-white"
                    style={{ backgroundColor: currentColor }}
                  >
                    <CurrentIcon className="w-3.5 h-3.5" />
                    {currentChannel.platform}
                  </span>
                  <span className="text-xs" style={{ color: "var(--text-muted)" }}>
                    {safeIndex + 1} / {channels.length}
                  </span>
                </div>

                <div className="flex items-center gap-4 my-auto">
                  <div
                    className="w-20 h-20 rounded-2xl p-1 border-2 shrink-0 overflow-hidden"
                    style={{ borderColor: currentColor }}
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={currentChannel.avatar || "/brand/mark.png"}
                      alt={currentChannel.name}
                      className="w-full h-full object-contain rounded-xl"
                    />
                  </div>
                  <div className="min-w-0 text-left">
                    <h3 className="text-xl font-extrabold truncate">
                      {currentChannel.name}
                    </h3>
                    <p
                      className="text-sm truncate mb-2"
                      style={{ color: "var(--text-muted)" }}
                    >
                      {currentChannel.handle}
                    </p>
                    <a
                      href={currentChannel.link}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={(e) => e.stopPropagation()}
                      className="inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-lg text-white transition hover:opacity-90"
                      style={{ backgroundColor: currentColor }}
                    >
                      Mở kênh <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  </div>
                </div>

                <p
                  className="text-[11px] text-center"
                  style={{ color: "var(--text-muted)" }}
                >
                  Bấm 1 lần để qua kênh tiếp theo • Bấm 2 lần để xem tất cả
                </p>
              </>
            ) : (
              <>
                <div className="flex items-center justify-between mb-2">
                  <h4 className="text-sm font-bold flex items-center gap-2">
                    <LayoutGrid
                      className="w-4 h-4"
                      style={{ color: "var(--accent-primary)" }}
                    />
                    Hệ sinh thái kênh YNK Media ({channels.length})
                  </h4>
                  <span className="text-[11px]" style={{ color: "var(--text-muted)" }}>
                    Bấm để quay lại
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-2.5 overflow-y-auto pr-1 my-auto max-h-[195px]">
                  {channels.map((ch) => {
                    const { color, icon: Icon } = getPlatformMeta(ch.platform);
                    return (
                      <a
                        key={ch.id}
                        href={ch.link}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={(e) => e.stopPropagation()}
                        className="flex items-center gap-2.5 p-2.5 rounded-xl border transition hover:scale-[1.02]"
                        style={{
                          borderColor: "var(--border-color)",
                          backgroundColor: "rgba(255,255,255,0.03)",
                        }}
                      >
                        <div
                          className="relative w-10 h-10 rounded-lg overflow-hidden border shrink-0"
                          style={{ borderColor: color }}
                        >
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={ch.avatar || "/brand/mark.png"}
                            alt={ch.name}
                            className="w-full h-full object-contain"
                          />
                          <span
                            className="absolute bottom-0 right-0 p-0.5 rounded-tl-md text-white"
                            style={{ backgroundColor: color }}
                          >
                            <Icon className="w-2.5 h-2.5" />
                          </span>
                        </div>
                        <div className="min-w-0 text-left">
                          <p className="text-xs font-bold truncate">{ch.name}</p>
                          <p
                            className="text-[10px] truncate"
                            style={{ color: "var(--text-muted)" }}
                          >
                            {ch.platform}
                          </p>
                        </div>
                      </a>
                    );
                  })}
                </div>
              </>
            )}
          </div>
        </div>
      </motion.div>
    </div>
  );
}
