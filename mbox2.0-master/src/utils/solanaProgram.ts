import { Program, AnchorProvider, BN } from "@coral-xyz/anchor";
import type { Idl } from "@coral-xyz/anchor";
import {
  Connection,
  PublicKey,
  SystemProgram,
  Transaction,
} from "@solana/web3.js";
import {
  TOKEN_PROGRAM_ID,
  getAssociatedTokenAddress,
  getAccount,
  getMint,
} from "@solana/spl-token";
import { Buffer } from "buffer";
// Import IDL - Vite will handle JSON imports correctly
import idlJson from "./idl/cycle_contract.json";

// Type the IDL properly
// Ensure we're using the IDL as-is without any transformations
const idl = idlJson as Idl;

// Program ID - validate it's a valid PublicKey
export const PROGRAM_ID = (() => {
  try {
    return new PublicKey("3Hm8UuHLTrPFU8tvUYDX8ZkzYRszYbVLEJozTBGsXYDJ");
  } catch (error) {
    console.error("Invalid PROGRAM_ID:", error);
    throw new Error("Invalid program ID configuration");
  }
})();

// Global Account PDA - the program's global state PDA
// Found by searching for accounts with Global discriminator owned by the program
export const GLOBAL_ACCOUNT_PDA = new PublicKey(
  "5jwRskNPJoayMNWPdz3VuVkBp3qyHK6G9LJ5xdLMnPWz"
);

// Wallet adapter interface - matches Anchor's expected wallet interface
export interface WalletAdapter {
  publicKey: PublicKey;
  signTransaction(transaction: Transaction): Promise<Transaction>;
  signAllTransactions(transactions: Transaction[]): Promise<Transaction[]>;
}

// Get the program instance
export const getProgram = (
  connection: Connection,
  wallet: WalletAdapter
): Program => {
  // Validate wallet
  if (!wallet || !wallet.publicKey) {
    throw new Error("Invalid wallet: publicKey is required");
  }
  if (!wallet.signTransaction || typeof wallet.signTransaction !== "function") {
    throw new Error("Invalid wallet: signTransaction is required");
  }
  if (
    !wallet.signAllTransactions ||
    typeof wallet.signAllTransactions !== "function"
  ) {
    throw new Error("Invalid wallet: signAllTransactions is required");
  }

  // Validate publicKey is a valid PublicKey instance
  if (!(wallet.publicKey instanceof PublicKey)) {
    throw new Error("Invalid wallet: publicKey must be a PublicKey instance");
  }

  // Validate publicKey is properly initialized (has _bn property)
  try {
    const publicKeyStr = wallet.publicKey.toString();
    if (!publicKeyStr || publicKeyStr.length < 32) {
      throw new Error(
        "Invalid public key: publicKey is not properly initialized"
      );
    }
  } catch (error: any) {
    throw new Error(`Invalid public key: ${error.message}`);
  }

  // Validate connection
  if (!connection) {
    throw new Error("Invalid connection: connection is required");
  }

  // Validate PROGRAM_ID
  if (!PROGRAM_ID || !(PROGRAM_ID instanceof PublicKey)) {
    throw new Error(
      "Invalid PROGRAM_ID: program ID is not properly initialized"
    );
  }

  // Validate PROGRAM_ID is properly initialized
  try {
    const programIdStr = PROGRAM_ID.toString();
    if (!programIdStr || programIdStr.length < 32) {
      throw new Error(
        "Invalid program ID: PROGRAM_ID is not properly initialized"
      );
    }
  } catch (error: any) {
    throw new Error(`Invalid program ID: ${error.message}`);
  }

  // Validate IDL
  if (!idl) {
    throw new Error("Invalid IDL: IDL is not loaded");
  }

  // Validate IDL structure
  if (typeof idl !== "object" || !idl) {
    throw new Error("Invalid IDL: IDL must be a valid object");
  }

  // Use IDL directly - old format for Anchor 0.29.0
  const idlToUse = idl;

  // Log IDL structure for debugging
  console.log("IDL structure check:", {
    name: (idlToUse as any).name,
    version: (idlToUse as any).version,
    hasAccounts: Array.isArray(idlToUse.accounts),
    accountsLength: idlToUse.accounts?.length,
    instructionsLength: (idlToUse as any).instructions?.length,
    accountNames: idlToUse.accounts?.map((acc: any) => acc.name),
  });

  // Create a proper wallet object for Anchor
  const publicKeyValue = wallet.publicKey;

  // Validate publicKey one more time before using it
  if (!publicKeyValue || !(publicKeyValue instanceof PublicKey)) {
    throw new Error(
      "Invalid wallet: publicKey is not a valid PublicKey instance"
    );
  }

  // Create anchor wallet with properly bound methods
  // Ensure methods are properly bound and validated
  if (!wallet.signTransaction || typeof wallet.signTransaction !== "function") {
    throw new Error(
      "Wallet signTransaction method is not available or invalid"
    );
  }
  if (
    !wallet.signAllTransactions ||
    typeof wallet.signAllTransactions !== "function"
  ) {
    throw new Error(
      "Wallet signAllTransactions method is not available or invalid"
    );
  }

  const anchorWallet = {
    publicKey: publicKeyValue,
    signTransaction: async (transaction: Transaction): Promise<Transaction> => {
      try {
        if (!transaction) {
          throw new Error("Transaction is undefined");
        }
        const result = await wallet.signTransaction(transaction);
        if (!result) {
          throw new Error("Transaction signing returned undefined");
        }
        return result;
      } catch (error: any) {
        console.error("Error in signTransaction:", error);
        throw new Error(
          `Failed to sign transaction: ${error.message || error.toString()}`
        );
      }
    },
    signAllTransactions: async (
      transactions: Transaction[]
    ): Promise<Transaction[]> => {
      try {
        if (!transactions || !Array.isArray(transactions)) {
          throw new Error("Transactions array is invalid");
        }
        const result = await wallet.signAllTransactions(transactions);
        if (!result || !Array.isArray(result)) {
          throw new Error("Transaction signing returned invalid result");
        }
        return result;
      } catch (error: any) {
        console.error("Error in signAllTransactions:", error);
        throw new Error(
          `Failed to sign transactions: ${error.message || error.toString()}`
        );
      }
    },
  };

  try {
    const provider = new AnchorProvider(
      connection,
      anchorWallet as any,
      AnchorProvider.defaultOptions()
    );

    // Validate provider was created successfully
    if (!provider) {
      throw new Error("Failed to create AnchorProvider");
    }

    // Create program with old-style IDL format
    // Anchor 0.29.0 expects: new Program(idl, programId, provider)
    console.log("Creating Program with:", {
      programId: PROGRAM_ID.toString(),
      idlName: (idlToUse as any).name,
      accountsCount: idlToUse.accounts?.length,
      instructionsCount: (idlToUse as any).instructions?.length,
    });

    const program = new Program(idlToUse, PROGRAM_ID, provider);

    // Validate program was created
    if (!program) {
      throw new Error("Failed to create Program instance");
    }

    return program;
  } catch (error: any) {
    console.error("Error creating program:", error);
    console.error("Program creation details:", {
      programId: PROGRAM_ID.toString(),
      walletPublicKey: wallet.publicKey.toString(),
      connection: connection.rpcEndpoint,
      idlName: (idlToUse as any).name,
      errorStack: error.stack,
      errorMessage: error.message,
    });

    throw new Error(
      `Failed to create program: ${error.message || error.toString()}`
    );
  }
};

// Derive user account PDA
// Seeds: ["user", user_pubkey]
// CRITICAL: Must match Rust program exactly:
// Rust: seeds = [b"user", user.key().as_ref()]
// Frontend: [Buffer.from("user"), walletPublicKey.toBuffer()]
export const getUserAccountPDA = (
  userPublicKey: PublicKey
): [PublicKey, number] => {
  const seeds = [Buffer.from("user"), userPublicKey.toBuffer()];
  const [pda, bump] = PublicKey.findProgramAddressSync(seeds, PROGRAM_ID);

  // Debug logging for critical PDA derivation
  if (process.env.NODE_ENV === "development") {
    console.log("PDA Derivation:", {
      seeds: ["user", userPublicKey.toString()],
      programId: PROGRAM_ID.toString(),
      derivedPDA: pda.toString(),
      bump: bump,
      seedBytes: {
        seed1: Buffer.from("user").toString("hex"),
        seed2: userPublicKey.toBuffer().toString("hex"),
      },
    });
  }

  return [pda, bump];
};

// Derive position PDA
export const getPositionPDA = (
  buyer: PublicKey,
  cycleIndex: BN
): [PublicKey, number] => {
  return PublicKey.findProgramAddressSync(
    [buyer.toBuffer(), cycleIndex.toArrayLike(Buffer, "le", 8)],
    PROGRAM_ID
  );
};

// Derive vault PDA
export const getVaultPDA = (global: PublicKey): [PublicKey, number] => {
  return PublicKey.findProgramAddressSync(
    [Buffer.from("vault"), global.toBuffer()],
    PROGRAM_ID
  );
};

