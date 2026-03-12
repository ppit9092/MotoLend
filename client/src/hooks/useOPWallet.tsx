/**
 * Custom OP_WALLET integration hook for React 18
 * 
 * Mirrors the official @btc-vision/walletconnect SDK behavior:
 *   - Detects window.opnet (confirmed from walletconnect/build/wallets/opwallet/controller.js)
 *   - Uses polling to wait for extension injection (extensions inject asynchronously)
 *   - API: requestAccounts(), getAccounts(), getPublicKey(), getBalance(), getChain()
 *   - Events: accountsChanged, chainChanged, disconnect via .on() / .removeListener()
 *   - Uses opnet SDK JSONRpcProvider for RPC
 */
import { createContext, useContext, useState, useCallback, useEffect, useRef, type ReactNode } from "react";
import { JSONRpcProvider } from "opnet";

// OP_NET RPC endpoints matched to chain enum values from official SDK
const RPC_ENDPOINTS: Record<string, { url: string; name: string }> = {
  BITCOIN_MAINNET: { url: "https://mainnet.opnet.org", name: "Bitcoin Mainnet" },
  BITCOIN_TESTNET: { url: "https://testnet.opnet.org", name: "Bitcoin Testnet" },
  BITCOIN_REGTEST: { url: "https://regtest.opnet.org", name: "Bitcoin Regtest" },
};

// Fallback simple network type for UI
type NetworkType = "mainnet" | "testnet" | "regtest";

interface WalletState {
  isConnected: boolean;
  isConnecting: boolean;
  isDetecting: boolean; // true while polling for extension
  walletDetected: boolean; // true once window.opnet found
  walletAddress: string | null;
  publicKey: string | null;
  btcBalance: number | null;
  networkType: NetworkType;
  chainEnum: string | null; // raw chain enum from wallet
  provider: JSONRpcProvider | null;
  error: string | null;
}

interface WalletContextType extends WalletState {
  connect: () => Promise<void>;
  disconnect: () => void;
  signTransaction: (txData: any) => Promise<any>;
  signPsbt: (psbtHex: string) => Promise<any>;
}

const defaultState: WalletState = {
  isConnected: false,
  isConnecting: false,
  isDetecting: true,
  walletDetected: false,
  walletAddress: null,
  publicKey: null,
  btcBalance: null,
  networkType: "testnet",
  chainEnum: null,
  provider: null,
  error: null,
};

const WalletContext = createContext<WalletContextType>({
  ...defaultState,
  connect: async () => {},
  disconnect: () => {},
  signTransaction: async () => null,
  signPsbt: async () => null,
});

/**
 * Get the OP_WALLET provider from window.opnet
 * The extension injects this property, confirmed by official SDK source code
 */
function getOPWalletProvider(): any {
  if (typeof window === "undefined") return null;
  
  // Primary: window.opnet (official OP_WALLET injection point)
  if ((window as any).opnet) {
    return (window as any).opnet;
  }
  
  return null;
}

/**
 * Convert chain enum string to our simple network type
 */
function chainEnumToNetworkType(chainEnum: string): NetworkType {
  if (chainEnum.includes("MAINNET")) return "mainnet";
  if (chainEnum.includes("REGTEST")) return "regtest";
  return "testnet";
}

/**
 * Create a JSONRpcProvider based on chain enum or fallback network type
 */
function createRpcProvider(chainEnum: string | null, networkType: NetworkType): JSONRpcProvider | null {
  try {
    if (chainEnum && RPC_ENDPOINTS[chainEnum]) {
      return new JSONRpcProvider(RPC_ENDPOINTS[chainEnum].url);
    }
    // Fallback to simple network type mapping
    const fallbackMap: Record<NetworkType, string> = {
      mainnet: "https://mainnet.opnet.org",
      testnet: "https://testnet.opnet.org",
      regtest: "https://regtest.opnet.org",
    };
    return new JSONRpcProvider(fallbackMap[networkType]);
  } catch (err) {
    console.warn("[MotoLend] Failed to create RPC provider:", err);
    return null;
  }
}

// Max polling attempts for extension detection (500ms intervals = 5 seconds total)
const MAX_DETECTION_ATTEMPTS = 10;
const DETECTION_INTERVAL_MS = 500;

