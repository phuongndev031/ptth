"use client";
import type { CSSProperties, ReactNode } from "react";

/**
 * Dòng danh sách bấm vào đâu cũng mở modal sửa: bấm giả nút có `data-edit` trong dòng.
 * Bỏ qua khi bấm vào chính nút/liên kết/ô nhập, hoặc vào nội dung của modal (dialog nằm lồng trong dòng).
 */
export function ClickRow({ className = "", style, children }: { className?: string; style?: CSSProperties; children: ReactNode }) {
  const edit = (row: HTMLElement) => row.querySelector<HTMLElement>("[data-edit]")?.click();
  return (
    <li
      style={style}
      className={`${className} cursor-pointer`}
      tabIndex={0}
      onClick={(e) => {
        if ((e.target as HTMLElement).closest("button, a, input, select, textarea, dialog, [role=combobox]")) return;
        edit(e.currentTarget);
      }}
      onKeyDown={(e) => {
        if (e.target === e.currentTarget && (e.key === "Enter" || e.key === " ")) {
          e.preventDefault();
          edit(e.currentTarget);
        }
      }}
    >
      {children}
    </li>
  );
}
