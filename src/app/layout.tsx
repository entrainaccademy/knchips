import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "KN Chips ERP", template: "%s · KN Chips ERP" },
  description: "KN Chips operations ERP demo",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className="h-full antialiased">
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}
