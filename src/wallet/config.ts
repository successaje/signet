import { createConfig, http } from "wagmi";
import { injected } from "wagmi/connectors";
import { arbitrum, base, mainnet, optimism, polygon } from "wagmi/chains";

/**
 * Browser wallets only (MetaMask, Rabby, Coinbase extension…). Signet never holds keys:
 * a revoke is calldata built by code, sent to the user's own wallet to review and sign.
 */
export const wagmiConfig = createConfig({
  chains: [mainnet, base, arbitrum, optimism, polygon],
  connectors: [injected({ shimDisconnect: true })],
  transports: {
    [mainnet.id]: http(),
    [base.id]: http(),
    [arbitrum.id]: http(),
    [optimism.id]: http(),
    [polygon.id]: http(),
  },
  ssr: true,
});
