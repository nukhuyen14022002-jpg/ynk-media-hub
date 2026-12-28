import Link from "next/link";
import { ActionForm, ConfirmButton } from "@/components/form";
import { Badge, Card, Empty, Field, Select } from "@/components/ui";
import { requireOwner } from "@/lib/auth";
import { vnDateTime } from "@/lib/dates";
import { db } from "@/lib/db";
import { formatBytes } from "@/lib/forms";
import { FILE_KIND } from "@/lib/labels";
import { deleteDocument, updateDocument, uploadDocument } from "@/modules/vault";

export default async function VaultPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  await requireOwner();
  const q = await searchParams;
  const folder = q.folder || undefined;
  const kind = q.kind && q.kind in FILE_KIND ? (q.kind as keyof typeof FILE_KIND) : undefined;
  const projectId = q.project || undefined;
  const tab = q.tab === "assets" ? "assets" : "docs";

  const [projects, allDocs, docs, contentFiles] = await Promise.all([
    db.project.findMany({ select: { id: true, name: true }, orderBy: { name: "asc" } }),
    db.document.findMany({ select: { folder: true, sizeBytes: true } }),
    db.document.findMany({
      where: { folder, kind, projectId },
      include: { project: { select: { id: true, name: true } } },
      orderBy: { createdAt: "desc" },
    }),
    db.contentFile.findMany({
      where: kind ? { kind } : {},
      include: { content: { select: { id: true, code: true, title: true } } },
      orderBy: { createdAt: "desc" },
      take: 60,
    }),
  ]);

  const folders = Array.from(new Set(["/", ...allDocs.map((d) => d.folder)])).sort();
  const totalBytes = allDocs.reduce((s, d) => s + Number(d.sizeBytes), 0) + contentFiles.reduce((s, f) => s + Number(f.sizeBytes), 0);

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-2xl font-bold">Kho dữ liệu & Tài nguyên số</h1>
          <p className="text-sm text-muted">
            {allDocs.length} tài liệu kho · {contentFiles.length} tệp sản xuất nội dung · Tổng dung lượng: {formatBytes(totalBytes)}
          </p>
        </div>
        <div className="flex gap-2">
          <Link href="/vault?tab=docs" className={tab === "docs" ? "btn" : "btn-ghost"}>Tài liệu & Thương hiệu ({allDocs.length})</Link>
          <Link href="/vault?tab=assets" className={tab === "assets" ? "btn" : "btn-ghost"}>Tệp sản xuất nội dung ({contentFiles.length})</Link>
        </div>
      </div>

      {tab === "docs" ? (
        <>
          <Card title="+ Tải tài liệu mới lên kho">
            <ActionForm action={uploadDocument} submit="Tải lên kho dữ liệu">
              <label className="label col-span-full">
                Chọn tệp (PDF, ảnh, video, âm thanh, thiết kế, tài liệu… tối đa 100MB)
                <input type="file" name="file" className="input" required />
              </label>
              <Field label="Tên hiển thị (để trống sẽ lấy tên tệp)" name="title" placeholder="VD: Brand Guidelines YNK 2026" />
              <Field label="Thư mục ảo" name="folder" defaultValue={folder ?? "/"} list="vault-folders" placeholder="/ThuongHieu" />
              <datalist id="vault-folders">
                {folders.map((f) => <option key={f} value={f} />)}
                <option value="/ThuongHieu" />
                <option value="/HopDong" />
                <option value="/KichBanMau" />
                <option value="/TaiNguyenVideo" />
              </datalist>
              <Select label="Phân loại" name="kind" options={FILE_KIND} defaultValue="DOCUMENT" />
              <Select
                label="Gắn dự án (tùy chọn)"
                name="projectId"
                options={{ "": "Không gắn dự án", ...Object.fromEntries(projects.map((p) => [p.id, p.name])) }}
              />
              <Field label="Thẻ tag (ngăn cách bằng dấu phẩy)" name="tags" wide placeholder="logo, hop-dong, youtube" />
            </ActionForm>
          </Card>

          <form className="flex flex-wrap items-end gap-3">
            <Select label="Thư mục" name="folder" defaultValue={folder ?? ""} options={{ "": "Tất cả thư mục", ...Object.fromEntries(folders.map((f) => [f, f])) }} />
            <Select label="Loại tệp" name="kind" defaultValue={kind ?? ""} options={{ "": "Tất cả loại", ...FILE_KIND }} />
            <Select label="Dự án" name="project" defaultValue={projectId ?? ""} options={{ "": "Tất cả dự án", ...Object.fromEntries(projects.map((p) => [p.id, p.name])) }} />
            <button className="btn-ghost">Lọc</button>
          </form>

          {docs.length ? (
            <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
              {docs.map((d) => (
                <Card key={d.id} className="flex flex-col justify-between gap-3">
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center justify-between gap-1">
                      <Badge tone="gold">{FILE_KIND[d.kind]}</Badge>
                      <span className="text-xs text-muted">v{d.version} · {formatBytes(d.sizeBytes)}</span>
                    </div>
                    <a href={`/api/files/${d.storageKey}`} className="block font-semibold text-blue-500 hover:underline">
                      {d.title}
                    </a>
                    <p className="text-xs text-muted">
                      Thư mục: <span className="font-mono">{d.folder}</span>
                      {d.project && <> · Dự án: <Link href={`/projects/${d.project.id}`} className="underline">{d.project.name}</Link></>}
                    </p>
                    {d.tags.length > 0 && (
                      <div className="flex flex-wrap gap-1 pt-1">
                        {d.tags.map((tag) => <Badge key={tag}>#{tag}</Badge>)}
                      </div>
                    )}
                    <p className="text-[11px] text-muted">{vnDateTime(d.createdAt)}</p>
                  </div>

                  <div className="space-y-2 border-t border-line pt-2">
                    <div className="flex items-center justify-between gap-2">
                      <a href={`/api/files/${d.storageKey}?download=1`} className="btn-ghost !py-1 text-xs">⬇ Tải xuống</a>
                      <form action={deleteDocument}>
                        <input type="hidden" name="id" value={d.id} />
                        <ConfirmButton message={`Xóa vĩnh viễn "${d.title}" khỏi kho dữ liệu?`} className="btn-danger !py-1 text-xs">Xóa</ConfirmButton>
                      </form>
                    </div>
                    <details>
                      <summary className="cursor-pointer text-xs text-muted">Sửa thông tin</summary>
                      <div className="mt-2">
                        <ActionForm action={updateDocument} submit="Lưu" className="grid gap-2">
                          <input type="hidden" name="id" value={d.id} />
                          <Field label="Tên tài liệu" name="title" required defaultValue={d.title} />
                          <Field label="Thư mục" name="folder" defaultValue={d.folder} />
                          <Select label="Loại" name="kind" options={FILE_KIND} defaultValue={d.kind} />
                          <Field label="Tags" name="tags" defaultValue={d.tags.join(", ")} />
                          <Select
                            label="Dự án"
                            name="projectId"
                            options={{ "": "Không gắn dự án", ...Object.fromEntries(projects.map((p) => [p.id, p.name])) }}
                            defaultValue={d.projectId ?? ""}
                          />
                        </ActionForm>
                      </div>
                    </details>
                  </div>
                </Card>
              ))}
            </div>
          ) : (
            <Empty>Chưa có tài liệu nào trong kho dữ liệu.</Empty>
          )}
        </>
      ) : (
        <Card title="Tệp sản xuất đính kèm trong Nội dung">
          {contentFiles.length ? (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-line text-xs text-muted">
                  <tr>
                    <th className="py-2 pr-3">Tên tệp</th>
                    <th className="py-2 pr-3">Loại</th>
                    <th className="py-2 pr-3">Thuộc nội dung</th>
                    <th className="py-2 pr-3">Phiên bản / Dung lượng</th>
                    <th className="py-2 text-right">Tải về</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {contentFiles.map((f) => (
                    <tr key={f.id}>
                      <td className="py-2 pr-3 font-medium">{f.fileName}</td>
                      <td className="py-2 pr-3"><Badge tone="gold">{FILE_KIND[f.kind]}</Badge></td>
                      <td className="py-2 pr-3">
                        <Link href={`/contents/${f.content.id}`} className="hover:underline">
                          <span className="mr-1 font-mono text-xs text-muted">{f.content.code}</span>
                          {f.content.title}
                        </Link>
                      </td>
                      <td className="py-2 pr-3 text-xs text-muted">v{f.version} · {formatBytes(f.sizeBytes)}</td>
                      <td className="py-2 text-right">
                        <a href={`/api/files/${f.storageKey}?download=1`} className="btn-ghost !py-1 text-xs">⬇ Tải</a>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <Empty>Chưa có tệp sản xuất nào được tải lên ở mục Nội dung.</Empty>
          )}
        </Card>
      )}
    </>
  );
}
