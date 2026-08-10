import type { Metadata } from "next";
import "./globals.css";
import { fontVariables } from "./fonts";

export const metadata: Metadata = {
  title: "Aneka Snack — Back Office",
  description: "Sistem inventory & penjualan Aneka Snack Minang",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="id" suppressHydrationWarning>
      <head>
        {/* Cegah kedip tema saat first paint (baca localStorage sebelum hydrate). */}
        <script
          dangerouslySetInnerHTML={{
            __html: `try{var m=localStorage.getItem('asnack.theme');if(m==='dark'||(!m&&matchMedia('(prefers-color-scheme:dark)').matches))document.documentElement.classList.add('dark')}catch(e){}`,
          }}
        />
      </head>
      <body className={fontVariables}>{children}</body>
    </html>
  );
}
