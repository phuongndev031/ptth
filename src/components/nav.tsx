"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { logout } from "@/actions/auth";
import { JadeLogo } from "./jade-logo";
import { NewSaleButton } from "./sale-dialog";

const items = [
  { href: "/", label: "Tổng quan", icon: "M3 12l9-8 9 8M5 10v10h14V10" },
  { href: "/orders", label: "Đơn hàng", icon: "M5 4h14v16H5zM9 9h6M9 13h6M9 17h3" },
  { href: "/expenses", label: "Chi phí khác", icon: "M3 7h18v12H3zM3 7l3-3h12l3 3M16 13h2" },
];

function Icon({ d }: { d: string }) {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
      <path d={d} />
    </svg>
  );
}

export function Sidebar() {
  const path = usePathname();
  return (
    <aside className="sidebar">
      <div className="brand relative flex items-center gap-3 pb-9"><span className="logo">
        <JadeLogo size={46} hole="#0a3226" /></span>
        <div className="min-w-0">
          <div className="whitespace-nowrap font-script text-[25px] font-bold leading-[1.05] text-white">Phỉ Thúy Thiên Hường</div>
          <div className="mt-1 text-[11px] uppercase tracking-[0.18em] text-[#d6b665]">Quản lý doanh thu</div>
        </div>
      </div>

      <NewSaleButton variant="sidebar" />

      <p className="mb-2 mt-9 px-3.5 text-[11px] uppercase tracking-[0.18em] text-white/40">Menu</p>
      <nav className="relative space-y-1">
        {items.map((i) => (
          <Link key={i.href} href={i.href} data-active={path === i.href} className="nav-link">
            <Icon d={i.icon} /> {i.label}
          </Link>
        ))}
      </nav>

      <form action={logout} className="relative mt-auto border-t border-white/10 pt-4">
        <button className="nav-link w-full">
          <Icon d="M15 4h4v16h-4M10 8l-4 4 4 4M6 12h10" /> Đăng xuất
        </button>
      </form>
    </aside>
  );
}

export function TabBar() {
  const path = usePathname();
  const cls = (h: string) => `flex flex-1 flex-col items-center gap-0.5 py-2 text-[11px] ${path === h ? "font-semibold text-jade" : "text-muted"}`;
  return (
    <nav className="fixed inset-x-0 bottom-0 z-20 flex items-end border-t border-line bg-surface/90 px-2 pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden">
      <Link href="/" className={cls("/")}>
        <Icon d={items[0].icon} /> Tổng quan
      </Link>
      <Link href="/orders" className={cls("/orders")}>
        <Icon d={items[1].icon} /> Đơn hàng
      </Link>
      <div className="flex flex-1 justify-center pb-2">
        <NewSaleButton variant="tab" />
      </div>
      <Link href="/expenses" className={cls("/expenses")}>
        <Icon d={items[2].icon} /> Chi phí
      </Link>
    </nav>
  );
}