// Get the known Global PDA
// The Global PDA is: 5jwRskNPJoayMNWPdz3VuVkBp3qyHK6G9LJ5xdLMnPWz
export const getGlobalPDA = (): PublicKey => {
  return GLOBAL_ACCOUNT_PDA;
};

// Get the global account PDA
// Returns the known Global PDA address
export const findGlobalAccount = async (
  connection: Connection
): Promise<PublicKey> => {
  try {
    // Verify the global PDA exists on-chain
    const accountInfo = await connection.getAccountInfo(GLOBAL_ACCOUNT_PDA);
    if (accountInfo) {
      console.log("Global PDA found:", GLOBAL_ACCOUNT_PDA.toString());
    } else {
      console.warn(
        "Global PDA not found on-chain, but returning address anyway"
      );
    }
    return GLOBAL_ACCOUNT_PDA;
  } catch (error) {
    console.error("Error checking global PDA:", error);
    return GLOBAL_ACCOUNT_PDA;
  }
};

// Check if user account exists
export const checkUserAccountExists = async (
  connection: Connection,
  userPublicKey: PublicKey
): Promise<boolean> => {
  try {
    const [userAccountPDA] = getUserAccountPDA(userPublicKey);
    console.log(
      `Checking if user account exists for wallet: ${userPublicKey.toString()}`
    );
    console.log(`Derived PDA: ${userAccountPDA.toString()}`);

    // Add retry logic for RPC reliability
    let retries = 3;
    let accountInfo = null;
    let lastError: any = null;

    while (retries > 0) {
      try {
        accountInfo = await connection.getAccountInfo(userAccountPDA);
        lastError = null;
        break; // Success, exit loop
      } catch (rpcError) {
        lastError = rpcError;
        retries--;
        console.warn(
          `RPC error checking account, retries left: ${retries}`,
          rpcError
        );
        if (retries > 0) {
          await new Promise((resolve) => setTimeout(resolve, 500)); // Wait 500ms before retry
        }
      }
    }

    // If all retries failed, log the error but don't return false immediately
    // This prevents existing users from seeing the initialize button due to RPC issues
    if (lastError) {
      console.error(
        "All retries failed for checkUserAccountExists:",
        lastError
      );
      // Return false only if we're confident the RPC is working but account doesn't exist
      // For now, we return false but the retry logic should help
    }

    const exists = accountInfo !== null;

    console.log(`Account exists: ${exists}`);
    if (accountInfo) {
      console.log(`Account owner: ${accountInfo.owner.toString()}`);
      console.log(`Account data length: ${accountInfo.data.length}`);
    }

    return exists;
  } catch (error) {
    console.error("Error checking user account:", error);
    return false;
  }
};

