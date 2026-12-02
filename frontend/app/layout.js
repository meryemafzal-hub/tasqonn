import { Inter, JetBrains_Mono } from "next/font/google";
import "./globals.css";
import { Toaster } from "@/components/ui/sonner";
import { ThemeProvider } from "@/components/theme-provider";
import PageTransition from "@/components/PageTransition";
import MeshBackground from "@/components/shell/MeshBackground";
import ConnectionBanner from "@/components/ConnectionBanner";

const inter = Inter({
  variable: "--font-sans",
  subsets: ["latin"],
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  variable: "--font-mono",
  subsets: ["latin"],
  display: "swap",
});

export const metadata = {
  title: "TasqOn — Task management with proof",
  description:
    "TasqOn combines Kanban boards with built-in evidence verification and anomaly detection — so your team's progress is real, not reported.",
};

export default function RootLayout({ children }) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`${inter.variable} ${jetbrainsMono.variable} h-full antialiased`}
    >
      <body className="relative min-h-full flex flex-col">
        <ThemeProvider>
          <MeshBackground />
          <ConnectionBanner />
          <PageTransition>{children}</PageTransition>
          <Toaster theme="dark" richColors closeButton position="top-right" duration={3000} />
        </ThemeProvider>
      </body>
    </html>
  );
}
