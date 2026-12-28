import { requireOwner } from "@/lib/auth";
import { getAiCredits } from "@/modules/studio";
import AiCreditsClient from "./ai-credits-client";

export default async function AiCreditsPage() {
  await requireOwner();
  const initialItems = await getAiCredits();
  return <AiCreditsClient initialItems={initialItems} />;
}
