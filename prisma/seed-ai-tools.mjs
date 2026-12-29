import "dotenv/config";
import pg from "pg";

const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL });

const DEFAULT_AI_TOOLS = [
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
];

async function main() {
  for (const item of DEFAULT_AI_TOOLS) {
    await pool.query(
      `INSERT INTO "ai_tools" ("id", "category", "name", "url", "pricingType", "description", "isDeleted", "createdAt", "updatedAt")
       VALUES ($1, $2, $3, $4, $5, $6, false, NOW(), NOW())
       ON CONFLICT ("id") DO UPDATE SET
         "category" = EXCLUDED."category",
         "name" = EXCLUDED."name",
         "url" = EXCLUDED."url",
         "pricingType" = EXCLUDED."pricingType",
         "description" = EXCLUDED."description",
         "updatedAt" = NOW()`,
      [item.id, item.category, item.name, item.url, item.pricingType, item.description],
    );
  }

  await pool.query(
    `INSERT INTO "system_settings" ("key", "value", "updatedAt")
     VALUES ('ai_tools_seeded_v1', 'true'::jsonb, NOW())
     ON CONFLICT ("key") DO UPDATE SET "value" = 'true'::jsonb, "updatedAt" = NOW()`,
  );

  console.log(`Đã seed thành công ${DEFAULT_AI_TOOLS.length} công cụ AI mặc định (không trùng lặp).`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await pool.end();
  });
