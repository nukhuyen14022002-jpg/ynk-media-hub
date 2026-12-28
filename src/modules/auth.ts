"use server";
import bcrypt from "bcryptjs";
import { timingSafeEqual } from "node:crypto";
import { redirect } from "next/navigation";
import { z } from "zod";
import { audit, createSession, destroySession, requireOwner } from "@/lib/auth";
import { db } from "@/lib/db";
import { parse, required, type State } from "@/lib/forms";

const password = z.string().min(10, "Mật khẩu cần ít nhất 10 ký tự").max(72, "Mật khẩu tối đa 72 ký tự");
const DUMMY = bcrypt.hashSync("khong-ton-tai", 12);

const sameToken = (a: string, b: string) => {
  const x = Buffer.from(a), y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
};

export async function setupOwner(_: State, form: FormData): Promise<State> {
  if (await db.user.count()) return { error: "Tài khoản chủ sở hữu đã tồn tại" };
  const { data, error } = parse(
    z.object({ name: required("Họ tên"), email: z.email("Email không hợp lệ"), password, token: z.string() }),
    form,
  );
  if (!data) return { error };
  const expected = process.env.SETUP_TOKEN;
  if (!expected || !sameToken(data.token, expected)) return { error: "Mã thiết lập không đúng" };
  // Cột singleton UNIQUE bảo đảm chỉ tạo được một tài khoản
  const user = await db.user.create({
    data: { name: data.name, email: data.email.toLowerCase(), passwordHash: await bcrypt.hash(data.password, 12) },
  });
  await createSession(user.id, user.sessionVersion);
  await audit(user.id, "SETUP", "user", user.id);
  redirect("/dashboard");
}

export async function login(_: State, form: FormData): Promise<State> {
  const email = String(form.get("email") ?? "").trim().toLowerCase();
  const pass = String(form.get("password") ?? "");
  const user = await db.user.findUnique({ where: { email } });
  if (user?.lockedUntil && user.lockedUntil > new Date())
    return { error: "Đăng nhập sai quá nhiều lần. Thử lại sau 15 phút." };
  const ok = await bcrypt.compare(pass, user?.passwordHash ?? DUMMY);
  if (!user || !ok) {
    if (user) {
      const u = await db.user.update({ where: { id: user.id }, data: { failedLogins: { increment: 1 } } });
      if (u.failedLogins >= 5)
        await db.user.update({
          where: { id: user.id },
          data: { failedLogins: 0, lockedUntil: new Date(Date.now() + 15 * 60_000) },
        });
      await audit(user.id, "LOGIN_FAILED", "user", user.id);
    }
    return { error: "Email hoặc mật khẩu không đúng" };
  }
  await db.user.update({ where: { id: user.id }, data: { failedLogins: 0, lockedUntil: null } });
  await createSession(user.id, user.sessionVersion);
  await audit(user.id, "LOGIN", "user", user.id);
  redirect("/dashboard");
}

export async function logout() {
  await destroySession();
  redirect("/login");
}

export async function changePassword(_: State, form: FormData): Promise<State> {
  const owner = await requireOwner();
  const { data, error } = parse(z.object({ current: z.string(), next: password }), form);
  if (!data) return { error };
  if (!(await bcrypt.compare(data.current, owner.passwordHash))) return { error: "Mật khẩu hiện tại không đúng" };
  const u = await db.user.update({
    where: { id: owner.id },
    data: { passwordHash: await bcrypt.hash(data.next, 12), sessionVersion: { increment: 1 } },
  });
  await createSession(u.id, u.sessionVersion); // các phiên cũ hết hiệu lực
  await audit(owner.id, "CHANGE_PASSWORD", "user", owner.id);
  return { ok: "Đã đổi mật khẩu" };
}
