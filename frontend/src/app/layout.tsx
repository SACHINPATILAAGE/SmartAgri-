import type { Metadata } from "next";
import { Inter, Noto_Sans_Devanagari } from "next/font/google";
import "./globals.css";
import { LanguageProvider } from "@/context/LanguageContext";
import { AuthProvider } from "@/context/AuthContext";
import Navbar from "@/components/Navbar";

const inter = Inter({ subsets: ["latin"], variable: "--font-inter" });
const devanagari = Noto_Sans_Devanagari({
  subsets: ["devanagari"],
  weight: ["400", "600", "700"],
  variable: "--font-devanagari",
});

export const metadata: Metadata = {
  title: "KisanYatra | Integrated Smart Agriculture Platform for Maharashtra",
  description:
    "AI-powered Maharashtra Smart Digital Agriculture Platform: Crop Disease Detection, Crop DSS, Yield Prediction, APMC Market Price Prediction, Equipment Rental Map, Worker Connect, and Multilingual Voice Advisory.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`${inter.variable} ${devanagari.variable}`}>
      <body className="min-h-screen font-sans antialiased" style={{ fontFamily: "var(--font-inter), var(--font-devanagari), sans-serif" }}>
        <LanguageProvider>
          <AuthProvider>
            <Navbar />
            <main className="mx-auto max-w-7xl px-4 py-6">{children}</main>
          </AuthProvider>
        </LanguageProvider>
      </body>
    </html>
  );
}