export function WalletProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<WalletState>(defaultState);
  const pollingRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const attemptCountRef = useRef(0);
  const mountedRef = useRef(true);

  // --- Extension detection via polling ---
  useEffect(() => {
    mountedRef.current = true;

    const checkForWallet = () => {
      const provider = getOPWalletProvider();
      attemptCountRef.current += 1;

      console.log(
        `[MotoLend] Wallet detection attempt ${attemptCountRef.current}/${MAX_DETECTION_ATTEMPTS}:`,
        provider ? "FOUND window.opnet" : "NOT found"
      );

      if (provider) {
        // Extension found
        if (pollingRef.current) {
          clearInterval(pollingRef.current);
          pollingRef.current = null;
        }
        if (mountedRef.current) {
          setState(prev => ({
            ...prev,
            isDetecting: false,
            walletDetected: true,
          }));
        }
        console.log("[MotoLend] OP_WALLET extension detected. Provider methods:", 
          Object.keys(provider).filter(k => typeof provider[k] === 'function').join(', ')
        );
        return;
      }

      if (attemptCountRef.current >= MAX_DETECTION_ATTEMPTS) {
        // Give up polling
        if (pollingRef.current) {
          clearInterval(pollingRef.current);
          pollingRef.current = null;
        }
        if (mountedRef.current) {
          setState(prev => ({
            ...prev,
            isDetecting: false,
            walletDetected: false,
          }));
        }
        console.warn("[MotoLend] OP_WALLET not detected after polling. Is the extension installed and enabled?");
      }
    };

    // Wait for page load first (like official SDK)
    const startPolling = () => {
      // Check immediately
      checkForWallet();
      // Then poll at interval if not found yet
      if (!getOPWalletProvider() && attemptCountRef.current < MAX_DETECTION_ATTEMPTS) {
        pollingRef.current = setInterval(checkForWallet, DETECTION_INTERVAL_MS);
      }
    };

    if (document.readyState === "complete") {
      startPolling();
    } else {
      const onLoad = () => startPolling();
      window.addEventListener("load", onLoad, false);
      return () => {
        window.removeEventListener("load", onLoad);
        mountedRef.current = false;
        if (pollingRef.current) clearInterval(pollingRef.current);
      };
    }

    return () => {
      mountedRef.current = false;
      if (pollingRef.current) clearInterval(pollingRef.current);
    };
  }, []);

  // --- Initialize provider on mount (for RPC read calls even before wallet connect) ---
  useEffect(() => {
    const provider = createRpcProvider(null, state.networkType);
    if (provider) {
      setState(prev => ({ ...prev, provider }));
    }
  }, []); // Only on mount

  // --- Event listeners (set up once wallet is detected) ---
  useEffect(() => {
    if (!state.walletDetected) return;
    const opwallet = getOPWalletProvider();
    if (!opwallet || !opwallet.on) return;

    const handleAccountsChanged = (accounts: string[]) => {
      console.log("[MotoLend] accountsChanged event:", accounts);
      if (accounts.length === 0) {
        setState(prev => ({
          ...prev,
          isConnected: false,
          walletAddress: null,
          publicKey: null,
          btcBalance: null,
        }));
      } else {
        setState(prev => ({
          ...prev,
          walletAddress: accounts[0],
          isConnected: true,
        }));
      }
    };

    const handleDisconnect = () => {
      console.log("[MotoLend] disconnect event");
      setState(prev => ({
        ...prev,
        isConnected: false,
        walletAddress: null,
        publicKey: null,
        btcBalance: null,
        chainEnum: null,
      }));
    };

    const handleChainChanged = (chainInfo: any) => {
      console.log("[MotoLend] chainChanged event:", chainInfo);
      const enumVal = chainInfo?.enum || chainInfo;
      if (typeof enumVal === "string") {
        const networkType = chainEnumToNetworkType(enumVal);
        const provider = createRpcProvider(enumVal, networkType);
        setState(prev => ({
          ...prev,
          chainEnum: enumVal,
          networkType,
          provider: provider || prev.provider,
        }));
      }
    };

    try {
      opwallet.on("accountsChanged", handleAccountsChanged);
      opwallet.on("disconnect", handleDisconnect);
      opwallet.on("chainChanged", handleChainChanged);
      console.log("[MotoLend] Event listeners registered on window.opnet");
    } catch (e) {
      console.warn("[MotoLend] Failed to register event listeners:", e);
    }

    return () => {
      try {
        if (opwallet.removeListener) {
          opwallet.removeListener("accountsChanged", handleAccountsChanged);
          opwallet.removeListener("disconnect", handleDisconnect);
          opwallet.removeListener("chainChanged", handleChainChanged);
        }
      } catch {
        // cleanup silently
      }
    };
  }, [state.walletDetected]);

  // --- Auto-reconnect: check if wallet already has authorized accounts ---
  useEffect(() => {
    if (!state.walletDetected || state.isConnected || state.isConnecting) return;
    
    const tryAutoConnect = async () => {
      const opwallet = getOPWalletProvider();
      if (!opwallet || !opwallet.getAccounts) return;

      try {
        const accounts = await opwallet.getAccounts();
        console.log("[MotoLend] Auto-connect check, existing accounts:", accounts);
        if (accounts && accounts.length > 0) {
          // Wallet was previously authorized, reconnect silently
          console.log("[MotoLend] Auto-reconnecting to previously authorized wallet...");
          await performConnect(opwallet);
        }
      } catch (err) {
        console.warn("[MotoLend] Auto-connect check failed:", err);
      }
    };

    tryAutoConnect();
  }, [state.walletDetected]);

  // --- Core connect logic, extracted for reuse ---
  const performConnect = useCallback(async (opwallet: any) => {
    // Step 1: Request accounts
    let accounts: string[] = [];
    if (opwallet.requestAccounts) {
      accounts = await opwallet.requestAccounts();
      console.log("[MotoLend] requestAccounts() returned:", accounts);
    } else if (opwallet.connect) {
      const result = await opwallet.connect();
      accounts = result?.accounts || (result?.address ? [result.address] : []);
      console.log("[MotoLend] connect() returned:", result);
    }

    if (!accounts || accounts.length === 0) {
      setState(prev => ({
        ...prev,
        isConnecting: false,
        error: "No accounts returned. Please unlock your OP_WALLET.",
      }));
      return;
    }

    // Step 2: Get public key
    let publicKey: string | null = null;
    try {
      if (opwallet.getPublicKey) {
        publicKey = await opwallet.getPublicKey();
        console.log("[MotoLend] getPublicKey():", publicKey);
      }
    } catch (e) {
      console.warn("[MotoLend] getPublicKey() failed:", e);
    }

    // Step 3: Get chain info (like official SDK)
    let chainEnum: string | null = null;
    let networkType: NetworkType = "testnet";
    try {
      if (opwallet.getChain) {
        const chainInfo = await opwallet.getChain();
        console.log("[MotoLend] getChain():", chainInfo);
        chainEnum = chainInfo?.enum || null;
        if (chainEnum) {
          networkType = chainEnumToNetworkType(chainEnum);
        }
      }
    } catch (e) {
      console.warn("[MotoLend] getChain() failed:", e);
    }

    // Step 4: Get balance
    let btcBalance: number | null = null;
    try {
      if (opwallet.getBalance) {
        const balanceResult = await opwallet.getBalance();
        console.log("[MotoLend] getBalance():", balanceResult);
        const rawBalance = balanceResult?.total ?? balanceResult?.confirmed ?? null;
        if (rawBalance !== null && rawBalance !== undefined) {
          btcBalance = Number(rawBalance) / 1e8; // satoshis → BTC
        }
      }
    } catch (e) {
      console.warn("[MotoLend] getBalance() failed:", e);
    }

    // Step 5: Create provider for the detected chain
    const provider = createRpcProvider(chainEnum, networkType);

    setState(prev => ({
      ...prev,
      isConnected: true,
      isConnecting: false,
      walletAddress: accounts[0],
      publicKey,
      btcBalance,
      networkType,
      chainEnum,
      provider: provider || prev.provider,
      error: null,
    }));

    console.log("[MotoLend] Wallet connected successfully:", {
      address: accounts[0],
      publicKey,
      chainEnum,
      networkType,
      btcBalance,
    });
  }, []);

  // --- Public connect function ---
  const connect = useCallback(async () => {
    setState(prev => ({ ...prev, isConnecting: true, error: null }));

    const opwallet = getOPWalletProvider();

    if (!opwallet) {
      console.error("[MotoLend] window.opnet is not available. Extension not detected.");
      setState(prev => ({
        ...prev,
        isConnecting: false,
        error: "未检测到 OP_WALLET 扩展程序。请确保已安装并启用 OP_WALLET。",
      }));
      window.open(
        "https://chromewebstore.google.com/detail/op-wallet/opcgacpaimkaedhmagdmfjplacmhcafg",
        "_blank"
      );
      return;
    }

    try {
      await performConnect(opwallet);
    } catch (err: any) {
      const message = err?.message || "Failed to connect wallet";
      console.error("[MotoLend] Connection error:", err);
      setState(prev => ({
        ...prev,
        isConnecting: false,
        error: message.includes("User rejected")
          ? "用户取消了连接"
          : message.includes("not installed")
            ? "OP_WALLET 未安装"
            : `连接失败: ${message}`,
      }));
    }
  }, [performConnect]);

  // --- Disconnect ---
  const disconnect = useCallback(() => {
    const opwallet = getOPWalletProvider();
    try {
      if (opwallet?.disconnect) {
        opwallet.disconnect();
      }
    } catch {
      // silent
    }
    setState(prev => ({
      ...prev,
      isConnected: false,
      walletAddress: null,
      publicKey: null,
      btcBalance: null,
      chainEnum: null,
      error: null,
    }));
    console.log("[MotoLend] Wallet disconnected");
  }, []);

  // --- Sign transaction ---
  const signTransaction = useCallback(async (txData: any) => {
    const opwallet = getOPWalletProvider();
    if (!opwallet) throw new Error("Wallet not connected");
    if (opwallet.signTransaction) {
      return await opwallet.signTransaction(txData);
    }
    if (opwallet.signPsbt) {
      return await opwallet.signPsbt(txData);
    }
    throw new Error("Wallet does not support transaction signing");
  }, []);

  // --- Sign PSBT ---
  const signPsbt = useCallback(async (psbtHex: string) => {
    const opwallet = getOPWalletProvider();
    if (!opwallet) throw new Error("Wallet not connected");
    if (opwallet.signPsbt) {
      return await opwallet.signPsbt(psbtHex);
    }
    throw new Error("Wallet does not support PSBT signing");
  }, []);

  const value: WalletContextType = {
    ...state,
    connect,
    disconnect,
    signTransaction,
    signPsbt,
  };

  return (
    <WalletContext.Provider value={value}>
      {children}
    </WalletContext.Provider>
  );
}

export function useOPWallet() {
  return useContext(WalletContext);
}

export { type NetworkType };
