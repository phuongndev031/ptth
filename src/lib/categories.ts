export const CATEGORIES = [
  "Vòng tay",
  "Mặt dây chuyền",
  "Nhẫn",
  "Hoa tai",
  "Tượng phong thủy",
  "Khác",
] as const;
export type Category = (typeof CATEGORIES)[number];

export const EXPENSE_KINDS = ["Ship lô hàng về", "Ship đơn khách", "Kiểm định", "Khác"] as const;
export const EXPENSE_HINT: Record<string, string> = {
  "Ship lô hàng về": "Vận chuyển hàng nhập về shop",
  "Ship đơn khách": "Gửi hàng cho khách (gắn với đơn)",
  "Kiểm định": "Phí kiểm định, giám định sản phẩm",
  "Khác": "Các khoản còn lại",
};
export const EXPENSE_COLOR: Record<string, string> = {
  "Ship lô hàng về": "#2f8f9d",
  "Ship đơn khách": "#c0674f",
  "Kiểm định": "#b8964a",
  "Đóng gói": "#b8964a", // loại cũ (đã bỏ khỏi danh sách), chỉ để hiển thị dữ liệu cũ
  "Khác": "#6b7a73",
};

/** Màu nhận diện từng loại sản phẩm (dùng cho avatar & nhãn) */
export const CATEGORY_COLOR: Record<string, string> = {
  "Vòng tay": "#1f7a5c",
  "Mặt dây chuyền": "#b8964a",
  "Nhẫn": "#2f8f9d",
  "Hoa tai": "#a8567f",
  "Tượng phong thủy": "#c0674f",
  "Khác": "#6b7a73",
};
