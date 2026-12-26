import type { Metadata, Viewport } from "next";
import { ServiceWorker } from "@/components/service-worker";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "Suivi Hifdh", template: "%s · Suivi Hifdh" },
  description: "Carnet personnel de mémorisation et de révision du Coran.",
  appleWebApp: { capable: true, title: "Hifdh", statusBarStyle: "default" },
  icons: { icon: "/icones/icone-192.png", apple: "/icones/apple-touch-icon.png" },
  robots: { index: false, follow: false },
};

export const viewport: Viewport = { themeColor: "#f8f4ea", viewportFit: "cover" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="fr" dir="ltr">
      <body className="min-h-dvh antialiased">
        {children}
        <ServiceWorker />
      </body>
    </html>
  );
}
