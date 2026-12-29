import { apiJson, apiUnauthorized, authenticateApiRequest } from "@/lib/api-auth";
import { db } from "@/lib/db";
import { syncSmartNotifications } from "@/modules/notifications";

export async function GET(req: Request) {
  const owner = await authenticateApiRequest(req);
  if (!owner) return apiUnauthorized();

  const alerts = await syncSmartNotifications();

  const [unreadCount, notifications] = await Promise.all([
    db.notification.count({ where: { readAt: null } }),
    db.notification.findMany({
      orderBy: [{ readAt: "asc" }, { createdAt: "desc" }],
      take: 20,
    }),
  ]);

  return apiJson({ unreadCount, alerts, notifications });
}
