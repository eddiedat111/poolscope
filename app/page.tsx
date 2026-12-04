import { Trophy, Wallet, ShieldCheck, Bot } from "lucide-react";

export default function Home() {
  return (
    <main style={{ maxWidth: 880, margin: "0 auto", padding: "48px 24px" }}>
      <h1 style={{ display: "flex", alignItems: "center", gap: 12 }}>
        <Trophy size={32} /> Bounty Vault
      </h1>
      <p>
        Option A locked template. Contracts use OpenZeppelin, the bot talks to
        sponsor contracts through direct ABI calls or plain JSON-RPC, and the
        interface ships with Lucide icons. No extra packages beyond the locked
        set.
      </p>
      <ul style={{ lineHeight: 2 }}>
        <li>
          <ShieldCheck size={16} /> Fund a bounty into BountyVault
        </li>
        <li>
          <Bot size={16} /> Hunter submits a work hash, bot verifies on chain
        </li>
        <li>
          <Wallet size={16} /> Owner approves and the vault pays out
        </li>
      </ul>
      <p>
        Run <code>npm run bot:ping</code> to check the RPC endpoint, then set
        BOUNTY_VAULT_ADDRESS and run <code>npm run bot:read</code>.
      </p>
    </main>
  );
}
