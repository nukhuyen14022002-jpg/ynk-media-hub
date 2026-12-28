import path from "node:path";
import { NextResponse } from "next/server";
import { apiUnauthorized, authenticateApiRequest } from "@/lib/api-auth";
import { mimeFromName, readStoredFile } from "@/lib/storage";

export async function GET(req: Request, ctx: { params: Promise<{ key: string[] }> }) {
  const owner = await authenticateApiRequest(req);
  if (!owner) return apiUnauthorized();

  const { key } = await ctx.params;
  const storageKey = key.join("/");
  try {
    const buf = await readStoredFile(storageKey);
    const fileName = path.basename(storageKey);
    const url = new URL(req.url);
    const download = url.searchParams.get("download") === "1";
    return new NextResponse(buf, {
      status: 200,
      headers: {
        "Content-Type": mimeFromName(fileName),
        "Content-Disposition": `${download ? "attachment" : "inline"}; filename*=UTF-8''${encodeURIComponent(fileName)}`,
        "Cache-Control": "private, max-age=3600",
      },
    });
  } catch {
    return NextResponse.json({ error: "Không tìm thấy tệp" }, { status: 404 });
  }
}
