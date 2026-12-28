import { ActionForm, ConfirmButton } from "@/components/form";
import { Badge, Card, Field } from "@/components/ui";
import { requireOwner } from "@/lib/auth";
import { db } from "@/lib/db";
import { changePassword } from "@/modules/auth";
import { generatePersonalApiToken, revokePersonalApiToken, saveCompany, seedDemoWorkspace } from "@/modules/settings";

export default async function Settings() {
  await requireOwner();
  const [c, apiTokenSetting, logs, channelCount] = await Promise.all([
    db.companySetting.findUnique({ where: { id: "company" } }),
    db.systemSetting.findUnique({ where: { key: "api_token_hash" } }),
    db.auditLog.findMany({ orderBy: { createdAt: "desc" }, take: 50 }),
    db.channel.count(),
  ]);

  const hasApiToken = !!apiTokenSetting;

  return (
    <>
      <h1 className="text-2xl font-bold">Cài đặt hệ thống</h1>

      <Card title="Thông tin công ty">
        <ActionForm action={saveCompany} submit="Lưu">
          <input type="hidden" name="id" value="company" />
          <Field label="Tên công ty" name="name" required defaultValue={c?.name ?? "YNK MEDIA HUB"} />
          <Field label="Slogan" name="slogan" required defaultValue={c?.slogan ?? "Kiến Tạo Nội Dung – Dẫn Lối Thành Công"} />
          <Field label="Mã số thuế" name="taxCode" defaultValue={c?.taxCode ?? ""} />
          <Field label="Địa chỉ" name="address" defaultValue={c?.address ?? ""} />
        </ActionForm>
      </Card>

      <Card title="REST API Token (cho ứng dụng ngoài / n8n / tự động hóa)">
        <div className="mb-3 flex flex-wrap items-center gap-2 text-sm">
          <span>Trạng thái:</span>
          <Badge tone={hasApiToken ? "success" : "neutral"}>{hasApiToken ? "Đang bật" : "Chưa tạo"}</Badge>
        </div>
        <p className="mb-3 text-xs text-muted">
          Gửi header <code>Authorization: Bearer &lt;token&gt;</code> tới các endpoint:
          {" "}<code>/api/v1/summary</code>, <code>/api/v1/channels</code>, <code>/api/v1/projects</code>, <code>/api/v1/contents</code>, <code>/api/v1/tasks</code>, <code>/api/v1/finance</code>.
        </p>
        <div className="flex flex-wrap items-center gap-3">
          <ActionForm action={generatePersonalApiToken} submit={hasApiToken ? "Tạo lại Token mới" : "Tạo API Token"} className="flex flex-wrap items-center gap-3">
            <span className="sr-only">Tạo token</span>
          </ActionForm>
          {hasApiToken && (
            <form action={revokePersonalApiToken}>
              <ConfirmButton message="Thu hồi API Token hiện tại? Các kết nối đang dùng token này sẽ bị từ chối." className="btn-danger">
                Thu hồi Token
              </ConfirmButton>
            </form>
          )}
        </div>
      </Card>

      <Card title="Đổi mật khẩu">
        <ActionForm action={changePassword} submit="Đổi mật khẩu">
          <Field label="Mật khẩu hiện tại" name="current" type="password" required autoComplete="current-password" />
          <Field label="Mật khẩu mới (từ 10 ký tự)" name="next" type="password" minLength={10} required autoComplete="new-password" />
        </ActionForm>
      </Card>

      {channelCount === 0 && (
        <Card title="Khởi tạo nhanh dữ liệu mẫu">
          <p className="mb-3 text-sm text-muted">
            Hệ thống đang trống. Bạn có thể nạp nhanh bộ dữ liệu mẫu (Kênh YouTube/TikTok, Dự án, Nội dung, Kịch bản, Quy trình, Công việc, Tài chính) để trải nghiệm ngay toàn bộ tính năng.
          </p>
          <ActionForm action={seedDemoWorkspace} submit="Nạp dữ liệu mẫu" className="flex flex-wrap items-center gap-3">
            <span className="sr-only">Nạp dữ liệu mẫu</span>
          </ActionForm>
        </Card>
      )}

      <Card title={`Nhật ký thao tác (${logs.length} gần nhất)`}>
        <ul className="max-h-96 space-y-1 overflow-y-auto text-sm">
          {logs.map((l) => (
            <li key={l.id}>
              <span className="text-muted">{l.createdAt.toLocaleString("vi-VN", { timeZone: "Asia/Ho_Chi_Minh" })}</span> · <strong>{l.action}</strong> · {l.entity}
            </li>
          ))}
        </ul>
      </Card>
    </>
  );
}
