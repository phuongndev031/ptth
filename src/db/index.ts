import { neon, neonConfig } from "@neondatabase/serverless";
import { drizzle } from "drizzle-orm/neon-http";
import * as schema from "./schema";

/**
 * Mỗi truy vấn là một request HTTPS tới Neon. Nếu kết nối cũ bị đứt ngầm hoặc Neon đang "thức dậy" quá lâu,
 * request có thể treo hàng chục giây khiến thao tác lưu cứ quay mãi. Đặt hạn chót cho từng request để lỗi hiện ra
 * sớm (và được báo cho người dùng) thay vì treo vô hạn.
 */
const QUERY_TIMEOUT_MS = 15_000;
/** Lỗi "kết nối cũ đã bị đóng" (socket giữ lại giữa các lần gọi bị Neon/mạng cắt): request chưa hề tới server nên thử lại là an toàn */
const STALE_SOCKET = /ECONNRESET|ETIMEDOUT|EAI_AGAIN|EPIPE|UND_ERR_SOCKET|other side closed|socket hang up|fetch failed/i;
const isStale = (e: unknown) => {
  const c = (e as { cause?: { code?: string; message?: string } })?.cause;
  return STALE_SOCKET.test(`${(e as Error)?.message ?? ""} ${c?.code ?? ""} ${c?.message ?? ""}`);
};
neonConfig.fetchFunction = async (input: RequestInfo | URL, init?: RequestInit) => {
  for (let attempt = 0; ; attempt++) {
    try {
      return await fetch(input, { ...init, signal: init?.signal ?? AbortSignal.timeout(QUERY_TIMEOUT_MS) });
    } catch (e) {
      // chỉ thử lại lỗi mất kết nối (không thử lại khi quá hạn chót), tối đa 2 lần
      if (attempt >= 2 || !isStale(e) || (e as Error)?.name === "TimeoutError" || (e as Error)?.name === "AbortError") throw e;
      await new Promise((r) => setTimeout(r, 150 * (attempt + 1)));
    }
  }
};

let _db: ReturnType<typeof drizzle<typeof schema>> | null = null;
export function db() {
  if (!_db) {
    if (!process.env.DATABASE_URL) throw new Error("Thiếu biến môi trường DATABASE_URL");
    _db = drizzle(neon(process.env.DATABASE_URL), { schema });
  }
  return _db;
}