// Initialize user
export const initializeUser = async (
  program: Program,
  userPublicKey: PublicKey,
  level1: PublicKey,
  level2: PublicKey,
  level3: PublicKey,
  wallet: WalletAdapter, // Wallet adapter for signing
  level1Wallet?: PublicKey, // Optional: wallet addresses for debugging
  level2Wallet?: PublicKey,
  level3Wallet?: PublicKey
): Promise<string> => {
  try {
    // Validate inputs
    if (!userPublicKey) {
      throw new Error("User public key is required");
    }

    if (!level1 || !level2 || !level3) {
      throw new Error("Referral levels (level1, level2, level3) are required");
    }

    const [userAccountPDA, bump] = getUserAccountPDA(userPublicKey);

    // Validate PDA derivation
    if (!userAccountPDA) {
      throw new Error("Failed to derive user account PDA");
    }

    console.log("=== Initialize User Function Called ===");
    console.log("user:", userPublicKey.toString());
    console.log("userAccount:", userAccountPDA.toString());
    console.log("bump:", bump);
    console.log("level1:", level1.toString());
    console.log("level2:", level2.toString());
    console.log("level3:", level3.toString());

    // CRITICAL: Verify PROGRAM_ID matches on-chain program
    console.log("Program ID:", PROGRAM_ID.toString());
    console.log("Program ID from provider:", program.programId.toString());
    if (!PROGRAM_ID.equals(program.programId)) {
      throw new Error(
        `PROGRAM_ID mismatch! Frontend: ${PROGRAM_ID.toString()}, Program: ${program.programId.toString()}. ` +
          "This will cause all PDA derivations to be wrong."
      );
    }

    // Sanity test: Verify userAccount PDA can be re-derived
    const [userAccountPDARecheck, bumpRecheck] =
      getUserAccountPDA(userPublicKey);
    if (!userAccountPDARecheck.equals(userAccountPDA) || bumpRecheck !== bump) {
      throw new Error(
        `UserAccount PDA derivation mismatch! Expected: ${userAccountPDA.toString()}, Got: ${userAccountPDARecheck.toString()}`
      );
    }
    console.log("✅ UserAccount PDA sanity check passed");
    console.log("======================================");

    // Build accounts object with explicit validation
    const accounts = {
      user: userPublicKey,
      userAccount: userAccountPDA,
      level1,
      level2,
      level3,
      systemProgram: SystemProgram.programId,
    };

    // DEBUG: Verify each level address is a PDA (off-curve)
    const isPDA = (pubkey: PublicKey) =>
      !PublicKey.isOnCurve(pubkey.toBuffer());
    const validateLevelPDA = (level: PublicKey, levelName: string) => {
      const isPDACheck = isPDA(level);
      if (!isPDACheck) {
        console.error(
          `ERROR: ${levelName} is NOT a PDA (it's on-curve):`,
          level.toString()
        );
        return false;
      }
      // Verify it can be derived with the expected seeds
      // The program expects: ["user", walletAddress]
      // So we can't directly validate without knowing the wallet, but we can check it's off-curve
      console.log(
        `✓ ${levelName} is a valid PDA (off-curve):`,
        level.toString()
      );
      return true;
    };

    console.log("PDA Validation:", {
      userAccount: isPDA(userAccountPDA),
      level1: isPDA(level1),
      level2: isPDA(level2),
      level3: isPDA(level3),
    });

    const level1Valid = validateLevelPDA(level1, "level1");
    const level2Valid = validateLevelPDA(level2, "level2");
    const level3Valid = validateLevelPDA(level3, "level3");

    if (!level1Valid || !level2Valid || !level3Valid) {
      throw new Error(
        "One or more referral levels are NOT valid PDAs. " +
          'The program expects UserAccount PDAs derived from wallet addresses using seeds: ["user", wallet_address]. ' +
          `level1: ${level1.toString()} (isPDA: ${level1Valid}), ` +
          `level2: ${level2.toString()} (isPDA: ${level2Valid}), ` +
          `level3: ${level3.toString()} (isPDA: ${level3Valid})`
      );
    }

    // Validate all accounts are PublicKey instances
    if (!(accounts.user instanceof PublicKey)) {
      throw new Error("Invalid user public key");
    }
    if (!(accounts.userAccount instanceof PublicKey)) {
      throw new Error("Invalid userAccount PDA");
    }
    if (!(accounts.level1 instanceof PublicKey)) {
      throw new Error("Invalid level1 public key");
    }
    if (!(accounts.level2 instanceof PublicKey)) {
      throw new Error("Invalid level2 public key");
    }
    if (!(accounts.level3 instanceof PublicKey)) {
      throw new Error("Invalid level3 public key");
    }
    if (!(accounts.systemProgram instanceof PublicKey)) {
      throw new Error("Invalid system program");
    }

    console.log("=== Initialize User Transaction Accounts ===");
    console.log("user:", accounts.user.toString());
    console.log("userAccount:", accounts.userAccount.toString());
    console.log("level1:", accounts.level1.toString());
    console.log("level2:", accounts.level2.toString());
    console.log("level3:", accounts.level3.toString());
    console.log("systemProgram:", accounts.systemProgram.toString());
    console.log("============================================");

    // CRITICAL DEBUG: Show how we derived each PDA
    // This helps match against what the Rust program expects
    console.log("=== PDA Derivation Summary ===");
    console.log(
      "All PDAs derived using seeds: [Buffer.from('user'), walletAddress.toBuffer()]"
    );
    console.log("Program ID:", PROGRAM_ID.toString());
    console.log("If ConstraintSeeds error occurs, check:");
    console.log('1. Does Rust use same seeds: [b"user", wallet.as_ref()]?');
    console.log("2. Does Rust use same program ID?");
    console.log("3. Are we using the correct wallet addresses for each level?");
    console.log("============================================");

    // Verify PDAs can be re-derived (this ensures seeds match)
    // This is a sanity check - if we can't re-derive, the program will reject
    const verifyPDA = (pda: PublicKey, wallet: PublicKey, name: string) => {
      const [derivedPDA] = getUserAccountPDA(wallet);
      if (!derivedPDA.equals(pda)) {
        console.error(`PDA mismatch for ${name}:`, {
          expected: pda.toString(),
          derived: derivedPDA.toString(),
          wallet: wallet.toString(),
        });
        return false;
      }
      return true;
    };

    // Verify userAccount PDA
    const userAccountValid = verifyPDA(
      userAccountPDA,
      userPublicKey,
      "userAccount"
    );
    if (!userAccountValid) {
      throw new Error(
        "userAccount PDA does not match derivation from user wallet"
      );
    }

    // CRITICAL: Verify level1/2/3 PDAs match their wallet addresses if provided
    if (level1Wallet) {
      const [expectedLevel1PDA] = getUserAccountPDA(level1Wallet);
      if (!expectedLevel1PDA.equals(level1)) {
        throw new Error(
          `level1 PDA mismatch! Expected: ${expectedLevel1PDA.toString()}, Got: ${level1.toString()}, Wallet: ${level1Wallet.toString()}`
        );
      }
      console.log("✅ level1 PDA matches wallet derivation");
    }
    if (level2Wallet) {
      const [expectedLevel2PDA] = getUserAccountPDA(level2Wallet);
      if (!expectedLevel2PDA.equals(level2)) {
        throw new Error(
          `level2 PDA mismatch! Expected: ${expectedLevel2PDA.toString()}, Got: ${level2.toString()}, Wallet: ${level2Wallet.toString()}`
        );
      }
      console.log("✅ level2 PDA matches wallet derivation");
    }
    if (level3Wallet) {
      const [expectedLevel3PDA] = getUserAccountPDA(level3Wallet);
      if (!expectedLevel3PDA.equals(level3)) {
        throw new Error(
          `level3 PDA mismatch! Expected: ${expectedLevel3PDA.toString()}, Got: ${level3.toString()}, Wallet: ${level3Wallet.toString()}`
        );
      }
      console.log("✅ level3 PDA matches wallet derivation");
    }

    // Build transaction (similar to buySlots and claimReward)
    // NOTE: All PDAs are verified correct before this point
    // The ConstraintSeeds error is likely from Anchor's client-side validation
    // or from the on-chain program checking seeds incorrectly
    const initTx = await program.methods
      .initializeUser()
      .accounts(accounts)
      .transaction();

    console.log("=== Transaction Details ===");
    console.log("Number of instructions:", initTx.instructions.length);
    initTx.instructions.forEach((ix, i) => {
      console.log(`Instruction ${i}:`, {
        programId: ix.programId.toString(),
        accountCount: ix.keys.length,
        dataLength: ix.data.length,
      });
      ix.keys.forEach((key, j) => {
        // Find which account name matches this pubkey
        const accountEntries = Object.entries(accounts) as [
          string,
          PublicKey
        ][];
        const matchedAccount = accountEntries.find(
          ([_, pubkey]) => pubkey.toString() === key.pubkey.toString()
        );
        const accountName = matchedAccount ? matchedAccount[0] : "other";

        console.log(
          `  Account ${j} (${accountName}):`,
          key.pubkey.toString(),
          key.isSigner ? "(Signer)" : "",
          key.isWritable ? "(Writable)" : ""
        );
      });
    });
    console.log("==========================");

    // Get connection and blockhash
    const connection = program.provider.connection;
    const { blockhash, lastValidBlockHeight } =
      await connection.getLatestBlockhash("confirmed");

    // Set recent blockhash and fee payer
    initTx.recentBlockhash = blockhash;
    initTx.feePayer = userPublicKey;

    console.log("=== Transaction Built ===");
    console.log("Blockhash:", blockhash);
    console.log("Fee payer:", userPublicKey.toString());
    console.log("========================");

    // Sign the transaction
    const signedTx = await wallet.signTransaction(initTx);

    console.log("Transaction signed successfully");

    // Send the transaction
    const signature = await connection.sendRawTransaction(
      signedTx.serialize(),
      {
        skipPreflight: false,
        maxRetries: 3,
      }
    );

    console.log("=== Initialize User Transaction Sent ===");
    console.log("Transaction signature:", signature);
    console.log("========================================");

    // Confirm the transaction
    try {
      await connection.confirmTransaction(
        {
          signature,
          blockhash,
          lastValidBlockHeight,
        },
        "confirmed"
      );

      console.log("Transaction confirmed:", signature);
      return signature;
    } catch (confirmError: any) {
      // If confirmation fails, check the transaction status for more details
      const status = await connection.getSignatureStatus(signature);

      if (status?.value?.err) {
        console.error("Transaction failed:", status.value.err);
        const errObj = status.value.err;

        // Extract InstructionError details
        if (
          typeof errObj === "object" &&
          errObj !== null &&
          "InstructionError" in errObj
        ) {
          const instructionError = (errObj as any).InstructionError;
          if (Array.isArray(instructionError) && instructionError.length >= 2) {
            const [instructionIndex, instructionErr] = instructionError;
            let errorMessage = `Transaction failed at instruction ${instructionIndex}`;

            if (typeof instructionErr === "object" && instructionErr !== null) {
              if ("Custom" in instructionErr) {
                const customCode = (instructionErr as any).Custom;
                if (customCode === 3012) {
                  errorMessage = `AccountNotInitialized (code ${customCode}): One of the referral accounts (level1, level2, or level3) has not been initialized on-chain. The referrer must have an account before you can use their referral link.`;
                } else if (customCode === 2006) {
                  errorMessage = `ConstraintSeeds (code ${customCode}): The PDA seeds for a referral account don't match what the program expects. This is likely a bug in PDA derivation.`;
                } else {
                  errorMessage = `Program error (code ${customCode}) at instruction ${instructionIndex}. This usually means one of the referral accounts (level1, level2, or level3) does not exist or is invalid.`;
                }
              } else {
                errorMessage = `Instruction ${instructionIndex} failed: ${JSON.stringify(
                  instructionErr
                )}`;
              }
            } else {
              errorMessage = `Instruction ${instructionIndex} failed: ${instructionErr}`;
            }

            throw new Error(errorMessage);
          }
        }

        throw new Error(
          `Transaction failed: ${JSON.stringify(status.value.err)}`
        );
      }

      throw confirmError;
    }
  } catch (error: any) {
    console.error("Error initializing user:", error);
    console.error("Full error object:", error);

    // Try to get transaction signature if available
    let signature: string | null = null;
    if (error.signature) {
      signature = error.signature;
    } else if (error.message && typeof error.message === "string") {
      const sigMatch = error.message.match(/[A-Za-z0-9]{88,}/);
      if (sigMatch) signature = sigMatch[0];
    }

    // If we have a signature, try to get more details
    if (signature && program.provider.connection) {
      try {
        const status = await program.provider.connection.getSignatureStatus(
          signature
        );
        if (status?.value?.err) {
          const errObj = status.value.err;
          console.error("Transaction error details:", errObj);

          // Extract InstructionError details
          if (
            typeof errObj === "object" &&
            errObj !== null &&
            "InstructionError" in errObj
          ) {
            const instructionError = (errObj as any).InstructionError;
            if (
              Array.isArray(instructionError) &&
              instructionError.length >= 2
            ) {
              const [instructionIndex, instructionErr] = instructionError;
              let errorMessage = `Transaction failed at instruction ${instructionIndex}`;

              if (
                typeof instructionErr === "object" &&
                instructionErr !== null
              ) {
                if ("Custom" in instructionErr) {
                  const customCode = (instructionErr as any).Custom;
                  if (customCode === 3012) {
                    errorMessage = `AccountNotInitialized (code ${customCode}): One of the referral accounts has not been initialized on-chain.`;
                  } else if (customCode === 2006) {
                    errorMessage = `ConstraintSeeds (code ${customCode}): PDA seeds mismatch for a referral account.`;
                  } else {
                    errorMessage = `Program error (code ${customCode}) at instruction ${instructionIndex}`;
                  }
                } else {
                  errorMessage = `Instruction ${instructionIndex} failed: ${JSON.stringify(
                    instructionErr
                  )}`;
                }
              } else {
                errorMessage = `Instruction ${instructionIndex} failed: ${instructionErr}`;
              }

              throw new Error(errorMessage);
            }
          }
        }
      } catch (statusError) {
        console.error("Error getting transaction status:", statusError);
      }
    }

    console.error("Error details:", {
      message: error.message,
      stack: error.stack,
      logs: error.logs,
      code: error.code,
      error: error.error,
      instructionError: error.error?.InstructionError,
    });

    // Extract Anchor program error details
    let errorMessage = "Failed to initialize user";

    // Try to extract error from Anchor error object
    if (error.error) {
      const anchorError = error.error;
      // Check for InstructionError (this is the format: [instructionIndex, errorDetails])
      if (anchorError.InstructionError) {
        const [instructionIndex, instructionError] =
          anchorError.InstructionError;

        // Try to extract readable error message
        if (typeof instructionError === "object" && instructionError !== null) {
          // Check for common Anchor error types
          if ("Custom" in instructionError) {
            errorMessage = `Program error (Custom code ${instructionError.Custom}): Instruction ${instructionIndex} failed`;
          } else if ("ConstraintMut" in instructionError) {
            errorMessage = `Constraint violation: Account must be mutable (Instruction ${instructionIndex})`;
          } else if ("ConstraintOwner" in instructionError) {
            errorMessage = `Constraint violation: Invalid account owner (Instruction ${instructionIndex})`;
          } else if ("ConstraintSigner" in instructionError) {
            errorMessage = `Constraint violation: Account must be a signer (Instruction ${instructionIndex})`;
          } else if ("AccountNotFound" in instructionError) {
            errorMessage = `Account not found: One of the referral accounts may not exist (Instruction ${instructionIndex}). Please ensure the referral address is a valid initialized user.`;
          } else {
            errorMessage = `Instruction ${instructionIndex} failed: ${JSON.stringify(
              instructionError
            )}`;
          }
        } else {
          errorMessage = `Instruction ${instructionIndex} failed: ${instructionError}`;
        }
      } else if (anchorError.logs && Array.isArray(anchorError.logs)) {
        // Extract program logs
        const programLogs = anchorError.logs.filter(
          (log: string) =>
            log.includes("Error") ||
            log.includes("Program log:") ||
            log.includes("failed")
        );
        if (programLogs.length > 0) {
          errorMessage = `Program error: ${programLogs.join("; ")}`;
        }
      }
    }

    // If error message already contains useful information, use it
    if (error.message) {
      // Check if error.message already contains a parsed error (like "Program error (code 2006)")
      if (
        error.message.includes("Program error") ||
        error.message.includes("Instruction")
      ) {
        errorMessage = error.message;
      } else if (errorMessage === "Failed to initialize user") {
        errorMessage = error.message;
      }
    } else if (error.toString && errorMessage === "Failed to initialize user") {
      errorMessage = error.toString();
    }

    // Check for error logs in the main error object
    if (error.logs && Array.isArray(error.logs)) {
      const programLogs = error.logs.filter(
        (log: string) =>
          log.includes("Error") ||
          log.includes("Program log:") ||
          log.includes("failed") ||
          log.includes("constraint")
      );
      if (programLogs.length > 0) {
        const logMessage = programLogs.join("; ");
        if (!errorMessage.includes(logMessage)) {
          errorMessage =
            errorMessage === "Failed to initialize user"
              ? `Program error: ${logMessage}`
              : `${errorMessage}. Logs: ${logMessage}`;
        }
      }
    }

    // If we still don't have a good error message, use the full error
    if (errorMessage === "Failed to initialize user" && error) {
      errorMessage = `Failed to initialize user: ${JSON.stringify(error)}`;
    }

    throw new Error(errorMessage);
  }
};

