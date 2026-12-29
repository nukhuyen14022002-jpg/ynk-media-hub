import type { ContentStage } from "@/generated/prisma/client";

export const CONTENT_PROGRESS_STEPS = [
  { step: 1, label: "Ý tưởng", shortLabel: "Ý tưởng", stage: "IDEA" as ContentStage },
  { step: 2, label: "Kịch bản / Prompt", shortLabel: "Kịch bản", stage: "SCRIPT" as ContentStage },
  { step: 3, label: "Tạo ảnh & Video AI", shortLabel: "Ảnh & Video AI", stage: "PRODUCTION" as ContentStage },
  { step: 4, label: "Dựng & Lồng tiếng", shortLabel: "Dựng & VO", stage: "EDITING" as ContentStage },
  { step: 5, label: "Đã xuất bản", shortLabel: "Đã xuất bản", stage: "PUBLISHED" as ContentStage },
] as const;

export function clampStep(step: number): 1 | 2 | 3 | 4 | 5 {
  if (step <= 1) return 1;
  if (step === 2) return 2;
  if (step === 3) return 3;
  if (step === 4) return 4;
  return 5;
}

export function stageToStep(stage: string): 1 | 2 | 3 | 4 | 5 {
  if (stage === "PUBLISHED" || stage === "ANALYSIS") return 5;
  if (stage === "EDITING" || stage === "REVIEW" || stage === "COMPLETED" || stage === "SCHEDULED") return 4;
  if (stage === "PRODUCTION") return 3;
  if (stage === "SCRIPT") return 2;
  return 1;
}

export function stepToStage(step: number): ContentStage {
  const s = clampStep(step);
  return CONTENT_PROGRESS_STEPS[s - 1].stage;
}

export function stepPercent(step: number): number {
  return clampStep(step) * 20;
}

export function getStepMeta(step: number) {
  return CONTENT_PROGRESS_STEPS[clampStep(step) - 1];
}
