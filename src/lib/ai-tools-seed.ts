import "server-only";
import { db } from "@/lib/db";

export const AI_TOOL_CATEGORIES = [
  "Viết kịch bản & Prompt",
  "Tạo ảnh gốc (Keyframes)",
  "Tạo video chuyển động (AI Video)",
  "Tạo giọng đọc tiếng Việt (VO)",
  "Tạo nhạc nền AI",
  "Cắt ghép, phụ đề & xuất video",
] as const;

export const DEFAULT_AI_TOOLS = [
  {
    id: "seed_ai_tool_script",
    category: "Viết kịch bản & Prompt",
    name: "Gemini / ChatGPT",
    url: "https://gemini.google.com",
    pricingType: "Free",
    description: "Dùng để viết lời thoại, tối ưu prompt tiếng Anh cho ảnh và video.",
  },
  {
    id: "seed_ai_tool_image",
    category: "Tạo ảnh gốc (Keyframes)",
    name: "Microsoft Designer / Bing Image Creator, Leonardo.ai (~150 token/ngày), Google ImageFX",
    url: "https://leonardo.ai",
    pricingType: "Free",
    description: "Tạo bộ ảnh cảnh cinematic độ nét cao.",
  },
  {
    id: "seed_ai_tool_video",
    category: "Tạo video chuyển động (AI Video)",
    name: "Kling AI (free credit hằng ngày), Hailuo AI (MiniMax), Luma Dream Machine",
    url: "https://klingai.com",
    pricingType: "Freemium",
    description: "Đưa ảnh gốc vào để tạo clip 5 giây mượt mà (Image-to-Video).",
  },
  {
    id: "seed_ai_tool_vo",
    category: "Tạo giọng đọc tiếng Việt (VO)",
    name: "CapCut (Text-to-Speech), Vbee, TTSFree",
    url: "https://vbee.vn",
    pricingType: "Free",
    description: "Có sẵn giọng Việt tự nhiên, chèn trực tiếp khi dựng video.",
  },
  {
    id: "seed_ai_tool_music",
    category: "Tạo nhạc nền AI",
    name: "Suno AI (free credit mỗi ngày)",
    url: "https://suno.com",
    pricingType: "Freemium",
    description: "Gõ mô tả nhạc cinematic piano, ambient là có ngay file nhạc gốc.",
  },
  {
    id: "seed_ai_tool_edit",
    category: "Cắt ghép, phụ đề & xuất video",
    name: "CapCut PC, DaVinci Resolve",
    url: "https://www.capcut.com",
    pricingType: "Free",
    description: "Tự động tạo phụ đề tiếng Việt, hiệu ứng chuyển cảnh và xuất 2 tỷ lệ 16:9 & 9:16.",
  },
] as const;

/** Tự động seed 6 công cụ AI mặc định (dùng upsert theo id để không trùng lặp). */
export async function ensureAiToolsSeeded() {
  const flag = await db.systemSetting.findUnique({ where: { key: "ai_tools_seeded_v1" } });
  if (flag) return;

  for (const item of DEFAULT_AI_TOOLS) {
    await db.aiTool.upsert({
      where: { id: item.id },
      create: {
        id: item.id,
        category: item.category,
        name: item.name,
        url: item.url,
        pricingType: item.pricingType,
        description: item.description,
      },
      update: {},
    });
  }

  await db.systemSetting.upsert({
    where: { key: "ai_tools_seeded_v1" },
    create: { key: "ai_tools_seeded_v1", value: true },
    update: { value: true },
  });
}
