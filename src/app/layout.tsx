import { Inter, Plus_Jakarta_Sans } from "next/font/google";
import {ServerClock} from '@/components/server-clock';
import {NativeSpecialTheme} from '@/components/special-theme-native';
import {VisualHomologShell} from '@/components/visual-homolog-shell';
import type { Metadata, Viewport } from "next";
import Link from "next/link";
import { MapPin, Radio } from "lucide-react";
import {NativeSiteNavigation} from '@/components/site-navigation-native';
import {NativeCompareTray} from '@/components/compare-tray-native';
import { Pwa } from "@/components/pwa";
import "./globals.css";
export const metadata: Metadata = {
  metadataBase: new URL(
    process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000",
  ),
  title: {
    default: "Tá Rolando — Seu próximo rolê em Ipatinga",
    template: "%s | Tá Rolando",
  },
  description:
    "Não fique de fora. Saiba o que tá rolando! Shows, cultura, gastronomia e encontros em Ipatinga.",
  manifest: "/manifest.webmanifest",
  icons: {icon:'/icons/icon-192.png',apple:'/icons/icon-192.png'},
  openGraph: {
    title: "Tá Rolando — A Agenda de Eventos de Ipatinga",
    description: "Confira a programação da semana em Ipatinga e descubra shows, festas, feiras e outros rolês perto de você.",
    images: [{ url: "https://tarolandoipatinga.com.br/icons/icon-512.png", width: 512, height: 512, alt: "Ícone oficial do Tá Rolando" }],
    url: "https://tarolandoipatinga.com.br/",
    locale: "pt_BR",
    type: "website",
  },
  appleWebApp: {
    capable: true,
    title: "Tá Rolando",
    statusBarStyle: "black-translucent",
  },
};
const fontBody = Inter({ subsets: ["latin"], variable: "--font-body" });
const fontDisplay = Plus_Jakarta_Sans({ subsets: ["latin"], weight: ["600", "700", "800"], variable: "--font-display" });
export const viewport: Viewport = { themeColor: "#0B0B12" };
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR" className={`${fontBody.variable} ${fontDisplay.variable}`}>
      <body>
        <a href="#main" className="skip">
          Pular para o conteúdo
        </a>
        <header className="site-header">
          <div className="shell nav site-nav">
            <Link href="/" className="logo" aria-label="Tá Rolando, início">
              <Radio size={27} /> tá rolando
            </Link>
            <span className="location">
              <MapPin size={14} /> Ipatinga, MG
            </span>
            <NativeSiteNavigation/>
          </div>
        </header>
        <main id="main"><VisualHomologShell/><NativeSpecialTheme/>{children}</main>
        <footer className="shell">
          <Link className="logo" href="/">
            tá rolando
          </Link>
          <p>
            Feito para quem vive a cidade.
            <br />
            Ipatinga · Vale do Aço · MG
          </p>
          <Link href="/privacidade">Privacidade</Link>
          <span>Não fique de fora. ♡</span>
        </footer>
        <NativeCompareTray/>
        <Pwa /><ServerClock/>
      </body>
    </html>
  );
}

