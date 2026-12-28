import { redirect } from "next/navigation";
import { getOwner } from "@/lib/auth";
import { db } from "@/lib/db";
import { getChannelRecordsForLogin } from "@/modules/channels";
import LoginClient from "./login-client";

export const dynamic = "force-dynamic";

export default async function LoginPage() {
  if (!(await db.user.count())) redirect("/setup");
  if (await getOwner()) redirect("/dashboard");
  const initialChannels = await getChannelRecordsForLogin();
  return <LoginClient initialChannels={initialChannels} />;
}
