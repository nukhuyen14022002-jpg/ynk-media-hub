import { requireOwner } from "@/lib/auth";
import { getCharacters } from "@/modules/studio";
import CharacterBibleClient from "./characters-client";

export default async function CharacterBiblePage() {
  await requireOwner();
  const initialCharacters = await getCharacters();
  return <CharacterBibleClient initialCharacters={initialCharacters} />;
}
