import type { Metadata } from "next";
import { Bricolage_Grotesque, Plus_Jakarta_Sans, JetBrains_Mono } from "next/font/google";
import "./globals.css";

  const bricolage = Bricolage_Grotesque({
    variable: "--font-display",
    subsets: ["latin"],
    weight: ["400", "500", "600", "700", "800"],
  });

    const jakarta = Plus_Jakarta_Sans({
      variable: "--font-sans",
      subsets: ["latin"],
      weight: ["400", "500", "600", "700", "800"],
    });

    const jetbrains = JetBrains_Mono({
      variable: "--font-mono",
      subsets: ["latin"],
      weight: ["400", "500", "600", "700"],
    });

    export const metadata: Metadata = {
      title: "EventHub — Campus Events, Team Ready",
      description:
        "Discover campus events, register your team, check in with QR passes, and showcase verified achievements.",
    };

    export default function RootLayout({ children }: LayoutProps<"/">) {
    return(
    <html
      lang = "en"
      className = {`${bricolage.variable} ${jakarta.variable} ${jetbrains.variable}`}
  >
      <body className="min-h-screen bg-bg text-ink font-sans antialiased selection:bg-accent selection:text-bg">
        {children}
      </body>
    </html >
  );
}
