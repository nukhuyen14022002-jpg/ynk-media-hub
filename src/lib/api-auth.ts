import "server-only";
import { timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { getOwner } from "./auth";
import { hashToken } from "./crypto";
import { db } from "./db";

export async function authenticateApiRequest(req: Request) {
  const owner = await getOwner();
  if (owner) return owner;

  const header = req.headers.get("authorization") ?? "";
  const match = header.match(/^Bearer\s+(.+)$/i);
  if (!match) return null;

  const setting = await db.systemSetting.findUnique({ where: { key: "api_token_hash" } });
  const expected = typeof setting?.value === "string" ? setting.value : null;
  if (!expected) return null;

  const actual = hashToken(match[1].trim());
  const a = Buffer.from(actual);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;

  return db.user.findFirst();
}

export function apiJson(data: unknown, status = 200) {
  const serialized = JSON.stringify(data, (_, v) => (typeof v === "bigint" ? v.toString() : v));
  return new NextResponse(serialized, {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8" },
  });
}

export function apiUnauthorized() {
  return apiJson({ error: "Chưa xác thực. Đăng nhập hoặc gửi Bearer API token." }, 401);
}
