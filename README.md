# Phỉ Thúy Thiên Hường — Quản lý doanh thu cửa hàng ngọc phỉ thúy

Next.js 15 · Tailwind 4 · Drizzle ORM · Neon Postgres. Một chủ shop, đăng nhập bằng mật khẩu chung.

## Chạy thử trên máy
1. Tạo database miễn phí tại https://neon.tech → copy *Connection string*.
2. `cp .env.example .env.local` rồi điền `DATABASE_URL`, `APP_PASSWORD`, `SESSION_SECRET` (`openssl rand -base64 32`).
3. Chạy:
```bash
npm install
npm run db:push
npm run dev
```
4. (Tuỳ chọn) dữ liệu mẫu: `npm run db:seed`.


## Deploy lên Vercel
1. Đẩy code lên GitHub → Vercel → *Add New Project* → chọn repo.
2. Environment Variables: `DATABASE_URL`, `APP_PASSWORD`, `SESSION_SECRET`.
   (Hoặc dùng Vercel → Storage → Neon để tự thêm `DATABASE_URL`.)
3. Deploy. Chạy `npm run db:push` một lần (từ máy bạn, trỏ tới DB Neon) để tạo bảng.

## Cách dùng
- **+ Bán hàng**: nhập giá bán, tên, loại → Lưu. Lợi nhuận = giá bán − giá vốn.
- **Tổng quan**: chọn kỳ (hôm nay/tuần/tháng/năm/tuỳ chọn) xem doanh thu, lợi nhuận, biểu đồ.
- **Đơn hàng**: tìm, lọc, sửa, xoá, **Xuất CSV** (mở được bằng Excel, đúng tiếng Việt).
