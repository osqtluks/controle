import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import { SCRIPT_APARENCIA } from "@/lib/aparencia";
import { SCRIPT_PANICO } from "@/lib/panico";

const geistSans = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });
const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });

export const metadata: Metadata = {
  // Disfarce: todas as abas e o app instalado se chamam "Roblox" (a tela de entrar fica neutra).
  title: { default: "Roblox", template: "Roblox" },
  icons: { icon: [{ url: "/icon.svg", type: "image/svg+xml" }, { url: "/icon-192.png", type: "image/png", sizes: "192x192" }] },
  description: "Vendas, estoque, contas e cultivo num lugar só.",
  appleWebApp: { capable: true, title: "Roblox", statusBarStyle: "black-translucent" },
};

export const viewport: Viewport = {
  themeColor: "#0b0d10",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    // suppressHydrationWarning: o script abaixo ajusta fonte/tema/classe antes do React assumir.
    <html lang="pt-BR" className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: SCRIPT_APARENCIA }} />
        <script dangerouslySetInnerHTML={{ __html: SCRIPT_PANICO }} />
      </head>
      <body className="flex min-h-full font-sans">{children}</body>
    </html>
  );
}
