import { apiJson } from "@/lib/api-auth";
import { db } from "@/lib/db";

export async function GET() {
  try {
    await db.$queryRaw`SELECT 1`;
    return apiJson({ status: "ok", app: "YNK MEDIA HUB", time: new Date().toISOString() });
  } catch {
    return apiJson({ status: "error", error: "Database unavailable" }, 503);
  }
}
