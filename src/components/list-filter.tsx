"use client";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Select, type Option } from "./ui/select";

/**
 * Ô tìm kiếm + chọn loại cho trang danh sách: không có nút "Lọc".
 * - Gõ chữ: tự lọc sau 0,5 giây kể từ lần gõ cuối (Enter thì lọc ngay).
 * - Chọn loại: lọc ngay.
 */
export function ListFilter({
  base,
  params,
  q,
  category,
  placeholder,
  categoryLabel,
  options,
  catParam = "category",
}: {
  base: string;
  /** các tham số giữ nguyên (p, from, to, status…) */
  params: Record<string, string | undefined>;
  q: string;
  category: string;
  placeholder: string;
  categoryLabel: string;
  options: Option[];
  catParam?: string;
}) {
  const router = useRouter();
  const [text, setText] = useState(q);
  const [cat, setCat] = useState(category);
  useEffect(() => setCat(category), [category]);
  const sent = useRef(q); // giá trị q gần nhất do chính ô này gửi đi
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const paramsKey = JSON.stringify(params);

  const go = (nextQ: string, nextCat: string) => {
    const u = new URLSearchParams();
    for (const [k, v] of Object.entries(params)) if (v) u.set(k, v);
    if (nextQ.trim()) u.set("q", nextQ.trim());
    if (nextCat) u.set(catParam, nextCat);
    sent.current = nextQ.trim();
    router.replace(`${base}?${u}`, { scroll: false });
  };

  // q đổi từ bên ngoài (bấm chip "✕", "Xoá tất cả") → đồng bộ lại ô nhập
  useEffect(() => {
    if (q !== sent.current) {
      sent.current = q;
      setText(q);
    }
  }, [q]);

  useEffect(() => () => clearTimeout(timer.current), []);

  const onType = (v: string) => {
    setText(v);
    clearTimeout(timer.current);
    if (v.trim() === sent.current) return;
    timer.current = setTimeout(() => go(v, cat), 500);
  };

  return (
    <form
      key={paramsKey}
      className="flex w-full flex-1 flex-wrap items-center gap-2 xl:max-w-[560px] xl:justify-end"
      onSubmit={(e) => {
        e.preventDefault();
        clearTimeout(timer.current);
        go(text, cat);
      }}
    >
      <div className="relative w-full min-w-[200px] sm:w-auto sm:flex-1">
        <svg className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-muted" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
          <circle cx="11" cy="11" r="6.5" />
          <path d="M16 16l4 4" />
        </svg>
        <input
          className="field has-icon has-clear"
          type="text"
          inputMode="search"
          enterKeyHint="search"
          autoComplete="off"
          spellCheck={false}
          value={text}
          onChange={(e) => onType(e.target.value)}
          placeholder={placeholder}
        />
        {text && (
          <button
            type="button"
            aria-label="Xoá nội dung tìm"
            className="absolute right-1.5 top-1/2 grid h-9 w-9 -translate-y-1/2 place-items-center rounded-full text-muted hover:text-jade"
            onClick={() => {
              clearTimeout(timer.current);
              setText("");
              go("", cat);
            }}
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
              <path d="M6 6l12 12M18 6L6 18" />
            </svg>
          </button>
        )}
      </div>
      <Select
        className="w-full sm:w-52"
        ariaLabel={categoryLabel}
        value={cat}
        options={options}
        onChange={(v) => {
          clearTimeout(timer.current);
          setCat(v);
          go(text, v);
        }}
      />
    </form>
  );
}
