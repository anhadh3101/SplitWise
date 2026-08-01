import type { Metadata } from "next";
import { Auth0Provider } from "@auth0/nextjs-auth0/client";
import { Geist, Geist_Mono } from "next/font/google";
import { auth0 } from "@/lib/auth0";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Splitwise",
  description: "Split expenses with your groups",
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const session = await auth0.getSession();

  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased light`}
    >
      <body className="flex h-dvh w-full flex-col overflow-hidden">
        <Auth0Provider user={session?.user}>
          <div className="flex min-h-0 flex-1 flex-col">{children}</div>
        </Auth0Provider>
      </body>
    </html>
  );
}
