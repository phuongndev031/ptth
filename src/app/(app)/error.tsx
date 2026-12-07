"use client";

/** Lỗi khi dựng trang (thường do kết nối database chậm / gián đoạn): cho thử lại thay vì màn hình trắng */
export default function ErrorPage({ reset }: { error: Error; reset: () => void }) {
  return (
    <div className="card no-lift mx-auto mt-10 flex max-w-md flex-col items-center gap-3 p-8 text-center">
      <h2 className="font-serif text-2xl font-semibold">Chưa tải được dữ liệu</h2>
      <p className="text-sm text-muted">Kết nối tới máy chủ đang chậm hoặc gián đoạn. Dữ liệu của bạn không bị mất, hãy thử lại.</p>
      <button type="button" onClick={reset} className="btn btn-jade">
        Thử lại
      </button>
    </div>
  );
}
