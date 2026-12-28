import { redirect } from "next/navigation";
import { AuthShell } from "@/components/auth-shell";
import { ActionForm } from "@/components/form";
import { Field } from "@/components/ui";
import { db } from "@/lib/db";
import { setupOwner } from "@/modules/auth";

export const dynamic = "force-dynamic";

export default async function Setup() {
  if (await db.user.count()) redirect("/login");
  return (
    <AuthShell title="Tạo tài khoản chủ sở hữu">
      <ActionForm action={setupOwner} submit="Tạo tài khoản" className="grid gap-3">
        <Field label="Họ tên" name="name" required />
        <Field label="Email" name="email" type="email" required />
        <Field label="Mật khẩu (từ 10 ký tự)" name="password" type="password" minLength={10} required autoComplete="new-password" />
        <Field label="Mã thiết lập (SETUP_TOKEN trong .env)" name="token" type="password" required />
      </ActionForm>
    </AuthShell>
  );
}
