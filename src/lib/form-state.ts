import type { ZodError } from "zod";

/** Kết quả server action cho form: lỗi chung (error) hoặc lỗi theo từng ô (errors: tên ô → thông báo) */
export type FormState = { error?: string; errors?: Record<string, string>; ok?: boolean; n?: number } | undefined;

/** Gom lỗi zod theo tên ô (mỗi ô lấy thông báo đầu tiên) để form tô đỏ đúng ô đó */
export function zodErrors(e: ZodError): NonNullable<FormState> {
  const errors: Record<string, string> = {};
  for (const i of e.issues) {
    const k = String(i.path[0] ?? "");
    if (k && !(k in errors)) errors[k] = i.message;
  }
  return Object.keys(errors).length ? { errors } : { error: e.issues[0]?.message ?? "Dữ liệu không hợp lệ" };
}
