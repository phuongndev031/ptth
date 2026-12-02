import { Suspense } from "react";
import { NavProgress } from "@/components/nav-progress";
import { BatchProvider } from "@/components/batch-context";
import { DueBell } from "@/components/due-bell";
import { JadeLogo } from "@/components/jade-logo";
import { Sidebar, TabBar } from "@/components/nav";
import { UserMenu } from "@/components/user-menu";
import { todayVN } from "@/lib/period";
import { batchOptions, getDueAlerts } from "@/lib/queries";

export const dynamic = "force-dynamic";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const [due, batches] = await Promise.all([getDueAlerts(todayVN()).catch(() => []), batchOptions().catch(() => [])]);
  return (
    <BatchProvider options={batches}>
      <Suspense fallback={null}>
        <NavProgress />
      </Suspense>
      <Sidebar />
      {/* Thanh trên cho mobile */}
      <header className="safe-top sticky top-0 z-10 border-b border-line bg-bg/85 backdrop-blur lg:hidden">
        <div className="flex items-center justify-between px-4 py-2.5">
          <div className="flex min-w-0 items-center gap-2.5">
            <JadeLogo size={34} />
            <span className="truncate font-script text-[22px] font-bold leading-none">Phỉ Thúy Thiên Hường</span>
          </div>
          <UserMenu />
        </div>
      </header>
      <main className="app-main">
        <div className="mx-auto w-full max-w-[1480px] px-3 pb-32 pt-5 sm:px-5 md:px-8 lg:px-5 lg:pb-10 lg:pt-6">{children}</div>
      </main>
      <TabBar />
      <DueBell items={due} />
    </BatchProvider>
  );
}
