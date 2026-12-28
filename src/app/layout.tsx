import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "YNK MEDIA HUB",
  description: "Kiến Tạo Nội Dung – Dẫn Lối Thành Công",
  robots: { index: false, follow: false },
};

const themeScript = `try{var t=localStorage.getItem("ynk-mood-theme")||"midnight";document.documentElement.setAttribute("data-theme",t)}catch(e){}`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="vi" data-theme="midnight" suppressHydrationWarning>
      <head><script dangerouslySetInnerHTML={{ __html: themeScript }} /></head>
      <body>{children}</body>
    </html>
  );
}
