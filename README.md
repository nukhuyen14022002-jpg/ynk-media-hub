# YNK MEDIA HUB — Phiên bản Hoàn chỉnh (GĐ 1 – 4)
*Kiến Tạo Nội Dung – Dẫn Lối Thành Công*

## Tính năng đầy đủ đã hoàn thiện
- **Xác thực & Bảo mật:** Tài khoản chủ sở hữu duy nhất, khóa 15 phút sau 5 lần sai, đổi mật khẩu (hủy phiên cũ), mã hóa AES-256-GCM cho token API/AI, nhật ký thao tác (Audit Log).
- **Tổng quan điều hành (`/dashboard`):** Lọc theo kỳ & kênh, 12 chỉ số KPI, biểu đồ Công việc / Kênh / Thu-Chi / Tiến trình nội dung, việc cần làm hôm nay, lịch sắp xuất bản, thông báo chưa đọc.
- **Quản lý kênh (`/channels`):** Thêm/sửa/xóa, ghi số liệu hằng ngày, biểu đồ Người theo dõi & Lượt xem, tính tăng trưởng, xem dự án/nội dung/công việc/lợi nhuận theo từng kênh.
- **Quản lý dự án (`/projects`):** Gắn đa kênh, theo dõi tiến độ công việc, ngân sách dự kiến vs chi thực tế, nội dung, tài liệu, giao dịch tài chính.
- **Quản lý nội dung (`/contents`):** Chế độ Danh sách & Bảng tiến trình 10 giai đoạn (`Ý tưởng → Phân tích`), tự sinh mã nội dung, biến thể (Short/Teaser/Trailer), kịch bản có lịch sử phiên bản (v1, v2…), tải tệp sản xuất, bản chụp phiên bản (Snapshot), lên lịch xuất bản trực tiếp.
- **Quy trình sản xuất (`/workflows`):** Xây dựng mẫu SOP chuẩn (kèm nút nạp 3 mẫu YouTube/TikTok/Podcast), sắp xếp thứ tự bước, checklist mặc định, áp dụng 1 chạm vào nội dung và tự tính hạn từng bước.
- **Quản lý công việc (`/tasks`):** Tạo nhanh & đầy đủ (gắn Kênh + Dự án), Kanban kéo thả, checklist tự tính %, đính kèm tệp thật (tải lên/xem/xóa), lịch sử thay đổi, việc lặp định kỳ, lọc hôm nay / sắp đến hạn / quá hạn.
- **Lịch sản xuất & Xuất bản (`/calendar`):** Lịch tháng trực quan hợp nhất lịch xuất bản + ngày dự kiến đăng + hạn công việc, quy trình xác nhận đăng bài, lưu URL & số liệu bài đăng (`PlatformPost`).
- **Kết nối nền tảng (`/integrations`):** Lưu token mã hóa AES-256-GCM, đồng bộ số liệu trực tiếp qua YouTube Data API v3, TikTok Open API, Facebook Graph API.
- **Tài chính (`/finance`):** Sổ thu chi theo kênh & dự án, biểu đồ dòng tiền theo tháng, cơ cấu chi phí, hạn mức ngân sách có thanh tiến độ & cảnh báo vượt mức, xuất CSV.
- **Kho dữ liệu (`/vault`):** Lưu trữ tệp thật trên máy chủ với thư mục ảo, phân loại tài nguyên, thẻ tag, tự tăng phiên bản, tải xuống có xác thực, tab tổng hợp tệp sản xuất nội dung.
- **AI Trợ lý (`/ai`):** Hội thoại nhiều phiên, tùy chọn đính kèm dữ liệu thực tế từ hệ thống, hỗ trợ Google Gemini API, OpenAI / OpenAI-compatible, và chế độ Trợ lý nội bộ YNK (chạy ngay không cần API key), lưu câu trả lời thành Nội dung & Kịch bản v1, thống kê token & chi phí.
- **Báo cáo điều hành (`/reports`):** Báo cáo tổng hợp tăng trưởng kênh, ROI dự án, hiệu suất công việc, nội dung, AI; xuất CSV (UTF-8 BOM cho Excel) và chế độ In / Xuất PDF.
- **Thông báo thông minh (`/notifications`):** Tự động quét việc quá hạn, sắp đến hạn 24h, lịch xuất bản 48h tới, cảnh báo ngân sách ≥ 90%.
- **Tìm kiếm toàn hệ thống (`/search`) & REST API (`/api/v1/*`):** Tìm xuyên suốt 6 phân hệ; API Token cá nhân cho ứng dụng ngoài / n8n / tự động hóa; hỗ trợ nạp nhanh dữ liệu mẫu trong Cài đặt.

## Cài đặt (cần Node.js 22+ và Docker hoặc PostgreSQL 16)
1. Mở terminal trong thư mục `ynk-media-hub`.
2. `docker compose up -d` (bỏ qua nếu dùng PostgreSQL ngoài như Supabase/Neon).
3. Chép `.env.example` thành `.env`, điền:
   - `DATABASE_URL`: chuỗi kết nối PostgreSQL
   - `SESSION_SECRET`: chuỗi ngẫu nhiên từ 32 ký tự (`openssl rand -base64 48`)
   - `SETUP_TOKEN`: mã bạn tự đặt, dùng khi tạo tài khoản chủ sở hữu
4. `npm install`
5. `npm run db:migrate`
6. `npm run dev` → mở http://localhost:3000

Chạy bản chính thức: `npm run build` rồi `npm start`.

## REST API (Bearer Token tạo tại `/settings`)
- `GET /api/health` — Kiểm tra kết nối cơ sở dữ liệu
- `GET /api/v1/summary` — KPI tổng quan
- `GET | POST /api/v1/channels` — Danh sách / Tạo kênh
- `GET | POST /api/v1/projects` — Danh sách / Tạo dự án
- `GET | POST /api/v1/contents` — Danh sách / Tạo nội dung
- `GET | POST /api/v1/tasks` — Danh sách / Tạo công việc
- `GET | POST /api/v1/finance` — Danh sách / Tạo giao dịch tài chính
- `GET /api/export?type=tasks|finance|channels|contents` — Xuất CSV