// Helper function to get global account data with raw parsing (for internal use)
// This bypasses Anchor's discriminator check
const getGlobalAccountDataRaw = async (
  connection: Connection,
  globalPDA: PublicKey
): Promise<{
  cycleIndex: number;
  basePriceFp9: number;
  baseSlotSize: number;
  soldInCycle: number;
} | null> => {
  try {
    const accountInfo = await connection.getAccountInfo(globalPDA);
    if (!accountInfo || !accountInfo.data) {
      return null;
    }

    const data = accountInfo.data;

    // Skip discriminator (8 bytes) and parse essential fields
    // admin: 32 bytes (offset 8)
    // quoteMint: 32 bytes (offset 40)
    // nullAddress: 32 bytes (offset 72)
    // basePriceFp9: u64 (offset 104)
    // baseSlotSize: u64 (offset 112)
    // cycleIndex: u64 (offset 120)

    const basePriceFp9 = Number(data.readBigUInt64LE(104));
    const baseSlotSize = Number(data.readBigUInt64LE(112));
    const cycleIndex = Number(data.readBigUInt64LE(120));
    const soldInCycle = data.readUInt16LE(144);

    return {
      cycleIndex,
      basePriceFp9,
      baseSlotSize,
      soldInCycle,
    };
  } catch (error) {
    console.error("Error in getGlobalAccountDataRaw:", error);
    return null;
  }
};

// Buy slots
export const buySlots = async (
  program: Program,
  buyer: PublicKey,
  qty: number,
  global: PublicKey,
  quoteMint: PublicKey,
  level1: PublicKey,
  level2: PublicKey,
  level3: PublicKey,
  elmntVault: PublicKey,
  wallet: WalletAdapter // Wallet adapter for signing
): Promise<string> => {
  try {
    // Log all buySlots parameters at function entry
    console.log("=== buySlots Function Called ===");
    console.log("buyer:", buyer.toString());
    console.log("qty:", qty);
    console.log("global:", global.toString());
    console.log("quoteMint:", quoteMint.toString());
    console.log("level1:", level1.toString());
    console.log("level2:", level2.toString());
    console.log("level3:", level3.toString());
    console.log("elmntVault:", elmntVault.toString());
    console.log("=================================");

    const [userAccountPDA] = getUserAccountPDA(buyer);
    const [vaultPDA] = getVaultPDA(global);

    console.log("Derived PDAs:");
    console.log("userAccountPDA:", userAccountPDA.toString());
    console.log("vaultPDA:", vaultPDA.toString());

    // Get global account data using manual parsing (bypasses discriminator check)
    const globalData = await getGlobalAccountDataRaw(
      program.provider.connection,
      global
    );
    if (!globalData) {
      throw new Error("Failed to fetch global account data");
    }
    const cycleIndex = globalData.cycleIndex;

    console.log("Buy slots with cycleIndex:", cycleIndex);

    const [positionPDA] = getPositionPDA(buyer, new BN(cycleIndex));

    // Get user quote ATA
    const userQuoteAta = await getAssociatedTokenAddress(quoteMint, buyer);

    const accounts = {
      buyer,
      global,
      quoteMint,
      userQuoteAta,
      vault: vaultPDA,
      elmntVault,
      user: userAccountPDA,
      position: positionPDA,
      level1,
      level2,
      level3,
      systemProgram: SystemProgram.programId,
      tokenProgram: TOKEN_PROGRAM_ID,
    };

    console.log("=== Buy Slots Transaction Accounts ===");
    console.log("buyer:", accounts.buyer.toString());
    console.log("global:", accounts.global.toString());
    console.log("quoteMint:", accounts.quoteMint.toString());
    console.log("userQuoteAta:", accounts.userQuoteAta.toString());
    console.log("vault:", accounts.vault.toString());
    console.log("elmntVault:", accounts.elmntVault.toString());
    console.log("user:", accounts.user.toString());
    console.log("position:", accounts.position.toString());
    console.log("level1:", accounts.level1.toString());
    console.log("level2:", accounts.level2.toString());
    console.log("level3:", accounts.level3.toString());
    console.log("systemProgram:", accounts.systemProgram.toString());
    console.log("tokenProgram:", accounts.tokenProgram.toString());
    console.log("=====================================");

    // Build transaction (similar to initializeUser and claimReward)
    const buyTx = await program.methods
      .buySlots(qty)
      .accounts(accounts)
      .transaction();

    // Get connection and blockhash
    const connection = program.provider.connection;
    const { blockhash, lastValidBlockHeight } =
      await connection.getLatestBlockhash("confirmed");

    // Set recent blockhash and fee payer
    buyTx.recentBlockhash = blockhash;
    buyTx.feePayer = buyer;

    console.log("=== Transaction Built ===");
    console.log("Blockhash:", blockhash);
    console.log("Fee payer:", buyer.toString());
    console.log("========================");

    // Sign the transaction
    const signedTx = await wallet.signTransaction(buyTx);

    console.log("Transaction signed successfully");

    // Send the transaction
    const signature = await connection.sendRawTransaction(
      signedTx.serialize(),
      {
        skipPreflight: false,
        maxRetries: 3,
      }
    );

    console.log("=== Buy Slots Transaction Sent ===");
    console.log("Transaction signature:", signature);
    console.log("==================================");

    // Confirm the transaction
    try {
      await connection.confirmTransaction(
        {
          signature,
          blockhash,
          lastValidBlockHeight,
        },
        "confirmed"
      );

      console.log("Transaction confirmed:", signature);
      return signature;
    } catch (confirmError: any) {
      // If confirmation fails, check the transaction status for more details
      const status = await connection.getSignatureStatus(signature);

      if (status?.value?.err) {
        console.error("Transaction failed:", status.value.err);
        const errObj = status.value.err;

        // Extract InstructionError details
        if (
          typeof errObj === "object" &&
          errObj !== null &&
          "InstructionError" in errObj
        ) {
          const instructionError = (errObj as any).InstructionError;
          if (Array.isArray(instructionError) && instructionError.length >= 2) {
            const [instructionIndex, instructionErr] = instructionError;
            let errorMessage = `Transaction failed at instruction ${instructionIndex}`;

            if (typeof instructionErr === "object" && instructionErr !== null) {
              if ("Custom" in instructionErr) {
                errorMessage = `Program error (code ${
                  (instructionErr as any).Custom
                }) at instruction ${instructionIndex}`;
              } else {
                errorMessage = `Instruction ${instructionIndex} failed: ${JSON.stringify(
                  instructionErr
                )}`;
              }
            } else {
              errorMessage = `Instruction ${instructionIndex} failed: ${instructionErr}`;
            }

            throw new Error(errorMessage);
          }
        }

        throw new Error(
          `Transaction failed: ${JSON.stringify(status.value.err)}`
        );
      }

      throw confirmError;
    }
  } catch (error: any) {
    console.error("Error buying slots:", error);
    console.error("Full error object:", error);

    // Try to extract error message
    if (error.message) {
      throw new Error(error.message);
    }

    throw new Error(
      "Failed to buy slots. Please check the console for details."
    );
  }
};

