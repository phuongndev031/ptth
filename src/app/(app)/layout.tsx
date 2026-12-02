import { logout } from "@/actions/auth";
import { JadeLogo } from "@/components/jade-logo";
import { Sidebar, TabBar } from "@/components/nav";

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <Sidebar />
      {/* Thanh trên cho mobile */}
      <header className="sticky top-0 z-10 flex items-center justify-between border-b border-line bg-bg/85 px-4 py-3 backdrop-blur md:hidden">
        <div className="flex items-center gap-2.5">
          <JadeLogo size={32} />
          <span className="font-script text-xl font-bold leading-none">Phỉ Thúy Thiên Hường</span>
        </div>
        <form action={logout}>
          <button className="text-sm text-muted">Thoát</button>
        </form>
      </header>
      <main className="md:pl-[336px]">
        <div className="mx-auto w-full max-w-[1480px] px-3 pb-32 pt-5 sm:px-4 md:pb-10 lg:px-5 lg:pt-6">{children}</div>
      </main>
      <TabBar />
    </>
  );
}
