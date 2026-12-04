import type { ReactNode } from "react";
import Link from "next/link";
import { Waves } from "lucide-react";
import "./globals.css";

export const metadata = {
  title: "PoolScope — Solana LP Planner",
  description:
    "Plan Solana LP positions with the math shown: impermanent loss, fee income estimates, and breakeven price moves from CoinGecko Onchain data.",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>
        <header className="site-header">
          <div className="site-header-inner">
            <Link href="/" className="logo">
              <Waves size={26} color="#2dd4bf" />
              <span>
                PoolScope
                <span className="tag">Solana LP planner — math shown</span>
              </span>
            </Link>
            <nav className="site-nav">
              <Link href="/">Trending pools</Link>
              <Link href="/compare">Compare pools</Link>
            </nav>
          </div>
        </header>
        <main className="container">{children}</main>
        <footer className="site-footer">
          <div className="site-footer-inner">
            <span className="attribution">Data by Coingecko API</span>
            <span>Solana account data via public RPC (read-only).</span>
            <span>
              Estimates only — every number shows its assumptions. Not
              financial advice.
            </span>
          </div>
        </footer>
      </body>
    </html>
  );
}
