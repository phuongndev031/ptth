import type { Metadata, Viewport } from "next";
import { Cormorant_Garamond, Dancing_Script, Inter, Nunito } from "next/font/google";
import "./globals.css";

const inter = Inter({ subsets: ["latin", "vietnamese"], variable: "--font-inter" });
const soft = Nunito({ subsets: ["latin", "vietnamese"], weight: ["600", "700", "800"], variable: "--font-nunito" });
const script = Dancing_Script({ subsets: ["latin", "vietnamese"], weight: ["500", "600", "700"], variable: "--font-script" });
const cormorant = Cormorant_Garamond({
  subsets: ["latin", "vietnamese"],
  weight: ["500", "600", "700"],
  variable: "--font-cormorant",
});

export const metadata: Metadata = {
  title: "Phỉ Thúy Thiên Hường · Quản lý doanh thu",
  description: "Quản lý doanh thu cửa hàng ngọc phỉ thúy",
};
export const viewport: Viewport = { themeColor: "#0e4d3a", width: "device-width", initialScale: 1, viewportFit: "cover" };

// Đặt giao diện sáng/tối trước khi vẽ để không bị nháy
const THEME_SCRIPT = `(function(){try{var p=localStorage.getItem("theme");var d=p==="dark"||(p!=="light"&&matchMedia("(prefers-color-scheme: dark)").matches);document.documentElement.dataset.theme=d?"dark":"light";if(localStorage.getItem("sb")==="1")document.documentElement.dataset.sb="collapsed"}catch(e){}})()`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="vi" suppressHydrationWarning className={`${inter.variable} ${cormorant.variable} ${script.variable} ${soft.variable}`}>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
      </head>
      <body>{children}</body>
    </html>
  );
}
