interface PhantomProvider {
  isPhantom?: boolean;
  publicKey?: {
    toString(): string;
  };
  isConnected: boolean;
  connect(options?: { onlyIfTrusted?: boolean }): Promise<{ publicKey: { toString(): string } }>;
  disconnect(): Promise<void>;
  signTransaction(transaction: any): Promise<any>;
  signAllTransactions(transactions: any[]): Promise<any[]>;
  on(
    event: "accountChanged" | "disconnect" | "connect",
    callback: (args: any) => void
  ): void;
  removeListener?(
    event: "accountChanged" | "disconnect" | "connect",
    callback: (args: any) => void
  ): void;
  request(params: { method: string; params?: any }): Promise<any>;
}

interface Window {
  solana?: PhantomProvider;
  Buffer?: typeof Buffer;
  process?: typeof process;
}
