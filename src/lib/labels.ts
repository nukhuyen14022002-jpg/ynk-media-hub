export const PLATFORM = { YOUTUBE: "YouTube", TIKTOK: "TikTok", FACEBOOK: "Facebook", OTHER: "Khác" } as const;
export const CHANNEL_STATUS = { ACTIVE: "Đang hoạt động", PAUSED: "Tạm dừng", ARCHIVED: "Lưu trữ" } as const;
export const PROJECT_STATUS = {
  PLANNING: "Lập kế hoạch",
  ACTIVE: "Đang triển khai",
  PAUSED: "Tạm dừng",
  DONE: "Hoàn thành",
  CANCELLED: "Đã hủy",
} as const;
export const CONTENT_STAGE = {
  IDEA: "Ý tưởng",
  RESEARCH: "Nghiên cứu",
  SCRIPT: "Kịch bản",
  PRODUCTION: "Quay / Sản xuất",
  EDITING: "Dựng phim",
  REVIEW: "Duyệt nội dung",
  COMPLETED: "Hoàn thiện",
  SCHEDULED: "Đã lên lịch",
  PUBLISHED: "Đã xuất bản",
  ANALYSIS: "Phân tích hiệu quả",
} as const;
export const VARIANT_KIND = {
  ORIGINAL: "Bản gốc",
  YOUTUBE_FULL: "YouTube dài",
  TIKTOK_SHORT: "TikTok / Short",
  TEASER: "Teaser",
  TRAILER: "Trailer",
  INTRO: "Intro",
} as const;
export const TASK_STATUS = {
  TODO: "Chưa bắt đầu", IN_PROGRESS: "Đang thực hiện", WAITING: "Chờ xử lý",
  FINISHING: "Đang chờ hoàn thiện", DONE: "Hoàn thành", PAUSED: "Tạm dừng",
} as const;
export const TASK_GROUP = {
  CONTENT: "Quản lý nội dung", VIDEO: "Sản xuất video", EDITING: "Biên tập, dựng phim",
  CHANNEL: "Quản lý kênh", MARKETING: "Marketing, thương hiệu", FINANCE: "Tài chính",
  RND: "Nghiên cứu, phát triển dự án",
} as const;
export const PRIORITY = { LOW: "Thấp", MEDIUM: "Trung bình", HIGH: "Cao", URGENT: "Khẩn cấp" } as const;
export const RECURRENCE = { NONE: "Không lặp", DAILY: "Hằng ngày", WEEKLY: "Hằng tuần", MONTHLY: "Hằng tháng" } as const;
export const STEP_STATUS = {
  TODO: "Chưa làm",
  IN_PROGRESS: "Đang làm",
  DONE: "Hoàn thành",
  SKIPPED: "Bỏ qua",
} as const;
export const FILE_KIND = {
  RAW_VIDEO: "Video thô",
  FINAL_VIDEO: "Video thành phẩm",
  SCRIPT: "Kịch bản",
  IMAGE: "Hình ảnh",
  THUMBNAIL: "Thumbnail",
  AUDIO: "Âm thanh",
  SUBTITLE: "Phụ đề",
  DOCUMENT: "Tài liệu",
  DESIGN: "Thiết kế",
  BRAND: "Nhận diện thương hiệu",
} as const;
export const PUBLISH_STATUS = {
  DRAFT: "Bản nháp",
  AWAITING_CONFIRMATION: "Chờ xác nhận",
  UPLOADING: "Đang tải lên",
  PROCESSING: "Đang xử lý",
  PUBLISHED: "Đã xuất bản",
  FAILED: "Thất bại",
  MANUAL: "Đăng thủ công",
} as const;
export const TX_TYPE = {
  INCOME: "Thu nhập",
  EXPENSE: "Chi phí",
} as const;

export const TX_CATEGORIES_SUGGESTED = [
  "AdSense / Doanh thu nền tảng",
  "Tài trợ / Booking nhãn hàng",
  "Affiliate / Tiếp thị liên kết",
  "Bán sản phẩm / Dịch vụ",
  "Thiết bị & Phụ kiện",
  "Phần mềm & Công cụ AI",
  "Thuê ngoài / Freelancer",
  "Quảng cáo / Marketing",
  "Địa điểm & Đạo cụ quay",
  "Vận hành khác",
] as const;

export const keys = <T extends object>(o: T) => Object.keys(o) as [keyof T & string, ...(keyof T & string)[]];

export function priorityTone(p: string): "neutral" | "info" | "warn" | "danger" {
  if (p === "URGENT") return "danger";
  if (p === "HIGH") return "warn";
  if (p === "MEDIUM") return "info";
  return "neutral";
}

export function statusTone(s: string): "neutral" | "info" | "warn" | "danger" | "success" {
  if (s === "DONE" || s === "PUBLISHED" || s === "ACTIVE" || s === "COMPLETED" || s === "INCOME") return "success";
  if (s === "IN_PROGRESS" || s === "SCHEDULED" || s === "PRODUCTION" || s === "EDITING" || s === "UPLOADING" || s === "PROCESSING") return "info";
  if (s === "WAITING" || s === "FINISHING" || s === "REVIEW" || s === "AWAITING_CONFIRMATION" || s === "PAUSED" || s === "PLANNING") return "warn";
  if (s === "FAILED" || s === "CANCELLED" || s === "EXPENSE") return "danger";
  return "neutral";
}
