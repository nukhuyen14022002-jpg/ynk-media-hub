import { apiJson, apiUnauthorized, authenticateApiRequest } from "@/lib/api-auth";
import { isOverdue } from "@/lib/dates";
import { db } from "@/lib/db";

export async function GET(req: Request) {
  const owner = await authenticateApiRequest(req);
  if (!owner) return apiUnauthorized();

  const [channels, projects, contents, tasks, money] = await Promise.all([
    db.channel.findMany({ select: { status: true, followers: true, views: true } }),
    db.project.count(),
    db.content.groupBy({ by: ["stage"], _count: true }),
    db.task.findMany({ select: { status: true, deadline: true } }),
    db.financialTransaction.groupBy({ by: ["type"], _sum: { amount: true } }),
  ]);

  const income = Number(money.find((m) => m.type === "INCOME")?._sum.amount ?? 0);
  const expense = Number(money.find((m) => m.type === "EXPENSE")?._sum.amount ?? 0);

  return apiJson({
    channels: {
      total: channels.length,
      active: channels.filter((c) => c.status === "ACTIVE").length,
      totalFollowers: channels.reduce((s, c) => s + c.followers, 0),
      totalViews: channels.reduce((s, c) => s + c.views, BigInt(0)),
    },
    projects,
    contentsByStage: Object.fromEntries(contents.map((c) => [c.stage, c._count])),
    tasks: {
      total: tasks.length,
      open: tasks.filter((t) => t.status !== "DONE" && t.status !== "PAUSED").length,
      done: tasks.filter((t) => t.status === "DONE").length,
      overdue: tasks.filter(isOverdue).length,
    },
    finance: { income, expense, profit: income - expense },
  });
}