// Claim referral reward with SOL fee transfer in one transaction
export const claimReferral = async (
  program: Program,
  owner: PublicKey,
  global: PublicKey,
  quoteMint: PublicKey,
  feeRecipient: PublicKey, // Address to receive 0.0012 SOL fee
  wallet: WalletAdapter, // Wallet adapter for signing
  currentCycle: number // Current cycle index required by the program
): Promise<string> => {
  try {
    console.log("=== claimReferral Function Called ===");
    console.log("owner:", owner.toString());
    console.log("feeRecipient:", feeRecipient.toString());
    console.log("currentCycle:", currentCycle);
    console.log("=====================================");

    const [userAccountPDA] = getUserAccountPDA(owner);

    // Fetch user account to check referral claim balance
    try {
      const userAccount = await program.account.userAccount.fetch(
        userAccountPDA
      );
      const referralClaimBalance = userAccount.referralClaim;
      console.log(
        "User account referralClaim balance:",
        referralClaimBalance?.toString() || "undefined"
      );

      // Check if balance is 0 or doesn't exist
      if (!referralClaimBalance) {
        throw new Error(
          "No referral rewards available to claim. Your referralClaim balance is undefined."
        );
      }

      // referralClaim is likely a BN (BigNumber), check if it's zero
      const balanceValue =
        typeof referralClaimBalance === "object" &&
        "toNumber" in referralClaimBalance
          ? (referralClaimBalance as any).toNumber()
          : Number(referralClaimBalance);

      if (
        balanceValue === 0 ||
        balanceValue === undefined ||
        isNaN(balanceValue)
      ) {
        throw new Error(
          "No referral rewards available to claim. Your referralClaim balance is 0."
        );
      }

      console.log("Referral claim balance (numeric):", balanceValue);
    } catch (fetchError: any) {
      if (
        fetchError.message &&
        fetchError.message.includes("No referral rewards")
      ) {
        throw fetchError;
      }
      console.warn(
        "Could not fetch user account to check balance:",
        fetchError
      );
      // Continue anyway - the program will reject if balance is 0
    }

    const [vaultPDA] = getVaultPDA(global);

    // Get user quote ATA
    const userQuoteAta = await getAssociatedTokenAddress(quoteMint, owner);

    // Get elmntVault - ATA for quoteMint owned by vault PDA
    const elmntVault = await getAssociatedTokenAddress(
      quoteMint,
      vaultPDA,
      true // allowOwnerOffCurve for PDA
    );

    const accounts = {
      owner,
      global,
      vault: vaultPDA,
      elmntVault,
      quoteMint,
      userQuoteAta,
      user: userAccountPDA,
      tokenProgram: TOKEN_PROGRAM_ID,
    };

    console.log("=== Claim Referral Transaction Accounts ===");
    console.log("owner:", accounts.owner.toString());
    console.log("global:", accounts.global.toString());
    console.log("vault:", accounts.vault.toString());
    console.log("elmntVault:", accounts.elmntVault.toString());
    console.log("quoteMint:", accounts.quoteMint.toString());
    console.log("userQuoteAta:", accounts.userQuoteAta.toString());
    console.log("user:", accounts.user.toString());
    console.log("===========================================");

    // Build claimReferral transaction
    const claimTx = await program.methods
      .claimreferral(new BN(currentCycle))
      .accounts(accounts)
      .transaction();

    // Get connection and blockhash
    const connection = program.provider.connection;
    const { blockhash, lastValidBlockHeight } =
      await connection.getLatestBlockhash("confirmed");

    // Add SOL transfer instruction to the same transaction (0.0012 SOL = 1200000 lamports)
    claimTx.add(
      SystemProgram.transfer({
        fromPubkey: owner,
        toPubkey: feeRecipient,
        lamports: 1200000, // 0.0012 SOL
      })
    );

    // Set recent blockhash and fee payer
    claimTx.recentBlockhash = blockhash;
    claimTx.feePayer = owner;

    // Sign the transaction
    const signedTx = await wallet.signTransaction(claimTx);

    // Send the transaction
    const signature = await connection.sendRawTransaction(
      signedTx.serialize(),
      {
        skipPreflight: false,
        maxRetries: 3,
      }
    );

    console.log("=== Claim Referral Transaction Sent ===");
    console.log("Transaction signature:", signature);
    console.log("======================================");

    // Confirm the transaction
    try {
      await connection.confirmTransaction(
        {
          signature,
          blockhash,
          lastValidBlockHeight,
        },
        "confirmed"
      );

      console.log("Transaction confirmed:", signature);
      return signature;
    } catch (confirmError: any) {
      // If confirmation fails, check the transaction status for more details
      const status = await connection.getSignatureStatus(signature);

      if (status?.value?.err) {
        console.error("Transaction failed:", status.value.err);
        const errObj = status.value.err;

        // Extract InstructionError details
        if (
          typeof errObj === "object" &&
          errObj !== null &&
          "InstructionError" in errObj
        ) {
          const instructionError = (errObj as any).InstructionError;
          if (Array.isArray(instructionError) && instructionError.length >= 2) {
            const [instructionIndex, instructionErr] = instructionError;
            let errorMessage = `Transaction failed at instruction ${instructionIndex}`;

            if (typeof instructionErr === "object" && instructionErr !== null) {
              if ("Custom" in instructionErr) {
                const customCode = (instructionErr as any).Custom;
                // Map common error codes to meaningful messages
                if (customCode === 3012) {
                  errorMessage = `AccountNotInitialized (code ${customCode}) at instruction ${instructionIndex}: One of the accounts has not been initialized on-chain.`;
                } else if (customCode === 2006) {
                  errorMessage = `ConstraintSeeds (code ${customCode}) at instruction ${instructionIndex}: PDA seeds mismatch.`;
                } else if (customCode === 6033) {
                  errorMessage = `InsufficientReferralReward (code ${customCode}) at instruction ${instructionIndex}: You don't have enough referral rewards to claim, or the referral reward balance is too low.`;
                } else {
                  errorMessage = `Program error (code ${customCode}) at instruction ${instructionIndex}`;
                }
              } else {
                errorMessage = `Instruction ${instructionIndex} failed: ${JSON.stringify(
                  instructionErr
                )}`;
              }
            } else {
              errorMessage = `Instruction ${instructionIndex} failed: ${instructionErr}`;
            }

            console.error("Full error object:", errObj);
            console.error("Error details:", {
              instructionIndex,
              instructionErr,
              status: status.value,
            });

            // Try to get transaction logs for more details
            try {
              const txDetails = await connection.getTransaction(signature, {
                commitment: "confirmed",
                maxSupportedTransactionVersion: 0,
              });
              if (txDetails?.meta?.logMessages) {
                console.error("Transaction logs:", txDetails.meta.logMessages);
              }
              if (txDetails?.meta?.err) {
                console.error("Transaction error details:", txDetails.meta.err);
              }
            } catch (logError) {
              console.warn("Could not fetch transaction logs:", logError);
            }
            throw new Error(errorMessage);
          }
        }

        throw new Error(
          `Transaction failed: ${JSON.stringify(status.value.err)}`
        );
      }

      throw confirmError;
    }
  } catch (error: any) {
    console.error("Error claiming referral reward:", error);
    console.error("Full error object:", error);
    console.error("Error details:", {
      message: error.message,
      stack: error.stack,
      error: error.error,
      logs: error.logs,
    });

    // Try to extract error message
    if (error.message) {
      throw new Error(error.message);
    }

    throw new Error(
      "Failed to claim referral reward. Please check the console for details."
    );
  }
};

