import { useState, useEffect, useCallback } from "react";

interface WalletState {
  publicKey: string | null;
  isConnected: boolean;
  isLoading: boolean;
  error: string | null;
}

export const useWallet = () => {
  const [walletState, setWalletState] = useState<WalletState>({
    publicKey: null,
    isConnected: false,
    isLoading: false,
    error: null,
  });

  // Check if Phantom is installed
  const isPhantomInstalled = (): boolean => {
    if (typeof window === "undefined") return false;
    
    const provider = (window as any).solana;
    return provider && (provider.isPhantom || provider._isPhantom);
  };

  // Connect to Phantom wallet
  const connectWallet = useCallback(async () => {
    if (!isPhantomInstalled()) {
      setWalletState((prev) => ({
        ...prev,
        error:
          "Phantom wallet is not installed. Please install it from https://phantom.app",
      }));
      return;
    }

    setWalletState((prev) => ({ ...prev, isLoading: true, error: null }));

    try {
      const provider = (window as any).solana;

      if (!provider) {
        throw new Error("Phantom wallet provider not found");
      }

      // Request connection with explicit options
      const response = await provider.connect({ onlyIfTrusted: false });
      
      if (!response || !response.publicKey) {
        throw new Error("Connection failed: No public key returned");
      }

      const publicKey = response.publicKey.toString();

      setWalletState({
        publicKey,
        isConnected: true,
        isLoading: false,
        error: null,
      });
    } catch (error: any) {
      console.error("Wallet connection error:", error);
      setWalletState({
        publicKey: null,
        isConnected: false,
        isLoading: false,
        error: error?.message || "Failed to connect wallet. Please try again.",
      });
    }
  }, []);

  // Disconnect wallet
  const disconnectWallet = useCallback(async () => {
    if (!isPhantomInstalled()) {
      return;
    }

    try {
      const provider = (window as any).solana;
      if (provider && provider.disconnect) {
        await provider.disconnect();
      }

      setWalletState({
        publicKey: null,
        isConnected: false,
        isLoading: false,
        error: null,
      });
    } catch (error: any) {
      console.error("Wallet disconnect error:", error);
      setWalletState((prev) => ({
        ...prev,
        error: error?.message || "Failed to disconnect wallet",
      }));
    }
  }, []);

  // Check if already connected on mount and wait for Phantom
  useEffect(() => {
    if (typeof window === "undefined") {
      return;
    }

    let provider: any = null;
    let cleanup: (() => void) | null = null;
    let checkInterval: NodeJS.Timeout | null = null;

    const setupListeners = async () => {
      if (!isPhantomInstalled()) {
        return;
      }

      provider = (window as any).solana;
      if (!provider) {
        return;
      }

      // Check if already connected - this handles refresh scenarios
      if (provider.isConnected && provider.publicKey) {
        const publicKeyStr = provider.publicKey.toString();
        setWalletState({
          publicKey: publicKeyStr,
          isConnected: true,
          isLoading: false,
          error: null,
        });
        return; // Already connected, no need to reconnect
      }

      // Try to reconnect automatically if wallet was previously connected
      // This uses onlyIfTrusted to reconnect without showing a popup
      try {
        if (provider.connect && typeof provider.connect === 'function') {
          const response = await provider.connect({ onlyIfTrusted: true });
          if (response && response.publicKey) {
            const publicKeyStr = response.publicKey.toString();
            setWalletState({
              publicKey: publicKeyStr,
              isConnected: true,
              isLoading: false,
              error: null,
            });
            return; // Successfully reconnected
          }
        }
      } catch (error) {
        // Silent fail - wallet wasn't previously connected or user rejected
        // This is expected behavior, so we don't set an error
        console.log("No previous wallet connection found");
      }

      // Listen for account changes
      const handleAccountChange = (publicKey: { toString(): string } | null) => {
        if (publicKey) {
          const newPublicKey = publicKey.toString();
          setWalletState((prev) => {
            // Just update the state - let MainPage handle the reload
            return {
              ...prev,
              publicKey: newPublicKey,
              isConnected: true,
              isLoading: false,
            };
          });
        } else {
          setWalletState({
            publicKey: null,
            isConnected: false,
            isLoading: false,
            error: null,
          });
        }
      };

      // Listen for disconnect
      const handleDisconnect = () => {
        setWalletState({
          publicKey: null,
          isConnected: false,
          isLoading: false,
          error: null,
        });
      };

      // Listen for connect event
      const handleConnect = () => {
        if (provider.publicKey) {
          setWalletState({
            publicKey: provider.publicKey.toString(),
            isConnected: true,
            isLoading: false,
            error: null,
          });
        }
      };

      // Add event listeners
      provider.on("accountChanged", handleAccountChange);
      provider.on("disconnect", handleDisconnect);
      provider.on("connect", handleConnect);

      cleanup = () => {
        if (provider && provider.removeListener) {
          provider.removeListener("accountChanged", handleAccountChange);
          provider.removeListener("disconnect", handleDisconnect);
          provider.removeListener("connect", handleConnect);
        }
      };
    };

    // Check immediately
    setupListeners().catch(console.error);

    // Also check after short delays in case Phantom loads late
    const timeout1 = setTimeout(() => setupListeners().catch(console.error), 100);
    const timeout2 = setTimeout(() => setupListeners().catch(console.error), 500);
    const timeout3 = setTimeout(() => setupListeners().catch(console.error), 1000);

    // Poll every 2 seconds for the first 10 seconds to catch late connections
    let pollCount = 0;
    checkInterval = setInterval(() => {
      if (pollCount < 5) {
        setupListeners().catch(console.error);
        pollCount++;
      } else {
        if (checkInterval) clearInterval(checkInterval);
      }
    }, 2000);

    return () => {
      clearTimeout(timeout1);
      clearTimeout(timeout2);
      clearTimeout(timeout3);
      if (checkInterval) clearInterval(checkInterval);
      if (cleanup) {
        cleanup();
      }
    };
  }, []);

  // Format address for display
  const formatAddress = useCallback((address: string | null): string => {
    if (!address) return "";
    if (address.length <= 8) return address;
    return `${address.slice(0, 4)}...${address.slice(-4)}`;
  }, []);

  return {
    ...walletState,
    connectWallet,
    disconnectWallet,
    formatAddress,
    isPhantomInstalled: isPhantomInstalled(),
  };
};
