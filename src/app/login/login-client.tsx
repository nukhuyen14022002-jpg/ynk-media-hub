"use client";

import React, { startTransition, useActionState, useEffect, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Eye, EyeOff, ArrowRight } from "lucide-react";
import ChannelFlipCard, { type ChannelRecord } from "@/components/ChannelFlipCard";
import MoodThemePicker from "@/components/MoodThemePicker";
import type { State } from "@/lib/forms";
import { login } from "@/modules/auth";

const FULL_SLOGAN = "Kiến tạo nội dung — Dẫn lối thành công";

export default function LoginClient({ initialChannels }: { initialChannels?: ChannelRecord[] }) {
  const [showSplash, setShowSplash] = useState(true);
  const [typedText, setTypedText] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPass, setShowPass] = useState(false);
  const [state, runLogin, pending] = useActionState(login, {} as State);

  // Splash Intro 1.8 giây khi mới vào trang
  useEffect(() => {
    const timer = setTimeout(() => setShowSplash(false), 1800);
    return () => clearTimeout(timer);
  }, []);

  // Hiệu ứng gõ chữ slogan
  useEffect(() => {
    if (showSplash) return;
    let i = 0;
    const interval = setInterval(() => {
      setTypedText(FULL_SLOGAN.slice(0, i + 1));
      i++;
      if (i >= FULL_SLOGAN.length) clearInterval(interval);
    }, 45);
    return () => clearInterval(interval);
  }, [showSplash]);

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const fd = new FormData();
    fd.set("email", email);
    fd.set("password", password);
    startTransition(() => runLogin(fd));
  };

  return (
    <div
      className="relative min-h-screen w-full overflow-hidden flex items-center justify-center p-4"
      style={{ backgroundColor: "var(--bg-main)", color: "var(--text-main)" }}
    >
      {/* Nút đổi bảng màu ở góc phải trên */}
      <div className="fixed top-5 right-5 z-40">
        <MoodThemePicker />
      </div>

      {/* MÀN HÌNH INTRO (LOGO + CHỮ CHẠY KHI MỚI MỞ TRANG) */}
      <AnimatePresence>
        {showSplash && (
          <motion.div
            initial={{ opacity: 1 }}
            exit={{ opacity: 0, scale: 1.06 }}
            transition={{ duration: 0.6, ease: "easeInOut" }}
            className="fixed inset-0 z-50 flex flex-col items-center justify-center"
            style={{ backgroundColor: "var(--bg-main)" }}
          >
            <motion.img
              src="/brand/mark.png"
              alt="YNK Media Hub"
              initial={{ scale: 0.6, opacity: 0, rotate: -8 }}
              animate={{ scale: 1, opacity: 1, rotate: 0 }}
              transition={{ duration: 0.8, ease: "easeOut" }}
              className="w-28 h-28 object-contain drop-shadow-[0_0_25px_rgba(236,72,153,0.45)]"
            />
            <motion.h1
              initial={{ y: 20, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              transition={{ delay: 0.35, duration: 0.6 }}
              className="mt-4 text-3xl font-extrabold tracking-[0.25em]"
            >
              YNK MEDIA HUB
            </motion.h1>
            <motion.div
              initial={{ width: 0 }}
              animate={{ width: "160px" }}
              transition={{ delay: 0.6, duration: 0.9 }}
              className="h-1 mt-4 rounded-full"
              style={{
                background:
                  "linear-gradient(90deg, var(--accent-primary), var(--accent-secondary))",
              }}
            />
          </motion.div>
        )}
      </AnimatePresence>

      {/* CHỮ CHẠY NỀN (KINETIC MARQUEE) */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden opacity-[0.04] flex flex-col justify-between py-12 select-none">
        <div className="animate-marquee-left text-7xl font-black tracking-widest uppercase">
          <span>TIKTOK • YOUTUBE • FACEBOOK • AI CINEMA • STORYTELLING •&nbsp;</span>
          <span>TIKTOK • YOUTUBE • FACEBOOK • AI CINEMA • STORYTELLING •&nbsp;</span>
        </div>
        <div className="animate-marquee-right text-7xl font-black tracking-widest uppercase">
          <span>YNK MEDIA HUB • OPERATIONS SUITE • 2026–2027 •&nbsp;</span>
          <span>YNK MEDIA HUB • OPERATIONS SUITE • 2026–2027 •&nbsp;</span>
        </div>
      </div>

      {/* ÁNH SÁNG NỀN MỜ */}
      <div
        className="pointer-events-none fixed -top-32 -left-32 w-96 h-96 rounded-full blur-[120px] opacity-25"
        style={{ backgroundColor: "var(--accent-secondary)" }}
      />
      <div
        className="pointer-events-none fixed -bottom-32 -right-32 w-96 h-96 rounded-full blur-[120px] opacity-25"
        style={{ backgroundColor: "var(--accent-primary)" }}
      />

      {/* BỐ CỤC CHIA ĐÔI MÀN HÌNH (SPLIT SCREEN) */}
      <div className="relative z-10 w-full max-w-5xl grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
        {/* CỘT TRÁI: THẺ 3D LẬT KÊNH */}
        <div className="lg:col-span-7">
          <ChannelFlipCard typedText={typedText} initialChannels={initialChannels} />
        </div>

        {/* CỘT PHẢI: FORM ĐĂNG NHẬP KÍNH MỜ */}
        <motion.div
          initial={{ opacity: 0, y: 24 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.2, duration: 0.6 }}
          className="lg:col-span-5 p-8 rounded-3xl border backdrop-blur-xl"
          style={{
            backgroundColor: "var(--bg-card)",
            borderColor: "var(--border-color)",
            boxShadow: "var(--card-shadow)",
          }}
        >
          <h3 className="text-2xl font-bold mb-1">Đăng nhập chủ sở hữu</h3>
          <p className="text-sm mb-6" style={{ color: "var(--text-muted)" }}>
            Truy cập không gian điều hành YNK Media Hub
          </p>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-sm font-medium mb-1.5">Email</label>
              <input
                type="email"
                name="email"
                autoComplete="username"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="admin@ynkmedia.vn"
                className="w-full px-4 py-3 rounded-xl border bg-transparent outline-none focus:ring-2 transition"
                style={{ borderColor: "var(--border-color)" }}
              />
            </div>

            <div>
              <label className="block text-sm font-medium mb-1.5">Mật khẩu</label>
              <div className="relative">
                <input
                  type={showPass ? "text" : "password"}
                  name="password"
                  autoComplete="current-password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full px-4 py-3 pr-11 rounded-xl border bg-transparent outline-none focus:ring-2 transition"
                  style={{ borderColor: "var(--border-color)" }}
                />
                <button
                  type="button"
                  onClick={() => setShowPass(!showPass)}
                  aria-label={showPass ? "Ẩn mật khẩu" : "Hiện mật khẩu"}
                  className="absolute right-3 top-1/2 -translate-y-1/2 opacity-70 hover:opacity-100 cursor-pointer"
                >
                  {showPass ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                </button>
              </div>
            </div>

            {state.error && (
              <p role="alert" className="text-sm font-medium text-red-500">
                {state.error}
              </p>
            )}

            <button
              type="submit"
              disabled={pending}
              className="w-full mt-2 py-3 rounded-xl font-bold flex items-center justify-center gap-2 transition hover:scale-[1.01] active:scale-[0.99] disabled:opacity-60 cursor-pointer"
              style={{
                backgroundColor: "var(--accent-primary)",
                color: "var(--accent-text)",
              }}
            >
              {pending ? "Đang đăng nhập…" : <>Đăng nhập <ArrowRight className="w-4 h-4" /></>}
            </button>
          </form>
        </motion.div>
      </div>
    </div>
  );
}