// Claim reward for a position with admin fee transfer
export const claimReward = async (
  program: Program,
  owner: PublicKey,
  cycleIndex: number,
  global: PublicKey,
  quoteMint: PublicKey,
  feeRecipient: PublicKey, // Address to receive 0.0012 SOL fee
  wallet: WalletAdapter, // Wallet adapter for signing
  referralClaim: boolean = false
): Promise<string> => {
  try {
    console.log("=== claimReward Function Called ===");
    console.log("owner:", owner.toString());
    console.log("cycleIndex:", cycleIndex);
    console.log("feeRecipient:", feeRecipient.toString());
    console.log("referralClaim:", referralClaim);
    console.log("===================================");

    const [userAccountPDA] = getUserAccountPDA(owner);
    const [vaultPDA] = getVaultPDA(global);
    const [positionPDA] = getPositionPDA(owner, new BN(cycleIndex));

    // Get user quote ATA
    const userQuoteAta = await getAssociatedTokenAddress(quoteMint, owner);

    // Get elmntVault - ATA for quoteMint owned by vault PDA
    const elmntVault = await getAssociatedTokenAddress(
      quoteMint,
      vaultPDA,
      true // allowOwnerOffCurve for PDA
    );

    const accounts = {
      owner,
      global,
      vault: vaultPDA,
      elmntVault,
      quoteMint,
      userQuoteAta,
      position: positionPDA,
      tokenProgram: TOKEN_PROGRAM_ID,
    };

    console.log("=== Claim Transaction Accounts ===");
    console.log("owner:", accounts.owner.toString());
    console.log("global:", accounts.global.toString());
    console.log("vault:", accounts.vault.toString());
    console.log("elmntVault:", accounts.elmntVault.toString());
    console.log("quoteMint:", accounts.quoteMint.toString());
    console.log("userQuoteAta:", accounts.userQuoteAta.toString());
    console.log("position:", accounts.position.toString());
    console.log("===================================");

    // Build claim transaction
    const claimTx = await program.methods
      .claim(referralClaim)
      .accounts(accounts)
      .transaction();

    // Get connection and blockhash
    const connection = program.provider.connection;
    const { blockhash, lastValidBlockHeight } =
      await connection.getLatestBlockhash("confirmed");

    // Add SOL transfer instruction to the same transaction (0.0012 SOL = 1200000 lamports)
    claimTx.add(
      SystemProgram.transfer({
        fromPubkey: owner,
        toPubkey: feeRecipient,
        lamports: 1200000, // 0.0012 SOL
      })
    );

    // Set recent blockhash and fee payer
    claimTx.recentBlockhash = blockhash;
    claimTx.feePayer = owner;

    // Sign the transaction
    const signedTx = await wallet.signTransaction(claimTx);

    // Send the transaction
    const signature = await connection.sendRawTransaction(
      signedTx.serialize(),
      {
        skipPreflight: false,
        maxRetries: 3,
      }
    );

    console.log("=== Claim Reward Transaction Sent ===");
    console.log("Transaction signature:", signature);
    console.log("=====================================");

    // Confirm the transaction
    await connection.confirmTransaction(
      {
        signature,
        blockhash,
        lastValidBlockHeight,
      },
      "confirmed"
    );

    return signature;
  } catch (error: any) {
    console.error("Error claiming reward:", error);
    throw new Error(error.message || "Failed to claim reward");
  }
};

// Get global account data
export const getGlobalAccount = async (program: Program, global: PublicKey) => {
  try {
    return await program.account.global.fetch(global);
  } catch (error: any) {
    console.error("Error fetching global account:", error);

    // Debug: Check if account exists and what program owns it
    try {
      const connection = program.provider.connection;
      const accountInfo = await connection.getAccountInfo(global);
      if (accountInfo) {
        console.log("Global account debug info:", {
          exists: true,
          owner: accountInfo.owner.toString(),
          expectedOwner: PROGRAM_ID.toString(),
          ownerMatches: accountInfo.owner.equals(PROGRAM_ID),
          dataLength: accountInfo.data.length,
          discriminator: Buffer.from(accountInfo.data.slice(0, 8)).toString(
            "hex"
          ),
        });
      } else {
        console.log("Global account does not exist at:", global.toString());
      }
    } catch (debugError) {
      console.error("Debug fetch failed:", debugError);
    }

    return null;
  }
};

// Get cycle index from global account
export const getCycleIndex = async (
  connection: Connection,
  program?: Program,
  walletPublicKey?: PublicKey
): Promise<number | null> => {
  try {
    // Try to find the global account
    let globalPDA = await findGlobalAccount(connection);

    if (!globalPDA) {
      // Fallback to PDA derivation
      globalPDA = getGlobalPDA();
    }

    // If program is provided, use it; otherwise create one for read-only access
    let programInstance = program;
    if (!programInstance) {
      try {
        // Use the provided wallet public key if available, otherwise use a valid dummy
        // We need a valid PublicKey instance, not SystemProgram.programId
        const publicKeyForWallet =
          walletPublicKey || new PublicKey("11111111111111111111111111111112");

        const dummyWallet = {
          publicKey: publicKeyForWallet,
          signTransaction: async (tx: Transaction) => tx,
          signAllTransactions: async (txs: Transaction[]) => txs,
        };
        programInstance = getProgram(connection, dummyWallet);
      } catch (programError: any) {
        console.error(
          "Error creating program instance for cycle index:",
          programError
        );
        // If we can't create the program, we can't fetch the cycle index
        // Return null gracefully instead of throwing
        return null;
      }
    }

    const globalAccount = await getGlobalAccount(programInstance, globalPDA);

    if (!globalAccount) {
      return null;
    }

    // Access cycleIndex from the global account
    // The field name in the IDL is cycleIndex (camelCase in TypeScript)
    const cycleIndex = (globalAccount as any).cycleIndex;

    if (cycleIndex === undefined || cycleIndex === null) {
      return null;
    }

    // Convert BN to number if needed
    if (
      cycleIndex &&
      typeof cycleIndex === "object" &&
      "toNumber" in cycleIndex
    ) {
      return (cycleIndex as any).toNumber();
    }

    return Number(cycleIndex);
  } catch (error: any) {
    console.error("Error fetching cycle index:", error);
    // Don't throw - just return null so the UI doesn't break
    // The cycle index is not critical for the app to function
    return null;
  }
};

// Get user account data
export const getUserAccount = async (
  program: Program,
  userPublicKey: PublicKey
) => {
  try {
    const [userAccountPDA] = getUserAccountPDA(userPublicKey);
    return await program.account.userAccount.fetchNullable(userAccountPDA);
  } catch (error) {
    console.error("Error fetching user account:", error);
    return null;
  }
};

// Super Token mint address
export const SUPER_TOKEN_MINT = new PublicKey(
  "A3vBwL3Pd6nkBqVo87D6TLWYG4ekWuDeqCoLFeyvRMcb"
);

// Fallback referral address - used when referrer is not available for level 2 and 3
export const FALLBACK_REFERRAL_ADDRESS = new PublicKey(
  "5KYW4UUcRu9k1iNPei7Yrz3LJXeP5Q42sDa4quBnwuwX"
);

// Get token balance for a user
export const getTokenBalance = async (
  connection: Connection,
  userPublicKey: PublicKey,
  tokenMint: PublicKey = SUPER_TOKEN_MINT
): Promise<number> => {
  try {
    // Get the associated token account address
    const tokenAccountAddress = await getAssociatedTokenAddress(
      tokenMint,
      userPublicKey
    );

    // Try to get the token account
    try {
      const tokenAccount = await getAccount(connection, tokenAccountAddress);

      // Fetch the mint account to get the decimals
      const mintInfo = await getMint(connection, tokenMint);
      const decimals = mintInfo.decimals;

      // Convert balance from raw amount (considering decimals)
      const balance = Number(tokenAccount.amount) / Math.pow(10, decimals);
      return balance;
    } catch (error) {
      // Token account doesn't exist, return 0
      return 0;
    }
  } catch (error) {
    console.error("Error fetching token balance:", error);
    return 0;
  }
};

// Types for user account data
export interface UserAccountData {
  owner: PublicKey;
  totalSlots: number;
  totalDeposited: number;
  totalWithdwal: number;
  referralClaim: number;
  noOfCycle: number[];
  referral: PublicKey[]; // Direct referrals (downline)
  referree: PublicKey[]; // Who referred this user (upline)
}

// Types for position data
export interface PositionData {
  owner: PublicKey;
  initialized: boolean;
  claimed: boolean;
  adminApproved: boolean;
  cycleIndex: number;
  slots: number;
  deposited: number;
  purchasedAt: number; // Unix timestamp
}

// Types for global account data
export interface GlobalAccountData {
  admin: PublicKey;
  quoteMint: PublicKey;
  nullAddress: PublicKey;
  basePriceFp9: number;
  baseSlotSize: number;
  cycleIndex: number;
  rateOfReturn: number;
  rateOfIncreaseSlot: number;
  soldInCycle: number;
  sellingEnabled: boolean;
  currentCycleOpenedAt: number;
  level1: number;
  level2: number;
  level3: number;
  totalDeposit: number;
  totalWithdwal: number;
  nextCycleEtaUtc: number | null;
}

// Helper to convert BN or number to number
const toNum = (val: any): number => {
  if (val === null || val === undefined) return 0;
  if (typeof val === "object" && "toNumber" in val) return val.toNumber();
  return Number(val);
};

// Get user account data with typed response
export const getUserAccountData = async (
  connection: Connection,
  userPublicKey: PublicKey
): Promise<UserAccountData | null> => {
  try {
    const dummyWallet = {
      publicKey: userPublicKey,
      signTransaction: async (tx: Transaction) => tx,
      signAllTransactions: async (txs: Transaction[]) => txs,
    };
    const program = getProgram(connection, dummyWallet);
    const [userAccountPDA] = getUserAccountPDA(userPublicKey);
    const rawAccount = await program.account.userAccount.fetchNullable(
      userAccountPDA
    );

    if (!rawAccount) return null;

    const account = rawAccount as any;

    // Convert BN values to numbers
    return {
      owner: account.owner as PublicKey,
      totalSlots: toNum(account.totalSlots),
      totalDeposited: toNum(account.totalDeposited),
      totalWithdwal: toNum(account.totalWithdwal),
      referralClaim: toNum(account.referralClaim),
      noOfCycle: (account.noOfCycle || []).map((n: any) => toNum(n)),
      referral: (account.referral || []) as PublicKey[],
      referree: (account.referree || []) as PublicKey[],
    };
  } catch (error: any) {
    // Account not existing is expected before initialization, so only log other errors
    if (error?.message && error.message.includes("Account does not exist")) {
      // This is expected - account doesn't exist until user initializes
      return null;
    }
    console.error("Error fetching user account data:", error);
    return null;
  }
};

