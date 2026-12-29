import { PLATFORM } from "./labels";

export type ChannelLabelInput = {
  id: string;
  name: string;
  platform: keyof typeof PLATFORM | string;
  url?: string | null;
};

export function extractChannelHandle(url?: string | null): string {
  if (!url) return "";
  try {
    const u = new URL(url);
    const segments = u.pathname.split("/").map((s) => s.trim()).filter(Boolean);
    if (!segments.length) return "";
    const at = segments.find((s) => s.startsWith("@"));
    if (at) return at;
    const first = segments[0];
    if (first === "channel" || first === "c" || first === "user") {
      return segments[1] ? `@${segments[1]}` : "";
    }
    if (first === "profile.php") return "";
    return first.startsWith("@") ? first : `@${first}`;
  } catch {
    return "";
  }
}

export function formatChannelLabel(c: ChannelLabelInput): string {
  const platformName =
    c.platform in PLATFORM
      ? PLATFORM[c.platform as keyof typeof PLATFORM]
      : c.platform;
  const handle = extractChannelHandle(c.url);
  return handle
    ? `${c.name} — ${platformName} (${handle})`
    : `${c.name} — ${platformName}`;
}

export function channelSelectOptions(
  channels: ChannelLabelInput[],
  emptyLabel: string,
): Record<string, string> {
  return {
    "": emptyLabel,
    ...Object.fromEntries(channels.map((c) => [c.id, formatChannelLabel(c)])),
  };
}
