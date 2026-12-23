import type { Metadata } from "next";
import { IBM_Plex_Mono, Onest } from "next/font/google";
import "./globals.css";

// Both fonts carry Cyrillic and are self-hosted by Next at build time,
// so nothing is loaded from outside at runtime. Onest carries the whole
// interface, IBM Plex Mono the small service labels and numbering.
const onest = Onest({
  subsets: ["cyrillic", "latin"],
  weight: ["400", "500", "600", "700", "800"],
  variable: "--font-onest",
  display: "swap",
});

const mono = IBM_Plex_Mono({
  subsets: ["cyrillic", "latin"],
  weight: ["400", "500", "600"],
  variable: "--font-mono",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Протокол встречи: резюме и задачи из расшифровки",
  description:
    "Вставьте текст встречи и получите краткое резюме со списком задач, ответственными и сроками.",
  // The app is deployed on a service subdomain for review only.
  // robots.ts and the nginx X-Robots-Tag header close it as well.
  robots: { index: false, follow: false },
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="ru" className={`${onest.variable} ${mono.variable}`}>
      <body>{children}</body>
    </html>
  );
}
