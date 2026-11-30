import type { Metadata } from "next";
import "./globals.scss";

export const metadata: Metadata = {
  title: "CobblERP — Footwear Manufacturing ERP & MES",
  description:
    "CobblERP is an enterprise ERP and manufacturing execution system built for footwear production: from leather hide procurement to boxed shoe dispatch.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" data-carbon-theme="g100">
      <body>{children}</body>
    </html>
  );
}
