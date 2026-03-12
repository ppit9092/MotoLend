/**
 * Hook: useOnChainData
 *
 * When wallet is connected, fetches on-chain data (token balances, contract state).
 * Falls back to the mock backend API data when wallet is disconnected.
 *
 * Currently, since lending contracts aren't deployed, the on-chain layer only
 * reads token balances. All other data comes from the mock backend in both modes.
 */

import { useQuery } from "@tanstack/react-query";
import { useOPWallet } from "./useOPWallet";
import { readTokenBalance, readTokenDecimals, fromTokenAmount, TOKEN_ADDRESS_MAP } from "@/lib/opnet";

// ---------------------------------------------------------------------------
// Wallet connection helper — re-exported for convenience
// ---------------------------------------------------------------------------
export function useWallet() {
  const ctx = useOPWallet();

  return {
    isConnected: ctx.isConnected,
    walletAddress: ctx.walletAddress,
    walletBalance: ctx.btcBalance != null ? { total: ctx.btcBalance * 1e8 } : null,
    connecting: ctx.isConnecting,
    isDetecting: ctx.isDetecting,
    walletDetected: ctx.walletDetected,
    provider: ctx.provider,
    networkType: ctx.networkType,
    error: ctx.error,
    openConnectModal: ctx.connect,
    disconnect: ctx.disconnect,
    // Provide address-like and network-like for contract interactions
    address: ctx.publicKey,
    network: ctx.networkType,
  };
}

// ---------------------------------------------------------------------------
// On-chain token balance query (only when connected)
// ---------------------------------------------------------------------------
export function useTokenBalance(symbol: string) {
  const { isConnected, walletAddress, provider, address, network } = useWallet();

  return useQuery({
    queryKey: ["onchain", "balance", symbol, walletAddress],
    queryFn: async () => {
      if (!address || !provider || !network) return null;
      const tokenAddr = TOKEN_ADDRESS_MAP[symbol];
      if (!tokenAddr) return null;

      try {
        const decimals = await readTokenDecimals(tokenAddr, provider, network as any);
        const rawBalance = await readTokenBalance(tokenAddr, address as any, provider, network as any);
        return {
          raw: rawBalance,
          formatted: fromTokenAmount(rawBalance, decimals),
          decimals,
        };
      } catch (err) {
        console.warn(`[useTokenBalance] Failed for ${symbol}:`, err);
        return null;
      }
    },
    enabled: isConnected && !!address && !!provider,
    staleTime: 30_000, // 30s — on-chain data can change
    refetchInterval: 60_000, // poll every 60s
  });
}

// ---------------------------------------------------------------------------
// BTC balance (from wallet)
// ---------------------------------------------------------------------------
export function useBtcBalance() {
  const { isConnected, walletBalance } = useWallet();

  if (!isConnected || !walletBalance) return null;
  return {
    total: walletBalance.total,
  };
}
