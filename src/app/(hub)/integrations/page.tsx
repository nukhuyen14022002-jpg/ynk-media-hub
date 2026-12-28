import Link from "next/link";
import { ActionForm, ConfirmButton } from "@/components/form";
import { Badge, Card, Empty, Field, Select } from "@/components/ui";
import { requireOwner } from "@/lib/auth";
import { vnDateTime } from "@/lib/dates";
import { db } from "@/lib/db";
import { PLATFORM } from "@/lib/labels";
import { disconnectPlatform, savePlatformConnection, syncAllConnections, syncChannelConnection } from "@/modules/integrations";

export default async function IntegrationsPage() {
  await requireOwner();
  const channels = await db.channel.findMany({
    include: { connection: true },
    orderBy: { name: "asc" },
  });

  const connectedCount = channels.filter((c) => c.connection).length;

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-2xl font-bold">Kết nối nền tảng (YouTube / TikTok / Facebook)</h1>
          <p className="text-sm text-muted">
            Đã kết nối {connectedCount}/{channels.length} kênh · Token được mã hóa AES-256-GCM trong database.
          </p>
        </div>
        {connectedCount > 0 && (
          <form action={syncAllConnections}>
            <button className="btn">🔄 Đồng bộ tất cả kênh</button>
          </form>
        )}
      </div>

      <Card title="Hướng dẫn lấy khóa kết nối nhanh">
        <div className="grid gap-3 text-xs text-muted md:grid-cols-3">
          <div className="rounded-lg border border-line p-3">
            <p className="font-semibold text-fg">YouTube Data API v3</p>
            <p className="mt-1">Nhập <strong>Channel ID</strong> (bắt đầu bằng <code>UC...</code>) và <strong>YouTube API Key</strong> (<code>AIza...</code>) hoặc OAuth Access Token để tự động đồng bộ người đăng ký & tổng lượt xem hằng ngày.</p>
          </div>
          <div className="rounded-lg border border-line p-3">
            <p className="font-semibold text-fg">TikTok Open API</p>
            <p className="mt-1">Nhập <strong>TikTok Open ID</strong> và <strong>OAuth Access Token</strong> (quyền <code>user.info.stats</code>) để đồng bộ follower từ TikTok Display API v2.</p>
          </div>
          <div className="rounded-lg border border-line p-3">
            <p className="font-semibold text-fg">Facebook Graph API</p>
            <p className="mt-1">Nhập <strong>Facebook Page ID</strong> và <strong>Page Access Token</strong> để tự động lấy số lượt theo dõi trang (<code>followers_count</code>).</p>
          </div>
        </div>
      </Card>

      {!channels.length ? (
        <Empty>
          Chưa có kênh nào. <Link href="/channels" className="underline">Tạo kênh trước</Link> rồi quay lại kết nối API.
        </Empty>
      ) : (
        <>
          <Card title="+ Thiết lập / Cập nhật kết nối cho kênh">
            <ActionForm action={savePlatformConnection} submit="Lưu kết nối">
              <Select
                label="Chọn kênh"
                name="channelId"
                options={Object.fromEntries(channels.map((c) => [c.id, `${c.name} (${PLATFORM[c.platform]})`]))}
              />
              <Field label="External ID (Channel ID / Page ID / Open ID)" name="externalId" required placeholder="VD: UC_x5XG1OV2P6uZZ5FSM9Ttw" />
              <Field label="Access Token hoặc YouTube API Key" name="accessToken" type="password" placeholder="Để trống nếu chỉ sửa ID (khi đã kết nối)" />
              <Field label="Refresh Token (tùy chọn)" name="refreshToken" type="password" placeholder="OAuth Refresh Token nếu có" />
              <Field label="Scopes (ngăn cách dấu phẩy)" name="scopes" wide placeholder="youtube.readonly, user.info.stats" />
            </ActionForm>
          </Card>

          <div className="grid gap-4 md:grid-cols-2">
            {channels.map((c) => (
              <Card key={c.id} className="space-y-3">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <Badge tone="gold">{PLATFORM[c.platform]}</Badge>
                      <Badge tone={c.connection ? (c.connection.lastError ? "danger" : "success") : "neutral"}>
                        {c.connection ? (c.connection.lastError ? "Có lỗi đồng bộ" : "Đã kết nối") : "Chưa kết nối"}
                      </Badge>
                    </div>
                    <Link href={`/channels/${c.id}`} className="mt-1 block text-lg font-semibold hover:underline">{c.name}</Link>
                    <p className="text-xs text-muted">
                      {c.followers.toLocaleString("vi-VN")} theo dõi · {c.views.toLocaleString("vi-VN")} lượt xem
                    </p>
                  </div>
                </div>

                {c.connection ? (
                  <div className="space-y-2 rounded-lg bg-bg p-3 text-xs">
                    <p><span className="text-muted">External ID:</span> <code className="font-mono">{c.connection.externalId}</code></p>
                    <p><span className="text-muted">Đồng bộ gần nhất:</span> {vnDateTime(c.connection.lastSyncAt)}</p>
                    {c.connection.scopes.length > 0 && (
                      <p><span className="text-muted">Quyền:</span> {c.connection.scopes.join(", ")}</p>
                    )}
                    {c.connection.lastError && (
                      <p className="font-medium text-red-500">Lỗi gần nhất: {c.connection.lastError}</p>
                    )}
                    <div className="flex flex-wrap gap-2 pt-2">
                      <form action={syncChannelConnection}>
                        <input type="hidden" name="channelId" value={c.id} />
                        <button className="btn !py-1.5 text-xs">🔄 Đồng bộ ngay</button>
                      </form>
                      <form action={disconnectPlatform}>
                        <input type="hidden" name="channelId" value={c.id} />
                        <ConfirmButton message={`Ngắt kết nối API của kênh "${c.name}"?`} className="btn-danger !py-1.5 text-xs">
                          Ngắt kết nối
                        </ConfirmButton>
                      </form>
                    </div>
                  </div>
                ) : (
                  <p className="text-xs text-muted">Chưa cấu hình API cho kênh này. Sử dụng biểu mẫu ở trên để kết nối hoặc nhập số liệu thủ công tại trang chi tiết kênh.</p>
                )}
              </Card>
            ))}
          </div>
        </>
      )}
    </>
  );
}
