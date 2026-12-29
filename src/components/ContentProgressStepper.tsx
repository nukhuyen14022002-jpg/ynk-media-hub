"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, Check } from "lucide-react";
import { CONTENT_PROGRESS_STEPS, clampStep, stepPercent } from "@/lib/content-steps";

export default function ContentProgressStepper({
  contentId,
  initialStep,
  compact = false,
}: {
  contentId: string;
  initialStep: number;
  compact?: boolean;
}) {
  const router = useRouter();
  const [step, setStep] = useState<1 | 2 | 3 | 4 | 5>(clampStep(initialStep));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const pct = stepPercent(step);

  const updateStep = async (nextStep: 1 | 2 | 3 | 4 | 5) => {
    if (saving || nextStep === step) return;
    const prev = step;
    setStep(nextStep);
    setSaving(true);
    setError("");
    try {
      const res = await fetch(`/api/contents/${contentId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ currentStep: nextStep }),
      });
      if (!res.ok) {
        setStep(prev);
        const j = await res.json().catch(() => null);
        setError(j?.error ?? "Không cập nhật được bước");
      } else {
        router.refresh();
      }
    } catch {
      setStep(prev);
      setError("Mất kết nối máy chủ");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="space-y-2.5"
      onClick={(e) => e.stopPropagation()}
    >
      {/* Thanh % tiến độ */}
      <div className="flex items-center justify-between gap-2 text-xs">
        <span className="font-medium text-muted">
          Tiến độ sản xuất (Bước {step}/5: <strong className="text-fg">{CONTENT_PROGRESS_STEPS[step - 1].label}</strong>)
        </span>
        <span
          className="font-bold"
          style={{ color: step === 5 ? "#10B981" : "var(--accent-primary)" }}
        >
          {pct}%
        </span>
      </div>

      <div className="h-2 w-full overflow-hidden rounded-full bg-white/10">
        <div
          className="h-full rounded-full transition-all duration-300"
          style={{
            width: `${pct}%`,
            backgroundColor: step === 5 ? "#10B981" : "var(--accent-primary)",
          }}
        />
      </div>

      {/* 5 bước bấm trực tiếp */}
      <div className={`grid gap-1.5 ${compact ? "grid-cols-5" : "grid-cols-2 sm:grid-cols-5"}`}>
        {CONTENT_PROGRESS_STEPS.map((s) => {
          const isCurrent = s.step === step;
          const isDone = s.step < step || (step === 5 && s.step === 5);
          return (
            <button
              key={s.step}
              type="button"
              disabled={saving}
              onClick={() => updateStep(s.step)}
              title={`Chuyển sang bước ${s.step}: ${s.label}`}
              className={`rounded-lg border px-2 py-1.5 text-left transition cursor-pointer disabled:opacity-60 ${
                compact ? "text-[10px]" : "text-xs"
              }`}
              style={
                isCurrent
                  ? {
                      backgroundColor: "var(--accent-primary)",
                      borderColor: "var(--accent-primary)",
                      color: "var(--accent-text)",
                      fontWeight: 700,
                    }
                  : isDone
                    ? {
                        backgroundColor: "rgba(16, 185, 129, 0.14)",
                        borderColor: "rgba(16, 185, 129, 0.45)",
                        color: "#34D399",
                        fontWeight: 600,
                      }
                    : {
                        borderColor: "var(--border-color)",
                        color: "var(--text-muted)",
                      }
              }
            >
              <span className="flex items-center gap-1 truncate">
                {isDone && !isCurrent ? (
                  <Check className="w-3 h-3 shrink-0" />
                ) : (
                  <span className="shrink-0 font-bold">{s.step}.</span>
                )}
                <span className="truncate">{compact ? s.shortLabel : s.label}</span>
              </span>
            </button>
          );
        })}
      </div>

      {/* Nút hoàn thành bước tiếp theo */}
      <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
        {step < 5 ? (
          <button
            type="button"
            disabled={saving}
            onClick={() => updateStep(clampStep(step + 1))}
            className="inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition hover:brightness-110 disabled:opacity-60 cursor-pointer"
            style={{
              backgroundColor: "var(--accent-primary)",
              color: "var(--accent-text)",
            }}
          >
            {saving ? "Đang cập nhật…" : (
              <>
                Hoàn thành bước tiếp theo <ArrowRight className="w-3.5 h-3.5" />
              </>
            )}
          </button>
        ) : (
          <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-400">
            <Check className="w-3.5 h-3.5" /> Đã hoàn thành xuất bản (100%)
          </span>
        )}
        {error && <span className="text-xs text-red-400">{error}</span>}
      </div>
    </div>
  );
}
