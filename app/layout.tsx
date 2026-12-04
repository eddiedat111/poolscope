import type { ReactNode } from "react";
import "./globals.css";

export const metadata = {
  title: "Hackathon A — Bounty Vault",
  description: "Option A locked template: OpenZeppelin, viem, Hardhat, Next.js",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
