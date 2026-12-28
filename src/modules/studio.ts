"use server";
import { revalidatePath } from "next/cache";
import { audit, requireOwner } from "@/lib/auth";
import { db } from "@/lib/db";

export type CharacterItem = {
  id: string;
  name: string;
  series: string;
  avatar: string;
  basePrompt: string;
  seed: string;
  colorLut: string;
};

export type ToolCredit = {
  id: string;
  toolName: string;
  planName: string;
  monthlyCost: number;
  usedCredits: number;
  totalCredits: number;
  renewDate: string;
};

const DEFAULT_CHARACTERS: CharacterItem[] = [
  {
    id: "char-1",
    name: "Mèo Mun (Lữ khách)",
    series: "Cảm động không thoại",
    avatar: "/brand/mark.png",
    basePrompt:
      "cinematic 3d render of a small black cat wearing a tiny red scarf, big amber eyes, soft rain lighting, Pixar inspired, ultra detailed fur, 8k",
    seed: "4829103",
    colorLut: "Teal & Orange Moody",
  },
];

const DEFAULT_CREDITS: ToolCredit[] = [
  {
    id: "c1",
    toolName: "Kling AI",
    planName: "Standard",
    monthlyCost: 250000,
    usedCredits: 420,
    totalCredits: 660,
    renewDate: "2027-01-15",
  },
  {
    id: "c2",
    toolName: "ElevenLabs",
    planName: "Starter",
    monthlyCost: 125000,
    usedCredits: 18000,
    totalCredits: 30000,
    renewDate: "2027-01-20",
  },
];

export async function getCharacters(): Promise<CharacterItem[]> {
  const row = await db.systemSetting.findUnique({ where: { key: "ynk_characters" } });
  if (!row || !Array.isArray(row.value)) return DEFAULT_CHARACTERS;
  return row.value as CharacterItem[];
}

export async function saveCharactersList(items: CharacterItem[]) {
  const owner = await requireOwner();
  await db.systemSetting.upsert({
    where: { key: "ynk_characters" },
    create: { key: "ynk_characters", value: items },
    update: { value: items },
  });
  await audit(owner.id, "UPDATE", "character_bible");
  revalidatePath("/characters");
}

export async function getAiCredits(): Promise<ToolCredit[]> {
  const row = await db.systemSetting.findUnique({ where: { key: "ynk_ai_credits" } });
  if (!row || !Array.isArray(row.value)) return DEFAULT_CREDITS;
  return row.value as ToolCredit[];
}

export async function saveAiCreditsList(items: ToolCredit[]) {
  const owner = await requireOwner();
  await db.systemSetting.upsert({
    where: { key: "ynk_ai_credits" },
    create: { key: "ynk_ai_credits", value: items },
    update: { value: items },
  });
  await audit(owner.id, "UPDATE", "ai_credits");
  revalidatePath("/ai-credits");
}
