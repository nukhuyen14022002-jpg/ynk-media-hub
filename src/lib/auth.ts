import "server-only";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { jwtVerify, SignJWT } from "jose";
import { db } from "./db";

const COOKIE = "ynk_session";
const MAX_AGE = 60 * 60 * 12;

function secret() {
  const s = process.env.SESSION_SECRET;
  if (!s || s.length < 32) throw new Error("SESSION_SECRET phải có ít nhất 32 ký tự");
  return new TextEncoder().encode(s);
}

export async function createSession(userId: string, version: number) {
  const token = await new SignJWT({ v: version })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(userId)
    .setIssuedAt()
    .setExpirationTime(`${MAX_AGE}s`)
    .sign(secret());
  (await cookies()).set(COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: MAX_AGE,
  });
}

export async function destroySession() {
  (await cookies()).delete(COOKIE);
}

export async function getOwner() {
  const token = (await cookies()).get(COOKIE)?.value;
  if (!token) return null;
  let claims;
  try {
    claims = (await jwtVerify(token, secret(), { algorithms: ["HS256"] })).payload;
  } catch {
    return null;
  }
  const user = await db.user.findUnique({ where: { id: claims.sub ?? "" } });
  return user && user.sessionVersion === claims.v ? user : null;
}

/** Bắt buộc gọi ở mọi trang và mọi Server Action. */
export async function requireOwner() {
  return (await getOwner()) ?? redirect("/login");
}

export async function audit(userId: string, action: string, entity: string, entityId?: string) {
  await db.auditLog.create({ data: { userId, action, entity, entityId } });
}
