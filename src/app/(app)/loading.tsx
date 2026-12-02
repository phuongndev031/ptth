/** Khung chờ hiện ngay khi đổi trang, trong lúc server lấy dữ liệu */
export default function Loading() {
  return (
    <div className="space-y-5" aria-busy="true" aria-label="Đang tải">
      <div className="space-y-2">
        <div className="skeleton h-3 w-20" />
        <div className="skeleton h-10 w-64 max-w-full" />
        <div className="skeleton h-3 w-44" />
      </div>
      <div className="skeleton h-11 w-full max-w-md !rounded-full" />
      <div className="grid grid-cols-2 gap-3 lg:gap-4 xl:grid-cols-4">
        <div className="skeleton col-span-2 h-40 !rounded-[20px]" />
        <div className="skeleton h-32" />
        <div className="skeleton h-32" />
      </div>
      <div className="skeleton h-56" />
      <div className="skeleton h-40" />
    </div>
  );
}
