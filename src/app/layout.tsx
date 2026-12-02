import type { Metadata } from "next";
import { IBM_Plex_Sans, Plus_Jakarta_Sans } from "next/font/google";
import { SmoothScroll } from "@/components/ui/SmoothScroll";
import { Toaster } from "@/components/ui/Toast";
import { StoreHydrator } from "@/store/hydration";
import "./globals.css";

const plex = IBM_Plex_Sans({
  subsets: ["latin"],
  weight: ["500", "600", "700"],
  variable: "--font-plex",
});

const jakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-jakarta",
});

export const metadata: Metadata = {
  title: "Pantau Pesisir",
  description: "Prototipe pemantauan air tanah dan banjir rob pesisir Kota Semarang",
  icons: {
    icon: "/images/logo-pantau-pesisir-a.png",
    apple: "/images/logo-pantau-pesisir-a.png",
  },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="id" className={`${plex.variable} ${jakarta.variable} antialiased`}>
      <body className="min-h-screen">
        <StoreHydrator />
        <SmoothScroll />
        {children}
        <Toaster />
      </body>
    </html>
  );
}