// Fetch UserAccount data directly from a PDA address
export const getUserAccountFromPDA = async (
  connection: Connection,
  pdaAddress: PublicKey
): Promise<UserAccountData | null> => {
  try {
    // Create a dummy wallet to get program instance (we just need the program, not the wallet)
    const dummyWallet = {
      publicKey: new PublicKey("11111111111111111111111111111112"), // System program as dummy
      signTransaction: async (tx: Transaction) => tx,
      signAllTransactions: async (txs: Transaction[]) => txs,
    };
    const program = getProgram(connection, dummyWallet);

    // Fetch the account directly using the PDA address
    // Use fetchNullable to avoid throwing an error if the account doesn't exist
    const rawAccount = await program.account.userAccount.fetchNullable(
      pdaAddress
    );

    if (!rawAccount) return null;

    const account = rawAccount as any;

    // Convert BN values to numbers
    return {
      owner: account.owner as PublicKey,
      totalSlots: toNum(account.totalSlots),
      totalDeposited: toNum(account.totalDeposited),
      totalWithdwal: toNum(account.totalWithdwal),
      referralClaim: toNum(account.referralClaim),
      noOfCycle: (account.noOfCycle || []).map((n: any) => toNum(n)),
      referral: (account.referral || []) as PublicKey[],
      referree: (account.referree || []) as PublicKey[],
    };
  } catch (error) {
    console.error("Error fetching user account from PDA:", error);
    return null;
  }
};

// Convert PDA to wallet address by fetching account data
// If the address is already a wallet address, returns it as-is
export const getWalletAddressFromPDA = async (
  connection: Connection,
  address: PublicKey
): Promise<PublicKey | null> => {
  try {
    // First, try to fetch the account directly as a PDA (user account)
    const accountData = await getUserAccountFromPDA(connection, address);
    if (accountData && accountData.owner) {
      // This is a PDA with owner field, return the owner (wallet address)
      return accountData.owner;
    }

    // If direct PDA fetch fails, try treating it as a wallet address and derive PDA
    const accountDataFromWallet = await getUserAccountData(connection, address);
    if (accountDataFromWallet && accountDataFromWallet.owner) {
      return accountDataFromWallet.owner;
    }

    // If fetch fails or no owner, check if it's already a wallet address (on-curve)
    if (PublicKey.isOnCurve(address.toBuffer())) {
      return address;
    }

    // If it's off-curve (a PDA) but we couldn't find its owner, return null
    // This prevents deriving a PDA from a PDA later
    console.warn("Could not find owner for PDA address:", address.toString());
    return null;
  } catch (error) {
    // If error fetching, only return the address if it's on-curve
    if (PublicKey.isOnCurve(address.toBuffer())) {
      return address;
    }
    console.warn(
      "Error resolving address, and it is off-curve:",
      address.toString()
    );
    return null;
  }
};

// Get referral levels for a user (upline chain)
// Returns [level1, level2, level3] where:
// - level1 is the direct referrer
// - level2 is the referrer's referrer
// - level3 is the level2's referrer
// Uses nullAddress from global config as fallback for missing levels
// IMPORTANT: The nullAddress should be passed from the on-chain global account data
// If not provided, falls back to FALLBACK_REFERRAL_ADDRESS (which may not match on-chain config)
export const getReferralLevels = async (
  connection: Connection,
  urlReferralAddress: string | null,
  userAccountData: UserAccountData | null,
  nullAddress?: PublicKey // Optional: nullAddress from global config
): Promise<[PublicKey, PublicKey, PublicKey]> => {
  // Use provided nullAddress or fall back to hardcoded (legacy behavior)
  const fallbackAddress = FALLBACK_REFERRAL_ADDRESS;

  let level1: PublicKey = fallbackAddress;
  let level2: PublicKey = fallbackAddress;
  let level3: PublicKey = fallbackAddress;

  try {
    // Step 1: Determine level1 (direct referrer)
    // ALWAYS prioritize URL referral address if provided (user is actively using a referral link)

    console.log("getReferralLevels - urlReferralAddress:", urlReferralAddress);
    console.log(
      "getReferralLevels - fallbackAddress:",
      fallbackAddress.toString()
    );
    console.log(
      "getReferralLevels - userAccountData?.referral:",
      userAccountData?.referral
    );
    console.log(
      "getReferralLevels - userAccountData?.totalSlots:",
      userAccountData?.totalSlots
    );
    console.log(
      "getReferralLevels - userAccountData?.noOfCycle:",
      userAccountData?.noOfCycle
    );

    // Priority 1: URL referral address (if provided, always use it)
    if (urlReferralAddress) {
      try {
        level1 = new PublicKey(urlReferralAddress);
        console.log(
          "Level 1 from URL referral (prioritized):",
          level1.toString()
        );
      } catch (e) {
        console.warn(
          "Invalid URL referral address, falling back to stored referree"
        );
        // Fall through to check user account referree
        if (userAccountData?.referral && userAccountData.referral.length > 0) {
          level1 = userAccountData.referral[0];
          console.log(
            "Level 1 from user account referree (fallback after invalid URL):",
            level1.toString()
          );
        } else {
          level1 = fallbackAddress;
          console.log("No referrer found, using fallback for level 1");
        }
      }
    } else if (
      userAccountData?.referral &&
      userAccountData.referral.length > 0
    ) {
      // Priority 2: Use stored referree from account (if no URL referral)
      level1 = userAccountData.referral[0];
      console.log(
        "Level 1 from user account referree (no URL referral):",
        level1.toString()
      );
    } else {
      // Priority 3: Fallback address
      console.log("No referrer found, using fallback for level 1");
      level1 = fallbackAddress;
    }

    // Step 1.5: Ensure level1 is a wallet address (if it's a PDA, resolve it)
    if (!level1.equals(fallbackAddress)) {
      const resolvedLevel1 = await getWalletAddressFromPDA(connection, level1);
      if (resolvedLevel1) {
        level1 = resolvedLevel1;
        console.log("Level 1 resolved to wallet address:", level1.toString());
      } else {
        console.warn(
          "Level 1 could not be resolved to a wallet address, using fallback"
        );
        level1 = fallbackAddress;
      }
    }

    // Step 2: Get level2 - fetch level1's referral (their upline)
    if (!level1.equals(fallbackAddress)) {
      try {
        // level1 is already a wallet address now
        const level1UserData = await getUserAccountData(connection, level1);
        console.log("level1data", level1UserData);
        if (level1UserData?.referral && level1UserData.referral.length > 0) {
          // Convert referral[0] to wallet address if it's a PDA
          const level2Wallet = await getWalletAddressFromPDA(
            connection,
            level1UserData.referral[0]
          );
          if (level2Wallet) {
            level2 = level2Wallet;
            console.log("Level 2 from level1's referral:", level2.toString());

            // Step 3: Get level3 - fetch level2's referral
            try {
              const level2UserData = await getUserAccountData(
                connection,
                level2
              );
              console.log("level2data", level2UserData);
              if (
                level2UserData?.referral &&
                level2UserData.referral.length > 0
              ) {
                // Convert referral[0] to wallet address if it's a PDA
                const level3Wallet = await getWalletAddressFromPDA(
                  connection,
                  level2UserData.referral[0]
                );
                if (level3Wallet) {
                  level3 = level3Wallet;
                  console.log(
                    "Level 3 from level2's referral:",
                    level3.toString()
                  );
                } else {
                  console.log(
                    "Could not convert level2's referral to wallet address, using fallback for level 3"
                  );
                  level3 = fallbackAddress;
                }
              } else {
                console.log(
                  "Level 2 has no referral, using fallback for level 3"
                );
                level3 = fallbackAddress;
              }
            } catch (e) {
              console.log(
                "Could not fetch level2's data, using fallback for level 3"
              );
              level3 = fallbackAddress;
            }
          } else {
            console.log(
              "Could not convert level1's referral to wallet address, using fallback for levels 2 and 3"
            );
            level2 = fallbackAddress;
            level3 = fallbackAddress;
          }
        } else {
          console.log(
            "Level 1 has no referral, using fallback for levels 2 and 3"
          );
        }
      } catch (e) {
        console.log(
          "Could not fetch level1's data, using fallback for levels 2 and 3"
        );
      }
    }

    console.log("Final referral levels:", {
      level1: level1.toString(),
      level2: level2.toString(),
      level3: level3.toString(),
    });

    return [level1, level2, level3];
  } catch (error) {
    console.error("Error getting referral levels:", error);
    // Return fallback address for all levels on error
    return [fallbackAddress, fallbackAddress, fallbackAddress];
  }
};

