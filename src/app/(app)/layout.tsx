import { JadeLogo } from "@/components/jade-logo";
import { Sidebar, TabBar } from "@/components/nav";
import { UserMenu } from "@/components/user-menu";

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <Sidebar />
      {/* Thanh trên cho mobile */}
      <header className="safe-top sticky top-0 z-10 border-b border-line bg-bg/85 backdrop-blur md:hidden">
        <div className="flex items-center justify-between px-4 py-2.5">
          <div className="flex min-w-0 items-center gap-2.5">
            <JadeLogo size={34} />
            <span className="truncate font-script text-[22px] font-bold leading-none">Phỉ Thúy Thiên Hường</span>
          </div>
          <UserMenu />
        </div>
      </header>
      <main className="md:pl-[336px]">
        <div className="mx-auto w-full max-w-[1480px] px-3 pb-32 pt-5 sm:px-4 md:pb-10 lg:px-5 lg:pt-6">{children}</div>
      </main>
      <TabBar />
    </>
  );
}
