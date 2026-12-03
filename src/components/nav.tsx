"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { JadeLogo } from "./jade-logo";
import { NewSaleButton } from "./sale-dialog";
import { UserMenu } from "./user-menu";

const items = [
  { href: "/", label: "Tổng quan", icon: "M3 12l9-8 9 8M5 10v10h14V10" },
  { href: "/orders", label: "Đơn hàng", icon: "M5 4h14v16H5zM9 9h6M9 13h6M9 17h3" },
  { href: "/expenses", label: "Chi phí khác", icon: "M3 7h18v12H3zM3 7l3-3h12l3 3M16 13h2" },
  { href: "/batches", label: "Nhập hàng", icon: "M3 8l9-5 9 5v8l-9 5-9-5V8zM3 8l9 5 9-5M12 13v8" },
  { href: "/insights", label: "Kế hoạch tháng", icon: "M9 18h6M10 21h4M12 3a6 6 0 00-3.5 10.9c.6.5 1 1.2 1 2.1h5c0-.9.4-1.6 1-2.1A6 6 0 0012 3z" },
];

function Icon({ d }: { d: string }) {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
      <path d={d} />
    </svg>
  );
}

function CollapseToggle() {
  const toggle = () => {
    const el = document.documentElement;
    const on = el.dataset.sb !== "collapsed";
    if (on) el.dataset.sb = "collapsed";
    else delete el.dataset.sb;
    try {
      localStorage.setItem("sb", on ? "1" : "0");
    } catch {}
  };
  return (
    <button type="button" onClick={toggle} className="sb-toggle" aria-label="Thu gọn / mở rộng thanh bên" title="Thu gọn / mở rộng">
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
        <path d="M15 6l-6 6 6 6" />
      </svg>
    </button>
  );
}

export function Sidebar() {
  const path = usePathname();
  return (
    <>
    <aside className="sidebar">
      <div className="brand relative flex items-center gap-3 pb-9"><span className="logo">
        <JadeLogo size={46} hole="#0a3226" /></span>
        <div className="sb-label min-w-0">
          <div className="whitespace-nowrap font-script text-[22px] font-bold xl:text-[25px] leading-[1.05] text-white">Phỉ Thúy Thiên Hường</div>
        </div>
      </div>

      <NewSaleButton variant="sidebar" />

      <p className="sb-label mb-2 mt-9 px-3.5 text-[11px] uppercase tracking-[0.18em] text-white/40">Menu</p>
      <nav className="relative space-y-1">
        {items.map((i) => (
          <Link key={i.href} href={i.href} data-active={path === i.href} className="nav-link" title={i.label}>
            <Icon d={i.icon} /> <span className="sb-label">{i.label}</span>
          </Link>
        ))}
      </nav>

      <UserMenu variant="sidebar" />
    </aside>
      <CollapseToggle />
    </>
  );
}

export function TabBar() {
  const path = usePathname();
  const cls = (h: string) => `flex flex-1 flex-col items-center gap-0.5 py-2 text-[11px] ${path === h ? "font-semibold text-jade" : "text-muted"}`;
  return (
    <nav className="fixed inset-x-0 bottom-0 z-20 flex items-end border-t border-line bg-surface/90 px-2 pb-[env(safe-area-inset-bottom)] backdrop-blur lg:hidden">
      <Link href="/" className={cls("/")}>
        <Icon d={items[0].icon} /> Tổng quan
      </Link>
      <Link href="/orders" className={cls("/orders")}>
        <Icon d={items[1].icon} /> Đơn hàng
      </Link>
      <Link href="/expenses" className={cls("/expenses")}>
        <Icon d={items[2].icon} /> Chi phí
      </Link>
      <Link href="/batches" className={cls("/batches")}>
        <Icon d={items[3].icon} /> Nhập hàng
      </Link>
      <Link href="/insights" className={cls("/insights")}>
        <Icon d={items[4].icon} /> Kế hoạch
      </Link>
      <NewSaleButton variant="tab" />
    </nav>
  );
}