// Get user's position for a specific cycle
export const getUserPosition = async (
  connection: Connection,
  userPublicKey: PublicKey,
  cycleIndex: number
): Promise<PositionData | null> => {
  try {
    const dummyWallet = {
      publicKey: userPublicKey,
      signTransaction: async (tx: Transaction) => tx,
      signAllTransactions: async (txs: Transaction[]) => txs,
    };
    const program = getProgram(connection, dummyWallet);
    const [positionPDA] = getPositionPDA(userPublicKey, new BN(cycleIndex));
    const rawAccount = await program.account.position.fetchNullable(
      positionPDA
    );

    if (!rawAccount) return null;

    const account = rawAccount as any;

    return {
      owner: account.owner as PublicKey,
      initialized: Boolean(account.initialized),
      claimed: Boolean(account.claimed),
      adminApproved: Boolean(account.adminApproved),
      cycleIndex: toNum(account.cycleIndex),
      slots: toNum(account.slots),
      deposited: toNum(account.deposited),
      purchasedAt: toNum(account.purchasedAt),
    };
  } catch (error) {
    // Position doesn't exist for this cycle
    return null;
  }
};

// Get all positions for a user across all their cycles
export const getUserPositions = async (
  connection: Connection,
  userPublicKey: PublicKey,
  cycleIndices: number[]
): Promise<PositionData[]> => {
  const positions: PositionData[] = [];

  for (const cycleIndex of cycleIndices) {
    const position = await getUserPosition(
      connection,
      userPublicKey,
      cycleIndex
    );
    if (position && position.initialized) {
      positions.push(position);
    }
  }

  return positions;
};

// Helper to read u64 from buffer (little-endian)
const readU64 = (buffer: Buffer, offset: number): bigint => {
  return buffer.readBigUInt64LE(offset);
};

// Helper to read i64 from buffer (little-endian)
const readI64 = (buffer: Buffer, offset: number): bigint => {
  return buffer.readBigInt64LE(offset);
};

// Helper to read u16 from buffer (little-endian)
const readU16 = (buffer: Buffer, offset: number): number => {
  return buffer.readUInt16LE(offset);
};

// Helper to read PublicKey from buffer
const readPublicKey = (buffer: Buffer, offset: number): PublicKey => {
  return new PublicKey(buffer.slice(offset, offset + 32));
};

// Get global account data with typed response - using manual parsing to bypass discriminator check
export const getGlobalAccountData = async (
  connection: Connection
): Promise<GlobalAccountData | null> => {
  try {
    const globalPDA = await findGlobalAccount(connection);
    const accountInfo = await connection.getAccountInfo(globalPDA);

    if (!accountInfo || !accountInfo.data) {
      console.error("Global account not found or has no data");
      return null;
    }

    const data = accountInfo.data;
    const dataLength = data.length;
    console.log("Global account data length:", dataLength);
    console.log(
      "Global account discriminator (hex):",
      Buffer.from(data.slice(0, 8)).toString("hex")
    );

    // Account structure (165 bytes total = 8 discriminator + 157 data bytes):
    // Based on actual on-chain data, the structure appears to be:
    // - admin: publicKey (32 bytes) - offset 8
    // - quoteMint: publicKey (32 bytes) - offset 40
    // - nullAddress: publicKey (32 bytes) - offset 72
    // - basePriceFp9: u64 (8 bytes) - offset 104
    // - baseSlotSize: u64 (8 bytes) - offset 112
    // - cycleIndex: u64 (8 bytes) - offset 120
    // - rateOfReturn: u64 (8 bytes) - offset 128
    // - rateOfIncreaseSlot: u64 (8 bytes) - offset 136
    // - soldInCycle: u16 (2 bytes) - offset 144
    // - sellingEnabled: bool (1 byte) - offset 146
    // - currentCycleOpenedAt: i64 (8 bytes) - offset 147
    // Total: 8 + 32 + 32 + 32 + 8 + 8 + 8 + 8 + 8 + 2 + 1 + 8 = 155 bytes
    // Remaining 10 bytes might be padding or additional small fields

    let offset = 8; // Skip discriminator

    const admin = readPublicKey(data, offset);
    offset += 32;

    const quoteMint = readPublicKey(data, offset);
    offset += 32;

    const nullAddress = readPublicKey(data, offset);
    offset += 32;

    const basePriceFp9 = Number(readU64(data, offset));
    offset += 8;

    const baseSlotSize = Number(readU64(data, offset));
    offset += 8;

    const cycleIndex = Number(readU64(data, offset));
    offset += 8;

    const rateOfReturn = Number(readU64(data, offset));
    offset += 8;

    const rateOfIncreaseSlot = Number(readU64(data, offset));
    offset += 8;

    const soldInCycle = readU16(data, offset);
    offset += 2;

    const sellingEnabled = data[offset] !== 0;
    offset += 1;

    const currentCycleOpenedAt = Number(readI64(data, offset));
    offset += 8;

    // The remaining fields might not exist in the current on-chain version
    // Set defaults for fields that may not be present
    let level1 = 0;
    let level2 = 0;
    let level3 = 0;
    let totalDeposit = 0;
    let totalWithdwal = 0;
    let nextCycleEtaUtc: number | null = null;

    // Try to read remaining fields if data is available
    // Check if there's enough data for additional fields
    const remainingBytes = dataLength - offset;
    console.log("Remaining bytes after core fields:", remainingBytes);

    // If there's data remaining, try to parse additional u16 fields (levels might be u16)
    if (remainingBytes >= 2) {
      level1 = readU16(data, offset);
      offset += 2;
    }
    if (offset + 2 <= dataLength) {
      level2 = readU16(data, offset);
      offset += 2;
    }
    if (offset + 2 <= dataLength) {
      level3 = readU16(data, offset);
      offset += 2;
    }

    console.log("=== PAYMENT TOKEN (quoteMint) ADDRESS ===");
    console.log("quoteMint:", quoteMint.toString());
    console.log("==========================================");
    console.log("Successfully parsed global account data:");
    console.log("- admin:", admin.toString());
    console.log("- basePriceFp9:", basePriceFp9);
    console.log("- baseSlotSize:", baseSlotSize);
    console.log("- cycleIndex:", cycleIndex);
    console.log("- soldInCycle:", soldInCycle);
    console.log("- sellingEnabled:", sellingEnabled);
    console.log("- currentCycleOpenedAt:", currentCycleOpenedAt);
    console.log("- level1:", level1, "level2:", level2, "level3:", level3);

    return {
      admin,
      quoteMint,
      nullAddress,
      basePriceFp9,
      baseSlotSize,
      cycleIndex,
      rateOfReturn,
      rateOfIncreaseSlot,
      soldInCycle,
      sellingEnabled,
      currentCycleOpenedAt,
      level1,
      level2,
      level3,
      totalDeposit,
      totalWithdwal,
      nextCycleEtaUtc,
    };
  } catch (error) {
    console.error("Error fetching global account data:", error);
    return null;
  }
};

// Get SOL balance for a user
export const getSolBalance = async (
  connection: Connection,
  userPublicKey: PublicKey
): Promise<number> => {
  try {
    // Validate inputs
    if (!connection) {
      console.error("getSolBalance: Connection is null or undefined");
      throw new Error("Connection is required");
    }

    if (!userPublicKey || !(userPublicKey instanceof PublicKey)) {
      console.error("getSolBalance: Invalid userPublicKey", userPublicKey);
      throw new Error("Invalid user public key");
    }

    console.log("Fetching SOL balance for:", userPublicKey.toString());
    console.log("Using RPC endpoint:", connection.rpcEndpoint);

    // Use getBalance with commitment level and retry logic for rate limits
    let balance: number;
    try {
      balance = await connection.getBalance(userPublicKey, "confirmed");
    } catch (error: any) {
      // If we get a 403 (rate limit), try with a different commitment or retry
      if (
        error?.message?.includes("403") ||
        error?.message?.includes("forbidden")
      ) {
        console.warn("Rate limited, retrying with different commitment...");
        // Try with final commitment as fallback
        balance = await connection.getBalance(userPublicKey, "finalized");
      } else {
        throw error;
      }
    }
    console.log("Raw balance (lamports):", balance);

    if (typeof balance !== "number" || isNaN(balance)) {
      console.error("Invalid balance returned from RPC:", balance);
      throw new Error("Invalid balance returned from RPC");
    }

    // Convert lamports to SOL (1 SOL = 1,000,000,000 lamports)
    const solBalance = balance / 1_000_000_000;
    console.log("SOL balance (converted):", solBalance);

    return solBalance;
  } catch (error) {
    console.error("Error fetching SOL balance:", error);
    console.error("Error details:", {
      connection: connection?.rpcEndpoint,
      userPublicKey: userPublicKey?.toString(),
      error: error instanceof Error ? error.message : String(error),
      errorStack: error instanceof Error ? error.stack : undefined,
    });
    // Re-throw the error so the caller can handle it
    throw error;
  }
};
