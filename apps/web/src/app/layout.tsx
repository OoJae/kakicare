import type { Metadata } from "next";
import { Inter, Noto_Sans_SC } from "next/font/google";
import { MockBadge } from "@/components/dev/MockBadge";
import "./globals.css";

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
});

const notoSansSC = Noto_Sans_SC({
  variable: "--font-noto-sc",
  subsets: ["latin"],
  weight: ["400", "500", "700"],
});

export const metadata: Metadata = {
  title: "KakiCare — Ah Gong's Guardian",
  description:
    "A proactive, dialect-fluent voice guardian for Singaporean seniors.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className={`${inter.variable} ${notoSansSC.variable} antialiased`}>
        {children}
        <MockBadge />
      </body>
    </html>
  );
}
