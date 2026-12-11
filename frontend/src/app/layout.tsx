import type { Metadata } from "next";
import { Inter, Noto_Sans_Devanagari } from "next/font/google";
import "./globals.css";
import { LanguageProvider } from "@/context/LanguageContext";
import { AuthProvider } from "@/context/AuthContext";
import { LocationProvider } from "@/context/LocationContext";
import { WeatherProvider } from "@/context/WeatherContext";
import { NotificationProvider } from "@/context/NotificationContext";
import AppShell from "@/components/AppShell";

const inter = Inter({ subsets: ["latin"], variable: "--font-inter" });
const devanagari = Noto_Sans_Devanagari({
  subsets: ["devanagari"],
  weight: ["400", "600", "700"],
  variable: "--font-devanagari",
});

export const metadata: Metadata = {
  title: "KrishiSetu Smart Agri | Integrated AI & Resource Platform",
  description:
    "Unified AI & Resource Platform for Indian Farmers: Crop Disease Detection, Crop Advisor, Yield Prediction, APMC Market Prices, Maharashtra DSS, Equipment Rental, Farm Jobs, Workers, and Multilingual Voice Advisory.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`${inter.variable} ${devanagari.variable}`}>
      <body
        className="min-h-screen font-sans antialiased"
        style={{
          fontFamily: "var(--font-inter), var(--font-devanagari), sans-serif",
        }}
      >
        <LanguageProvider>
          <AuthProvider>
            <LocationProvider>
              <WeatherProvider>
                <NotificationProvider>
                  <AppShell>{children}</AppShell>
                </NotificationProvider>
              </WeatherProvider>
            </LocationProvider>
          </AuthProvider>
        </LanguageProvider>
      </body>
    </html>
  );
}
