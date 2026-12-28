/** Cột DATE được lưu ở 00:00 UTC; "hôm nay" tính theo giờ Việt Nam. */
export const todayISO = () =>
  new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Ho_Chi_Minh" }).format(new Date());
export const today = () => new Date(todayISO());
export const addDays = (d: Date, n: number) => new Date(d.getTime() + n * 86_400_000);
export const iso = (d: Date | null | undefined) => (d ? d.toISOString().slice(0, 10) : "");
export const vn = (d: Date | null | undefined) => (d ? iso(d).split("-").reverse().join("/") : "—");

export function vnDateTime(d: Date | null | undefined) {
  if (!d) return "—";
  return d.toLocaleString("vi-VN", {
    timeZone: "Asia/Ho_Chi_Minh",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function isoDateTimeLocal(d: Date | null | undefined) {
  if (!d) return "";
  const parts = new Intl.DateTimeFormat("sv-SE", {
    timeZone: "Asia/Ho_Chi_Minh",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  }).formatToParts(d);
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? "00";
  return `${get("year")}-${get("month")}-${get("day")}T${get("hour")}:${get("minute")}`;
}

export function nextOccurrence(d: Date, rule: "DAILY" | "WEEKLY" | "MONTHLY") {
  if (rule === "DAILY") return addDays(d, 1);
  if (rule === "WEEKLY") return addDays(d, 7);
  const y = d.getUTCFullYear(), m = d.getUTCMonth() + 1;
  const last = new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
  return new Date(Date.UTC(y, m, Math.min(d.getUTCDate(), last)));
}

export const isOverdue = (t: { deadline: Date | null; status: string }) =>
  !!t.deadline && t.deadline < today() && t.status !== "DONE" && t.status !== "PAUSED";

export function monthBounds(ym?: string) {
  const fallback = todayISO().slice(0, 7);
  const valid = ym && /^\d{4}-\d{2}$/.test(ym) ? ym : fallback;
  const [y, m] = valid.split("-").map(Number);
  const start = new Date(Date.UTC(y, m - 1, 1));
  const end = new Date(Date.UTC(y, m, 0));
  const prevDate = new Date(Date.UTC(y, m - 2, 1));
  const nextDate = new Date(Date.UTC(y, m, 1));
  const fmt = (d: Date) => `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
  return {
    ym: valid,
    year: y,
    month: m,
    start,
    end,
    daysInMonth: end.getUTCDate(),
    prevYm: fmt(prevDate),
    nextYm: fmt(nextDate),
  };
}
