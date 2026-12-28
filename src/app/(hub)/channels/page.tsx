import ChannelsManager, { type ManagedChannelItem } from "@/components/ChannelsManager";
import { requireOwner } from "@/lib/auth";
import { db } from "@/lib/db";
import { PLATFORM } from "@/lib/labels";
import { getHiddenLoginChannelIds } from "@/modules/channels";

export default async function Channels() {
  await requireOwner();
  const [channels, hiddenIds] = await Promise.all([
    db.channel.findMany({ orderBy: { createdAt: "desc" } }),
    getHiddenLoginChannelIds(),
  ]);
  const hidden = new Set(hiddenIds);

  const initialChannels: ManagedChannelItem[] = channels.map((c) => {
    let handle = c.topic || c.name;
    if (c.url) {
      try {
        const u = new URL(c.url);
        const path = u.pathname.replace(/^\/+|\/+$/g, "");
        handle = path ? (path.startsWith("@") ? path : `${u.hostname.replace(/^www\./, "")}/${path}`) : u.hostname.replace(/^www\./, "");
      } catch {}
    }
    return {
      id: c.id,
      platform: c.platform === "OTHER" ? "Website" : PLATFORM[c.platform],
      platformCode: c.platform,
      statusCode: c.status,
      name: c.name,
      handle,
      avatar: c.avatarUrl || "/brand/mark.png",
      link: c.url || "#",
      isPublicOnLogin: !hidden.has(c.id),
      topic: c.topic,
      followers: c.followers,
      views: c.views.toString(),
    };
  });

  return <ChannelsManager initialChannels={initialChannels} />;
}
