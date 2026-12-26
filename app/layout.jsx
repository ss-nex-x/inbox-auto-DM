import "./globals.css";
import "./theme.css";
import { Inter } from "next/font/google";
import AuthGuard from "@/components/AuthGuard";

const inter = Inter({ subsets: ["latin"] });

export const metadata = {
  title: "Inbox Automation DM — Instagram Auto-DM Dashboard",
  description:
    "Automatically send Instagram DMs when someone comments a keyword on your Reels. Keyword-triggered DM automation for creators and agencies.",
};

export default function RootLayout({ children }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className={inter.className}>
        <AuthGuard>{children}</AuthGuard>
      </body>
    </html>
  );
}
