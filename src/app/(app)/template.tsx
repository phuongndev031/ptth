/** Template được dựng lại mỗi lần đổi trang → chạy lại animation vào trang (đổi bộ lọc trên cùng một trang thì không). */
export default function Template({ children }: { children: React.ReactNode }) {
  return <div className="route-in">{children}</div>;
}
