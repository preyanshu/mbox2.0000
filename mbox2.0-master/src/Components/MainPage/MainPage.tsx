import { useState, useEffect, useCallback, useMemo, useRef } from "react";
import { IoCloseOutline } from "react-icons/io5";
import { FiCopy, FiLock, FiCheck } from "react-icons/fi";
import { FaTwitter, FaTelegramPlane } from "react-icons/fa";
import { SiCoinmarketcap } from "react-icons/si";
import "./MainPage.css";
import image from "../../assets/logo.png";
import solImage from "../../assets/Solana_logo.png";
import availableSlotIcon from "../../assets/avilableSlot.png";
import directTeamIcon from "../../assets/icon a4.png";
import totalBuySlotIcon from "../../assets/icon a5.png";
import totalDepositIcon from "../../assets/icon a6.png";
import referralRewardIcon from "../../assets/icon a7.png";
import cycleIcon from "../../assets/icon a2.png";
import cycleHeaderIcon from "../../assets/icon a8.png";
import cycleBoxIcon from "../../assets/icon a9.png";
import cycleDepositIcon from "../../assets/icon a10.png";
import cycleCalendarIcon from "../../assets/icon a11.png";
import cycleRewardIcon from "../../assets/icon a12.png";
import rewardModalIcon from "../../assets/icon a12.png";
import EditTemplateWrapper from "../EditTemplateWrapper";
import Downline from "../Downline/Downline";
import Navbar from "../Navbar/Navbar";
import { useNavigate } from "react-router-dom";
import { useWallet } from "../../hooks/useWallet";
import { Connection, PublicKey, Transaction } from "@solana/web3.js";
import { getAssociatedTokenAddress } from "@solana/spl-token";
import {
  getProgram,
  checkUserAccountExists,
  initializeUser,
  buySlots,
  claimReward,
  claimReferral,
  getGlobalAccount,
  findGlobalAccount,
  getGlobalPDA,
  getVaultPDA,
  getUserAccountPDA, // Add this import
  getTokenBalance,
  getSolBalance,
  getCycleIndex,
  getUserAccountData,
  getUserPositions,
  getGlobalAccountData,
  getReferralLevels,
  getWalletAddressFromPDA,
  FALLBACK_REFERRAL_ADDRESS,
  SUPER_TOKEN_MINT,
  PROGRAM_ID,
  type UserAccountData,
  type PositionData,
  type GlobalAccountData,
} from "../../utils/solanaProgram";
import {
  getSlotStatus,
  getSlotDisplayInfo,
  getCurrentIST,
  getSlotStartCountdown,
  getNextDaySlotStartTime,
} from "../../utils/slotTiming";

// Helper function to compare GlobalAccountData (only fields that matter for display)
const compareGlobalData = (
  oldData: GlobalAccountData | null,
  newData: GlobalAccountData | null
): boolean => {
  if (!oldData || !newData) return oldData === newData;

  return (
    oldData.cycleIndex === newData.cycleIndex &&
    oldData.baseSlotSize === newData.baseSlotSize &&
    oldData.soldInCycle === newData.soldInCycle &&
    oldData.rateOfReturn === newData.rateOfReturn &&
    oldData.totalDeposit === newData.totalDeposit &&
    oldData.totalWithdwal === newData.totalWithdwal &&
    oldData.sellingEnabled === newData.sellingEnabled &&
    oldData.basePriceFp9 === newData.basePriceFp9
  );
};

// Helper function to compare UserAccountData
const compareUserData = (
  oldData: UserAccountData | null,
  newData: UserAccountData | null
): boolean => {
  if (!oldData || !newData) return oldData === newData;

  // Compare arrays by converting to strings
  const oldReferree = JSON.stringify(
    oldData.referree?.map((r) => r.toString()) || []
  );
  const newReferree = JSON.stringify(
    newData.referree?.map((r) => r.toString()) || []
  );
  const oldNoOfCycle = JSON.stringify(oldData.noOfCycle || []);
  const newNoOfCycle = JSON.stringify(newData.noOfCycle || []);

  return (
    oldData.totalSlots === newData.totalSlots &&
    oldData.totalDeposited === newData.totalDeposited &&
    oldData.totalWithdwal === newData.totalWithdwal &&
    oldData.referralClaim === newData.referralClaim &&
    oldReferree === newReferree &&
    oldNoOfCycle === newNoOfCycle
  );
};

// Helper function to compare PositionData arrays
const comparePositions = (
  oldPositions: PositionData[],
  newPositions: PositionData[]
): boolean => {
  if (!oldPositions || !newPositions) return oldPositions === newPositions;
  if (oldPositions.length !== newPositions.length) return false;
  if (oldPositions.length === 0) return true; // Both empty arrays are equal

  return oldPositions.every((oldPos, index) => {
    const newPos = newPositions[index];
    if (!newPos) return false;
    return (
      oldPos.owner.toString() === newPos.owner.toString() &&
      oldPos.cycleIndex === newPos.cycleIndex &&
      oldPos.slots === newPos.slots &&
      oldPos.deposited === newPos.deposited &&
      oldPos.claimed === newPos.claimed &&
      oldPos.initialized === newPos.initialized
    );
  });
};

const MainPage = () => {
  const navigate = useNavigate();
  const { publicKey, isConnected } = useWallet();

  // Referral and user state
  const [referralAddress, setReferralAddress] = useState<string | null>(null);
  const [hasReferral, setHasReferral] = useState(false);
  const [userInitialized, setUserInitialized] = useState(false);
  const [isInitializing, setIsInitializing] = useState(false);
  const [isCheckingUser, setIsCheckingUser] = useState(false);
  const [walletAddressForReferral, setWalletAddressForReferral] = useState<
    string | null
  >(null);

  // Token balance state
  const [tokenBalance, setTokenBalance] = useState<number | null>(null);
  const [isLoadingBalance, setIsLoadingBalance] = useState(false);

  // SOL balance state
  const [solBalance, setSolBalance] = useState<number | null>(null);
  const [isLoadingSolBalance, setIsLoadingSolBalance] = useState(false);

  // Cycle index state
  const [cycleIndex, setCycleIndex] = useState<number | null>(null);
  const [isLoadingCycleIndex, setIsLoadingCycleIndex] = useState(false);
  const [previousCycleIndex, setPreviousCycleIndex] = useState<number | null>(
    null
  );
  const [currentTime, setCurrentTime] = useState<Date>(new Date());

  // User account data state
  const [userAccountData, setUserAccountData] =
    useState<UserAccountData | null>(null);
  const [isLoadingUserData, setIsLoadingUserData] = useState(false);

  // Sponsor wallet address (converted from PDA if needed)
  const [sponsorWalletAddress, setSponsorWalletAddress] = useState<string>("");

  // Global account data state
  const [globalData, setGlobalData] = useState<GlobalAccountData | null>(null);
  const [isLoadingGlobalData, setIsLoadingGlobalData] = useState(false);

  // User positions state
  const [userPositions, setUserPositions] = useState<PositionData[]>([]);

  // Slot state - initialize with proper default values
  const [slotStatus, setSlotStatus] = useState<{
    isSlotTime: boolean;
    activeSlot: number | null;
    timeRemaining: number;
    daysRemaining: number;
    hoursRemaining: number;
    minutesRemaining: number;
    secondsRemaining: number;
    slotStatus: "waiting" | "slot1" | "slot2" | "ended";
  }>(() => {
    const status = getSlotStatus();
    return {
      isSlotTime: status.isSlotTime ?? false,
      activeSlot: status.activeSlot ?? null,
      timeRemaining: status.timeRemaining ?? 0,
      daysRemaining: status.daysRemaining ?? 0,
      hoursRemaining: status.hoursRemaining ?? 0,
      minutesRemaining: status.minutesRemaining ?? 0,
      secondsRemaining: status.secondsRemaining ?? 0,
      slotStatus: status.slotStatus ?? "waiting",
    };
  });
  const [selectedSlot, setSelectedSlot] = useState<number>(1); // Default to Slot 1
  const [slotCountdowns, setSlotCountdowns] = useState<{
    [key: number]: { minutes: number; seconds: number };
  }>({});
  const [isBuying, setIsBuying] = useState(false);
  const [isClaiming, setIsClaiming] = useState(false);
  const [isClaimingReferral, setIsClaimingReferral] = useState(false);
  const [selectedPositionForClaim, setSelectedPositionForClaim] =
    useState<PositionData | null>(null);

  // Modal slot countdown state
  const [modalSlotCountdowns, setModalSlotCountdowns] = useState<{
    [key: number]: {
      hours: number;
      minutes: number;
      seconds: number;
      hasStarted: boolean;
      slotTime: string;
    };
  }>({});

  // UI state
  const [showEditTemplate, setShowEditTemplate] = useState(false);
  const [showDownline, setShowDownline] = useState(false);
  const [countdown, setCountdown] = useState({
    days: 0,
    hours: 0,
    minutes: 0,
    seconds: 0,
  });
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isSocialModalOpen, setIsSocialModalOpen] = useState(false);
  const [claimingPosition, setClaimingPosition] = useState<PositionData | null>(
    null
  );
  const [socialTasks, setSocialTasks] = useState([
    {
      id: 1,
      name: "Follow our Twitter",
      url: "https://twitter.com/magicbox",
      completed: false,
    },
    {
      id: 2,
      name: "Join our Telegram",
      url: "https://t.me/magicbox",
      completed: false,
    },
    {
      id: 3,
      name: "Add to CoinMarketCap Watchlist",
      url: "https://coinmarketcap.com/currencies/magicbox/",
      completed: false,
    },
  ]);
  const [tasks, setTasks] = useState([
    { id: 1, name: "Follow our Twitter", status: "Pending", completed: false },
    { id: 2, name: "Join our Telegram", status: "Pending", completed: false },
    {
      id: 3,
      name: "Add to CoinMarketCap Watchlist",
      status: "Pending",
      completed: false,
    },
  ]);

  const tasksCompleted = tasks.filter((t) => t.completed).length;
  const socialTasksCompleted = socialTasks.filter((t) => t.completed).length;
  const allSocialTasksCompleted = socialTasksCompleted === socialTasks.length;

  // Sponsor address:
  // - Show referral[0] from user account data (upline/sponsor) if available
  // - Otherwise (not initialized or no referral data), use referral from URL
  const sponsorAddress = useMemo(() => {
    // Priority 1: Show referral[0] from user account data (upline/sponsor)
    if (userAccountData?.referral && userAccountData.referral.length > 0) {
      console.log("=== Referral Details ===");
      console.log("User Initialized:", userInitialized);
      console.log("Referral Array:", userAccountData.referral);
      console.log("Referral Length:", userAccountData.referral.length);
      console.log(
        "Sponsor Address (referral[0]):",
        userAccountData.referral[0].toString()
      );
      if (userAccountData.referral.length > 1) {
        console.log("Referral[1]:", userAccountData.referral[1].toString());
      }
      if (userAccountData.referral.length > 2) {
        console.log("Referral[2]:", userAccountData.referral[2].toString());
      }
      console.log("=========================");
      return userAccountData.referral[0].toString(); // First person in referral array (upline/sponsor)
    }
    // Priority 2: If user not initialized yet or no referral data, use referral from URL (if any)
    if (referralAddress) {
      console.log("=== Referral Details ===");
      console.log("User Initialized:", userInitialized);
      console.log("Using referral from URL:", referralAddress);
      console.log("=========================");
      return referralAddress;
    }
    console.log("=== Referral Details ===");
    console.log("User Initialized:", userInitialized);
    console.log("No referral data available");
    console.log("=========================");
    return "";
  }, [userInitialized, userAccountData, referralAddress]);

  // Connection - using mainnet-beta
  // Note: Public RPC endpoints may have rate limits. For production, consider using a custom RPC provider
  // Memoize connection to prevent recreation on every render
  const connection = useMemo(
    () =>
      new Connection(
        import.meta.env.VITE_SOLANA_RPC_URL ||
        "https://lb.drpc.live/solana/AsDUKCdAJU-gvfbFDMFe_ir_kud58KoR8JvhKjINvnIG",
        "confirmed"
      ),
    []
  );

  // Convert sponsor address (PDA) to wallet address
  useEffect(() => {
    const convertSponsorAddress = async () => {
      if (!sponsorAddress || !isConnected || !connection) {
        setSponsorWalletAddress(sponsorAddress || "");
        return;
      }

      try {
        const sponsorPublicKey = new PublicKey(sponsorAddress);
        const walletAddress = await getWalletAddressFromPDA(
          connection,
          sponsorPublicKey
        );

        if (walletAddress) {
          console.log(
            "Sponsor PDA converted to wallet:",
            sponsorAddress,
            "->",
            walletAddress.toString()
          );
          setSponsorWalletAddress(walletAddress.toString());
        } else {
          setSponsorWalletAddress(sponsorAddress);
        }
      } catch (error) {
        console.error("Error converting sponsor address:", error);
        // If conversion fails, use original address
        setSponsorWalletAddress(sponsorAddress);
      }
    };

    convertSponsorAddress();
  }, [sponsorAddress, connection, isConnected]);

  // Format address to show first 5, ..., last 5
  const formatAddress = (address: string) => {
    if (!address || address.length <= 10) {
      return address;
    }
    return `${address.slice(0, 5)}...${address.slice(-5)}`;
  };

  // TODO: Replace with actual API call
  // useEffect(() => {
  //   const fetchSponsorAddress = async () => {
  //     try {
  //       const response = await fetch('/api/sponsor-address');
  //       const data = await response.json();
  //       setSponsorAddress(data.address);
  //     } catch (error) {
  //       console.error('Error fetching sponsor address:', error);
  //     }
  //   };
  //   fetchSponsorAddress();
  // }, []);

  // Cycle cards computed from user positions
  const cycleCards = useMemo(() => {
    if (!userPositions || userPositions.length === 0) return [];

    return userPositions.map((position, index) => {
      // Format date from Unix timestamp
      const purchaseDate = new Date(position.purchasedAt * 1000);
      const formattedDate = purchaseDate.toLocaleString("en-GB", {
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
      });

      // Calculate reward based on rate of return from global data
      const rewardPercent = globalData?.rateOfReturn
        ? `+${(globalData.rateOfReturn / 100).toFixed(0)}%`
        : "+10%";

      // Can claim if:
      // 1. Position is for current cycle
      // 2. 6 days have passed since purchase (claim on 6th day)
      // 3. Not already claimed
      const currentCycleIndex = globalData?.cycleIndex || 0;
      const isCurrentCycle = position.cycleIndex === currentCycleIndex;

      // Check if 6 days have passed since purchase
      const purchaseTime = position.purchasedAt * 1000; // Convert to milliseconds
      const sixDaysInMs = 6 * 24 * 60 * 60 * 1000;
      const canClaimAfterDate = new Date(purchaseTime + sixDaysInMs);
      const isAfter6Days = Date.now() >= purchaseTime + sixDaysInMs;

      const canClaim = isCurrentCycle && isAfter6Days && !position.claimed;

      return {
        id: index + 1,
        cycle: position.cycleIndex,
        slot: position.slots,
        deposited: position.deposited.toLocaleString(),
        purchasedAt: formattedDate,
        reward: rewardPercent,
        canClaim,
        isAfter6Days,
        canClaimAfterDate,
        position, // Keep original position for claim function
      };
    });
  }, [userPositions, globalData]);

  // Check if we should show "Wait for next cycle" button
  // Show when:
  // 1. Slots are sold out, OR
  // 2. Cycle has incremented (new cycle started, wait for tomorrow's purchase time)
  const shouldWaitForNextCycle = useMemo(() => {
    if (!globalData) return false;

    const slotsSoldOut = globalData.soldInCycle >= globalData.baseSlotSize;

    // Check if cycle has incremented (new cycle started)
    const cycleIncremented =
      previousCycleIndex !== null && globalData.cycleIndex > previousCycleIndex;

    // Show wait button if slots are sold out OR cycle has incremented
    return slotsSoldOut || cycleIncremented;
  }, [globalData, previousCycleIndex]);

  // Calculate countdown to next day's 11:45 AM
  // Always calculate when slots are sold out OR cycle has incremented
  const nextCycleCountdown = useMemo(() => {
    if (!globalData) return null;

    const slotsSoldOut = globalData.soldInCycle >= globalData.baseSlotSize;
    const cycleIncremented =
      previousCycleIndex !== null && globalData.cycleIndex > previousCycleIndex;

    // Only show countdown if slots are sold out or cycle has incremented
    if (!slotsSoldOut && !cycleIncremented) return null;

    const now = getCurrentIST();
    const nextDaySlotStart = getNextDaySlotStartTime();
    const timeDiff = nextDaySlotStart.getTime() - now.getTime();

    if (timeDiff <= 0) return null;

    const days = Math.floor(timeDiff / (24 * 60 * 60 * 1000));
    const hours = Math.floor(
      (timeDiff % (24 * 60 * 60 * 1000)) / (60 * 60 * 1000)
    );
    const minutes = Math.floor((timeDiff % (60 * 60 * 1000)) / 60000);
    const seconds = Math.floor((timeDiff % 60000) / 1000);

    return { days, hours, minutes, seconds, totalMs: timeDiff };
  }, [globalData, previousCycleIndex, currentTime]);

  // Update wallet address for referral link immediately when wallet connects
  useEffect(() => {
    const updateWalletAddress = () => {
      const address = publicKey || window.solana?.publicKey?.toString() || null;
      if (address && address !== walletAddressForReferral) {
        setWalletAddressForReferral(address);
      } else if (!address && walletAddressForReferral) {
        setWalletAddressForReferral(null);
      }
    };

    // Update immediately
    updateWalletAddress();

    // Also check periodically in case wallet state updates asynchronously
    const interval = setInterval(updateWalletAddress, 500);

    // Listen for wallet connection events
    if (window.solana) {
      const handleAccountChange = () => {
        updateWalletAddress();
        // Only reload on accountChanged, not on connect
        // The accountChanged event will be handled by the separate useEffect
      };

      const handleConnect = () => {
        updateWalletAddress();
        // Don't reload on connect, just update the address
      };

      window.solana.on("accountChanged", handleAccountChange);
      window.solana.on("connect", handleConnect);

      return () => {
        clearInterval(interval);
        if (window.solana) {
          window.solana.removeListener?.("accountChanged", handleAccountChange);
          window.solana.removeListener?.("connect", handleConnect);
        }
      };
    }

    return () => clearInterval(interval);
  }, [publicKey, isConnected, walletAddressForReferral]);

  // Check for referral in URL on mount
  useEffect(() => {
    const urlParams = new URLSearchParams(window.location.search);
    const referral = urlParams.get("referral");

    if (referral) {
      try {
        // Validate it's a valid Solana address
        new PublicKey(referral);
        setReferralAddress(referral);
        setHasReferral(true);
      } catch (error) {
        console.error("Invalid referral address:", error);
        setHasReferral(false);
      }
    } else {
      setHasReferral(false);
    }
  }, []);

  // Track if we've already checked for this publicKey to prevent duplicate checks
  const checkedPublicKeyRef = useRef<string | null>(null);
  const isCheckingRef = useRef(false);

  // Check user account existence - runs regardless of referral
  // If user already has an account, they can buy slots without referral
  useEffect(() => {
    const checkUserAccount = async () => {
      // Don't check if already checking
      if (isCheckingRef.current) {
        return;
      }

      if (!isConnected || !publicKey) {
        setIsCheckingUser(false);
        setUserInitialized(false);
        checkedPublicKeyRef.current = null;
        return;
      }

      // Skip if we've already successfully confirmed this user exists
      // But allow re-check if user was marked as NOT initialized (might have been RPC error)
      if (checkedPublicKeyRef.current === publicKey && userInitialized) {
        setIsCheckingUser(false);
        return;
      }

      try {
        isCheckingRef.current = true;
        setIsCheckingUser(true);
        const userPublicKey = new PublicKey(publicKey);

        // Primary check: use checkUserAccountExists with retry logic
        const exists = await checkUserAccountExists(connection, userPublicKey);

        if (exists) {
          // User already has an account - can buy slots
          setUserInitialized(true);
          console.log("User account exists, can buy slots");
          checkedPublicKeyRef.current = publicKey;
        } else {
          // Secondary check: try to fetch user account data directly
          // This provides a double-check in case the primary check failed due to RPC issues
          const userData = await getUserAccountData(connection, userPublicKey);
          if (userData && userData.owner) {
            // User data exists, so the user IS initialized
            setUserInitialized(true);
            console.log("User account confirmed via getUserAccountData");
            checkedPublicKeyRef.current = publicKey;
          } else {
            // User definitely needs to initialize
            setUserInitialized(false);
            console.log("User account does not exist, needs initialization");
            // Don't cache failed checks - allow retry on next render
          }
        }
      } catch (error) {
        console.error("Error checking user account:", error);
        // Don't set userInitialized to false on error - keep current state
        // This prevents existing users from seeing initialize button due to RPC issues
        checkedPublicKeyRef.current = null; // Reset so we can retry
      } finally {
        setIsCheckingUser(false);
        isCheckingRef.current = false;
      }
    };

    checkUserAccount();
  }, [isConnected, publicKey, connection, userInitialized]);

  // Safety net: If userAccountData is available, user is definitely initialized
  // This catches cases where checkUserAccountExists might fail but data fetch succeeds
  useEffect(() => {
    if (userAccountData && userAccountData.owner && !userInitialized) {
      console.log("User account data available - marking user as initialized");
      setUserInitialized(true);
      if (publicKey) {
        checkedPublicKeyRef.current = publicKey;
      }
    }
  }, [userAccountData, userInitialized, publicKey]);

  // Initialize user function
  // Users MUST have a referral in the URL to initialize
  const handleInitializeUser = useCallback(async () => {
    if (!isConnected || !publicKey) {
      alert("Please connect your wallet first");
      return;
    }

    if (!hasReferral || !referralAddress) {
      alert("Referral address is required in the URL to create an account");
      return;
    }

    // Wait for global data to be loaded - we need nullAddress from the on-chain config
    if (!globalData || !globalData.nullAddress) {
      alert(
        "Please wait for data to load before initializing. If this persists, refresh the page."
      );
      return;
    }

    try {
      setIsInitializing(true);

      // Validate publicKey before creating PublicKey instance
      if (!publicKey || typeof publicKey !== "string") {
        throw new Error(
          "Invalid public key: publicKey is required and must be a string"
        );
      }

      let userPublicKey: PublicKey;
      try {
        userPublicKey = new PublicKey(publicKey);
      } catch (error: any) {
        throw new Error(`Invalid public key format: ${error.message}`);
      }

      // Validate the PublicKey is valid
      if (!userPublicKey || !userPublicKey.toBase58) {
        throw new Error(
          "Invalid public key: failed to create PublicKey instance"
        );
      }

      if (!window.solana) {
        throw new Error("Phantom wallet not found");
      }

      // Ensure we have the required methods
      if (
        !window.solana.signTransaction ||
        !window.solana.signAllTransactions
      ) {
        throw new Error("Phantom wallet methods not available");
      }

      // Validate wallet's publicKey matches
      if (window.solana.publicKey) {
        const phantomPublicKey = window.solana.publicKey.toString();
        if (phantomPublicKey !== publicKey) {
          console.warn("Public key mismatch:", {
            expected: publicKey,
            actual: phantomPublicKey,
          });
        }
      }

      // Create wallet adapter with proper method binding
      // Ensure window.solana is available and connected
      if (!window.solana) {
        throw new Error(
          "Phantom wallet not found. Please install Phantom wallet."
        );
      }

      const solana = window.solana;

      // Ensure wallet is connected
      if (!solana.isConnected || !solana.publicKey) {
        throw new Error(
          "Phantom wallet is not connected. Please connect your wallet first."
        );
      }

      // Verify the public key matches
      if (solana.publicKey.toString() !== userPublicKey.toString()) {
        throw new Error(
          "Wallet public key mismatch. Please reconnect your wallet."
        );
      }

      // Create wallet adapter with methods bound to solana object
      const wallet = {
        publicKey: userPublicKey,
        signTransaction: async (
          transaction: Transaction
        ): Promise<Transaction> => {
          if (!solana || !solana.signTransaction) {
            throw new Error(
              "signTransaction method not available on Phantom wallet"
            );
          }
          try {
            // Ensure transaction is valid
            if (!transaction || !transaction.recentBlockhash) {
              throw new Error("Invalid transaction: missing recentBlockhash");
            }
            // Call Phantom's signTransaction method
            const result = await solana.signTransaction(transaction);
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
          if (!solana || !solana.signAllTransactions) {
            throw new Error(
              "signAllTransactions method not available on Phantom wallet"
            );
          }
          try {
            // Ensure transactions array is valid
            if (
              !transactions ||
              !Array.isArray(transactions) ||
              transactions.length === 0
            ) {
              throw new Error("Invalid transactions array");
            }
            // Call Phantom's signAllTransactions method
            const result = await solana.signAllTransactions(transactions);
            if (!result || !Array.isArray(result)) {
              throw new Error("Transaction signing returned invalid result");
            }
            return result;
          } catch (error: any) {
            console.error("Error in signAllTransactions:", error);
            throw new Error(
              `Failed to sign transactions: ${error.message || error.toString()
              }`
            );
          }
        },
      };

      // Validate wallet before creating program
      if (!wallet.publicKey || !(wallet.publicKey instanceof PublicKey)) {
        throw new Error(
          "Invalid wallet: publicKey must be a valid PublicKey instance"
        );
      }

      // Get referral levels (level1, level2, level3)
      // At initialization, userAccountData is null, so pass null
      // Pass nullAddress from global config for proper fallback handling
      const [level1Wallet, level2Wallet, level3Wallet] =
        await getReferralLevels(connection, referralAddress, null);

      // Validate that all wallet addresses are on-curve (not PDAs)
      // If a wallet address is already a PDA, we cannot derive a PDA from it
      const isOnCurve = (pubkey: PublicKey) =>
        PublicKey.isOnCurve(pubkey.toBuffer());

      if (!isOnCurve(level1Wallet)) {
        throw new Error(
          `Invalid level1 wallet address: ${level1Wallet.toString()} is a PDA. ` +
          "The referral address must be a wallet address (on-curve), not a PDA."
        );
      }
      if (!isOnCurve(level2Wallet)) {
        throw new Error(
          `Invalid level2 wallet address: ${level2Wallet.toString()} is a PDA. ` +
          "The referral address must be a wallet address (on-curve), not a PDA."
        );
      }
      if (!isOnCurve(level3Wallet)) {
        throw new Error(
          `Invalid level3 wallet address: ${level3Wallet.toString()} is a PDA. ` +
          "The referral address must be a wallet address (on-curve), not a PDA."
        );
      }

      // Convert wallet addresses to user account PDAs
      // The program expects user account PDAs, not wallet addresses
      const [level1PDA] = getUserAccountPDA(level1Wallet);
      const [level2PDA] = getUserAccountPDA(level2Wallet);
      const [level3PDA] = getUserAccountPDA(level3Wallet);

      console.log("Referral levels (wallets) for initializeUser:", {
        level1Wallet: level1Wallet.toString(),
        level1IsOnCurve: isOnCurve(level1Wallet),
        level2Wallet: level2Wallet.toString(),
        level2IsOnCurve: isOnCurve(level2Wallet),
        level3Wallet: level3Wallet.toString(),
        level3IsOnCurve: isOnCurve(level3Wallet),
      });

      console.log("Referral levels (PDAs) for initializeUser:", {
        level1PDA: level1PDA.toString(),
        level1PDAIsOnCurve: isOnCurve(level1PDA),
        level2PDA: level2PDA.toString(),
        level2PDAIsOnCurve: isOnCurve(level2PDA),
        level3PDA: level3PDA.toString(),
        level3PDAIsOnCurve: isOnCurve(level3PDA),
      });

      // Validate that all referral accounts exist before initializing
      // IMPORTANT: The program expects UserAccount PDAs for level1, level2, level3
      // If a referrer doesn't exist, we use the nullAddress from global config
      // The nullAddress may be used DIRECTLY (not as a wallet to derive PDA from)
      // or it may need to have a UserAccount PDA
      const nullAddress = globalData.nullAddress;

      // Try both approaches: PDA derived from nullAddress AND nullAddress directly
      const [fallbackPDA] = getUserAccountPDA(nullAddress);

      console.log("=== Fallback Address Analysis ===");
      console.log("nullAddress from global config:", nullAddress.toString());
      console.log(
        "Derived fallbackPDA from nullAddress:",
        fallbackPDA.toString()
      );

      // First, check if all three referral levels exist
      const level1Exists = await checkUserAccountExists(
        connection,
        level1Wallet
      );
      const level2Exists = await checkUserAccountExists(
        connection,
        level2Wallet
      );
      const level3Exists = await checkUserAccountExists(
        connection,
        level3Wallet
      );

      console.log("Referral account existence check:", {
        level1Wallet: level1Wallet.toString(),
        level1Exists,
        level2Wallet: level2Wallet.toString(),
        level2Exists,
        level3Wallet: level3Wallet.toString(),
        level3Exists,
      });

      // Only check fallback if we actually need it (i.e., if any level doesn't exist)
      const needsFallback = !level1Exists || !level2Exists || !level3Exists;
      let fallbackPDAExists = false;

      if (needsFallback) {
        console.log("=== Fallback Address Analysis (needed) ===");
        console.log("nullAddress from global config:", nullAddress.toString());
        console.log(
          "Derived fallbackPDA from nullAddress:",
          fallbackPDA.toString()
        );

        // Check if nullAddress has an initialized user account
        fallbackPDAExists = await checkUserAccountExists(
          connection,
          nullAddress
        );
        console.log(
          "Does nullAddress have a UserAccount PDA?:",
          fallbackPDAExists
        );

        // CRITICAL CHECK: If the fallback doesn't exist AND we need it, we cannot proceed
        if (!fallbackPDAExists) {
          throw new Error(
            "The program's fallback referral account (nullAddress) has not been initialized. " +
            "Please contact the admin to initialize the nullAddress account, or use a valid referral link from an existing user."
          );
        }
      } else {
        console.log("All referral levels exist - no fallback needed");
      }

      // Determine the final level PDAs to use.
      // The program ALWAYS expects the UserAccount PDA, not the wallet address.
      const getFinalPDA = (wallet: PublicKey, exists: boolean) => {
        if (exists) {
          const [pda] = getUserAccountPDA(wallet);
          return pda;
        }
        // If it doesn't exist, we MUST use the fallback PDA derived from nullAddress
        return fallbackPDA;
      };

      const finalLevel1PDA = getFinalPDA(level1Wallet, level1Exists);
      const finalLevel2PDA = getFinalPDA(level2Wallet, level2Exists);
      const finalLevel3PDA = getFinalPDA(level3Wallet, level3Exists);

      console.log("=== Final PDA Resolution ===");
      console.log(
        "level1:",
        finalLevel1PDA.toString(),
        level1Exists ? "(from level1Wallet)" : "(from fallback)"
      );
      console.log(
        "level2:",
        finalLevel2PDA.toString(),
        level2Exists ? "(from level2Wallet)" : "(from fallback)"
      );
      console.log(
        "level3:",
        finalLevel3PDA.toString(),
        level3Exists ? "(from level3Wallet)" : "(from fallback)"
      );

      if (!level1Exists || !level2Exists || !level3Exists) {
        console.warn("Some referral accounts don't exist, using fallback:", {
          nullAddress: nullAddress.toString(),
          fallbackPDA: fallbackPDA.toString(),
          fallbackPDAExists,
          level1Missing: !level1Exists,
          level2Missing: !level2Exists,
          level3Missing: !level3Exists,
        });
      }

      // Verify PDAs match expected derivation AND check on-chain account ownership
      // CRITICAL: Show exact seed derivation to match Rust program
      const verifyPDADerivation = async (
        pda: PublicKey,
        wallet: PublicKey,
        levelName: string
      ) => {
        // Show exactly how we're deriving the PDA (CRITICAL for debugging)
        console.log(`=== ${levelName} PDA Derivation Debug ===`);
        console.log(`${levelName} Wallet:`, wallet.toString());
        console.log(
          `${levelName} Wallet is on-curve:`,
          PublicKey.isOnCurve(wallet.toBuffer())
        );
        console.log("Program ID:", PROGRAM_ID.toString());
        console.log("Seeds used: [Buffer.from(''), wallet.toBuffer()]");

        const [expectedPDA, bump] = getUserAccountPDA(wallet);
        console.log(`Expected PDA (derived): ${expectedPDA.toString()}`);
        console.log(`Actual PDA (passed): ${pda.toString()}`);
        console.log(`Bump: ${bump}`);
        console.log(`Match: ${expectedPDA.equals(pda) ? "✅ YES" : "❌ NO"}`);

        if (!expectedPDA.equals(pda)) {
          console.error(`❌ PDA MISMATCH for ${levelName}:`, {
            wallet: wallet.toString(),
            expectedPDA: expectedPDA.toString(),
            actualPDA: pda.toString(),
            seeds: ["", wallet.toString()],
          });
          return false;
        }

        // Verify the PDA account exists and is owned by our program
        try {
          const accountInfo = await connection.getAccountInfo(pda);
          if (!accountInfo) {
            console.error(
              `${levelName} PDA does not exist on-chain:`,
              pda.toString()
            );
            return false;
          }
          if (!accountInfo.owner.equals(PROGRAM_ID)) {
            console.error(`${levelName} PDA is not owned by our program:`, {
              pda: pda.toString(),
              owner: accountInfo.owner.toString(),
              expectedOwner: PROGRAM_ID.toString(),
            });
            return false;
          }
          console.log(`✅ ${levelName} PDA verified:`, {
            wallet: wallet.toString(),
            pda: pda.toString(),
            owner: accountInfo.owner.toString(),
            dataLength: accountInfo.data.length,
            bump: bump,
          });
          return true;
        } catch (error) {
          console.error(`Error verifying ${levelName} PDA on-chain:`, error);
          return false;
        }
      };

      console.log("=== PDA Verification Before Transaction ===");
      const level1Valid = await verifyPDADerivation(
        finalLevel1PDA,
        level1Wallet,
        "level1"
      );
      const level2Valid = await verifyPDADerivation(
        finalLevel2PDA,
        level2Wallet,
        "level2"
      );
      const level3Valid = await verifyPDADerivation(
        finalLevel3PDA,
        level3Wallet,
        "level3"
      );

      if (!level1Valid || !level2Valid || !level3Valid) {
        throw new Error(
          "PDA verification failed. One or more referral account PDAs are invalid, don't exist, or are not owned by the program."
        );
      }

      console.log("Final referral levels (PDAs) for initializeUser:", {
        level1Wallet: level1Wallet.toString(),
        level1PDA: finalLevel1PDA.toString(),
        level2Wallet: level2Wallet.toString(),
        level2PDA: finalLevel2PDA.toString(),
        level3Wallet: level3Wallet.toString(),
        level3PDA: finalLevel3PDA.toString(),
      });

      const program = getProgram(connection, wallet);

      // Referral levels are already derived above (lines 787-818)
      // Using the same logic as buySlots: getReferralLevels + getUserAccountPDA

      // Log all initializeUser parameters
      console.log("=== initializeUser Parameters ===");
      console.log("program:", program);
      console.log("user (userPublicKey):", userPublicKey.toString());
      console.log("level1:", level1PDA.toString());
      console.log("level2:", level2PDA.toString());
      console.log("level3:", level3PDA.toString());
      console.log("===========================");

      const tx = await initializeUser(
        program,
        userPublicKey,
        level1PDA, // Use PDA (same as buySlots)
        level2PDA, // Use PDA (same as buySlots)
        level3PDA, // Use PDA (same as buySlots)
        wallet, // Pass wallet adapter for signing
        level1Wallet, // Pass wallet addresses for debugging
        level2Wallet,
        level3Wallet
      );

      console.log("User initialized:", tx);
      setUserInitialized(true);
      // Update the checked ref so we don't check again
      checkedPublicKeyRef.current = publicKey;
      alert("User initialized successfully!");
    } catch (error: any) {
      console.error("Error initializing user:", error);
      alert(`Failed to initialize user: ${error.message}`);
    } finally {
      setIsInitializing(false);
    }
  }, [
    isConnected,
    publicKey,
    hasReferral,
    referralAddress,
    connection,
    globalData,
  ]);

  // Update slot status every second
  useEffect(() => {
    const interval = setInterval(() => {
      // Pass globalData to check slot availability
      const status = getSlotStatus(globalData);
      // Ensure all fields are present
      setSlotStatus({
        isSlotTime: status.isSlotTime ?? false,
        activeSlot: status.activeSlot ?? null,
        timeRemaining: status.timeRemaining ?? 0,
        daysRemaining: status.daysRemaining ?? 0,
        hoursRemaining: status.hoursRemaining ?? 0,
        minutesRemaining: status.minutesRemaining ?? 0,
        secondsRemaining: status.secondsRemaining ?? 0,
        slotStatus: status.slotStatus ?? "waiting",
      });

      // Update current time to trigger nextCycleCountdown recalculation
      setCurrentTime(new Date());

      // Update countdowns for each slot
      const countdowns: {
        [key: number]: { minutes: number; seconds: number };
      } = {};
      // Only show countdown for slots 1 and 2
      for (let i = 1; i <= 2; i++) {
        const slotInfo = getSlotDisplayInfo(i, status, globalData);
        if (
          slotInfo.timeRemaining !== null &&
          slotInfo.timeRemaining !== Infinity
        ) {
          const minutes = Math.floor(slotInfo.timeRemaining / 60000);
          const seconds = Math.floor((slotInfo.timeRemaining % 60000) / 1000);
          countdowns[i] = { minutes, seconds };
        }
      }
      setSlotCountdowns(countdowns);

      // Update modal slot countdowns
      const modalCountdowns: {
        [key: number]: {
          hours: number;
          minutes: number;
          seconds: number;
          hasStarted: boolean;
          slotTime: string;
        };
      } = {};
      // Only show modal countdown for slots 1 and 2
      for (let i = 1; i <= 2; i++) {
        const countdown = getSlotStartCountdown(i);
        modalCountdowns[i] = countdown;
      }
      setModalSlotCountdowns(modalCountdowns);
    }, 1000);

    return () => clearInterval(interval);
  }, [globalData]);

  // Fetch token balance when wallet is connected
  useEffect(() => {
    let isInitialLoad = true;

    const fetchTokenBalance = async () => {
      if (!isConnected || !publicKey) {
        setTokenBalance(null);
        return;
      }

      try {
        // Only show loading on initial load
        if (isInitialLoad) {
          setIsLoadingBalance(true);
        }

        const userPublicKey = new PublicKey(publicKey);
        const balance = await getTokenBalance(connection, userPublicKey);

        // Only update if balance changed
        setTokenBalance((prevBalance) => {
          if (prevBalance !== balance) {
            return balance;
          }
          return prevBalance;
        });
      } catch (error) {
        console.error("Error fetching token balance:", error);
        setTokenBalance(0);
      } finally {
        if (isInitialLoad) {
          setIsLoadingBalance(false);
          isInitialLoad = false;
        }
      }
    };

    fetchTokenBalance();

    // Refresh balance every 10 seconds
    const interval = setInterval(fetchTokenBalance, 10000);

    return () => clearInterval(interval);
  }, [isConnected, publicKey, connection]);

  // Fetch SOL balance when wallet is connected
  useEffect(() => {
    let isInitialLoad = true;

    const fetchSolBalance = async () => {
      if (!isConnected || !publicKey) {
        console.log("SOL balance fetch skipped: wallet not connected", {
          isConnected,
          publicKey,
        });
        setSolBalance(null);
        setIsLoadingSolBalance(false);
        return;
      }

      try {
        // Only show loading on initial load
        if (isInitialLoad) {
          console.log("Starting SOL balance fetch...", { publicKey });
          setIsLoadingSolBalance(true);
        }

        // Validate publicKey before creating PublicKey instance
        if (!publicKey || typeof publicKey !== "string") {
          console.error("Invalid publicKey for SOL balance:", publicKey);
          setSolBalance(null);
          setIsLoadingSolBalance(false);
          return;
        }

        // Validate connection
        if (!connection) {
          console.error("Connection is not available");
          setSolBalance(null);
          setIsLoadingSolBalance(false);
          return;
        }

        const userPublicKey = new PublicKey(publicKey);
        const balance = await getSolBalance(connection, userPublicKey);

        // Only set balance if it's a valid number and if it changed
        if (typeof balance === "number" && !isNaN(balance)) {
          setSolBalance((prevBalance) => {
            if (
              prevBalance === null ||
              Math.abs(prevBalance - balance) >= 0.000001
            ) {
              return balance;
            }
            return prevBalance;
          });
        } else {
          console.error("Invalid balance returned:", balance);
          setSolBalance(null);
        }
      } catch (error: any) {
        console.error("Error fetching SOL balance in useEffect:", error);
        setSolBalance(null);
      } finally {
        if (isInitialLoad) {
          setIsLoadingSolBalance(false);
          isInitialLoad = false;
        }
      }
    };

    // Fetch immediately
    fetchSolBalance();

    // Refresh balance every 10 seconds
    const interval = setInterval(fetchSolBalance, 10000);

    return () => clearInterval(interval);
  }, [isConnected, publicKey, connection]);

  // Fetch cycle index from global account
  useEffect(() => {
    let isInitialLoad = true;

    const fetchCycleIndex = async () => {
      try {
        // Only show loading on initial load
        if (isInitialLoad) {
          setIsLoadingCycleIndex(true);
        }

        // Pass the connected wallet's public key if available
        let walletPublicKey: PublicKey | undefined;
        if (isConnected && publicKey) {
          try {
            walletPublicKey = new PublicKey(publicKey);
          } catch (error) {
            console.warn("Invalid public key for cycle index fetch:", error);
          }
        }
        const index = await getCycleIndex(
          connection,
          undefined,
          walletPublicKey
        );

        // Only update if cycle index changed
        setCycleIndex((prevIndex) => {
          if (prevIndex !== index) {
            return index;
          }
          return prevIndex;
        });
      } catch (error) {
        console.error("Error fetching cycle index:", error);
        setCycleIndex(null);
      } finally {
        if (isInitialLoad) {
          setIsLoadingCycleIndex(false);
          isInitialLoad = false;
        }
      }
    };

    fetchCycleIndex();

    // Refresh cycle index every 30 seconds
    const interval = setInterval(fetchCycleIndex, 30000);

    return () => clearInterval(interval);
  }, [connection, isConnected, publicKey]);

  // Fetch global account data
  useEffect(() => {
    let isInitialLoad = true;

    const fetchGlobalData = async () => {
      try {
        // Only show loading on initial load
        if (isInitialLoad) {
          setIsLoadingGlobalData(true);
        }

        const data = await getGlobalAccountData(connection);

        // Only update if data changed
        setGlobalData((prevData) => {
          if (!compareGlobalData(prevData, data)) {
            // Log available slots and total slots
            if (data) {
              const totalSlots = data.baseSlotSize;
              const availableSlots = data.baseSlotSize - data.soldInCycle;
              console.log("=== SLOT INFORMATION ===");
              console.log("Total Slots:", totalSlots);
              console.log("Available Slots:", availableSlots);
              console.log("Sold In Cycle:", data.soldInCycle);
              console.log("========================");
            }
            return data;
          }
          return prevData;
        });

        // Only update cycle index if it changed
        if (data) {
          setCycleIndex((prevIndex) => {
            if (prevIndex !== data.cycleIndex) {
              // Track previous cycle index before updating
              if (prevIndex !== null) {
                setPreviousCycleIndex(prevIndex);
              } else {
                // On initial load, set previousCycleIndex to current cycleIndex
                setPreviousCycleIndex(data.cycleIndex);
              }
              return data.cycleIndex;
            }
            return prevIndex;
          });
        }
      } catch (error) {
        console.error("Error fetching global data:", error);
      } finally {
        if (isInitialLoad) {
          setIsLoadingGlobalData(false);
          isInitialLoad = false;
        }
      }
    };

    fetchGlobalData();

    // Refresh global data every 30 seconds
    const interval = setInterval(fetchGlobalData, 30000);

    return () => clearInterval(interval);
  }, [connection]);

  // Log available slots and total slots whenever globalData changes
  useEffect(() => {
    if (globalData) {
      const totalSlots = globalData.baseSlotSize;
      const availableSlots = globalData.baseSlotSize - globalData.soldInCycle;
      console.log("=== SLOT INFORMATION (Updated) ===");
      console.log("Total Slots:", totalSlots);
      console.log("Available Slots:", availableSlots);
      console.log("Sold In Cycle:", globalData.soldInCycle);
      console.log("===================================");
    }
  }, [globalData]);

  // Fetch user account data and positions
  useEffect(() => {
    let isInitialLoad = true;

    const fetchUserData = async () => {
      if (!isConnected || !publicKey) {
        setUserAccountData(null);
        setUserPositions([]);
        return;
      }

      try {
        // Only show loading on initial load
        if (isInitialLoad) {
          setIsLoadingUserData(true);
        }

        const userPublicKey = new PublicKey(publicKey);

        // Fetch user account data
        const userData = await getUserAccountData(connection, userPublicKey);

        // Only update if user data changed
        setUserAccountData((prevData) => {
          if (!compareUserData(prevData, userData)) {
            return userData;
          }
          return prevData;
        });

        // Fetch user positions if we have cycle indices
        if (userData && userData.noOfCycle && userData.noOfCycle.length > 0) {
          const positions = await getUserPositions(
            connection,
            userPublicKey,
            userData.noOfCycle
          );

          // Only update positions if they changed
          setUserPositions((prevPositions) => {
            if (!comparePositions(prevPositions, positions)) {
              return positions;
            }
            return prevPositions;
          });
        } else {
          setUserPositions([]);
        }
      } catch (error) {
        console.error("Error fetching user data:", error);
        setUserAccountData(null);
        setUserPositions([]);
      } finally {
        if (isInitialLoad) {
          setIsLoadingUserData(false);
          isInitialLoad = false;
        }
      }
    };

    fetchUserData();

    // Refresh user data every 15 seconds
    const interval = setInterval(fetchUserData, 15000);

    return () => clearInterval(interval);
  }, [connection, isConnected, publicKey]);

  // Check if user has never bought any slots (first purchase)
  const hasNeverBoughtSlots = useMemo(() => {
    return (
      (!userAccountData?.totalSlots || userAccountData.totalSlots === 0) &&
      (!userPositions || userPositions.length === 0)
    );
  }, [userAccountData, userPositions]);

  // Check if referral is required for purchase
  const requiresReferralForPurchase = useMemo(() => {
    // If user has never bought slots and doesn't have a referral link, they need one
    return hasNeverBoughtSlots && !hasReferral;
  }, [hasNeverBoughtSlots, hasReferral]);

  // Handle slot buy
  // Slot 1 = quantity 1, Slot 2 = quantity 2
  // const handleBuySlot = useCallback(
  //   async (slotNumber: number) => {
  //     // Quantity is determined by slot number
  //     const qty = slotNumber; // Slot 1 → 1, Slot 2 → 2

  //     if (!isConnected || !publicKey) {
  //       alert("Please connect your wallet first");
  //       return;
  //     }

  //     // For first-time purchases, require a referral link
  //     if (requiresReferralForPurchase) {
  //       alert(
  //         "Referral address required for first purchase. Please use a referral link to buy slots."
  //       );
  //       return;
  //     }

  //     // For first-time users (not initialized), require a referral link
  //     if (!userInitialized && !hasReferral) {
  //       alert(
  //         "Referral address required. Please use a referral link to create an account first."
  //       );
  //       return;
  //     }

  //     if (!userInitialized) {
  //       alert("Please initialize your account first");
  //       return;
  //     }

  //     if (!slotStatus.isSlotTime) {
  //       alert(
  //         "Slots are not available at this time. Please wait until 11:45 AM IST."
  //       );
  //       return;
  //     }

  //     const slotInfo = getSlotDisplayInfo(slotNumber, slotStatus, globalData);
  //     if (!slotInfo.available) {
  //       alert(`Slot ${slotNumber} is not available yet`);
  //       return;
  //     }

  //     try {
  //       setIsBuying(true);
  //       const userPublicKey = new PublicKey(publicKey);

  //       if (!window.solana) {
  //         throw new Error("Phantom wallet not found");
  //       }

  //       // Ensure we have the required methods
  //       if (
  //         !window.solana.signTransaction ||
  //         !window.solana.signAllTransactions
  //       ) {
  //         throw new Error("Phantom wallet methods not available");
  //       }

  //       // Create wallet adapter with proper method binding
  //       const wallet = {
  //         publicKey: userPublicKey,
  //         signTransaction: async (
  //           transaction: Transaction
  //         ): Promise<Transaction> => {
  //           if (!window.solana?.signTransaction) {
  //             throw new Error("signTransaction not available");
  //           }
  //           return await window.solana.signTransaction(transaction);
  //         },
  //         signAllTransactions: async (
  //           transactions: Transaction[]
  //         ): Promise<Transaction[]> => {
  //           if (!window.solana?.signAllTransactions) {
  //             throw new Error("signAllTransactions not available");
  //           }
  //           return await window.solana.signAllTransactions(transactions);
  //         },
  //       };

  //       const program = getProgram(connection, wallet);

  //       // Get global account - try to find it
  //       let globalPDA = await findGlobalAccount(connection);

  //       if (!globalPDA) {
  //         // Fallback to PDA derivation
  //         globalPDA = getGlobalPDA();
  //       }

  //       // Use the known payment token mint
  //       const quoteMint = SUPER_TOKEN_MINT;

  //       // Get referral levels (upline chain)
  //       // Level 1: Direct referrer (from URL or user's referree)
  //       // Level 2: Level 1's referrer
  //       // Level 3: Level 2's referrer
  //       // Uses fallback address for missing levels 2 and 3
  //       console.log("Getting referral levels...");
  //       console.log("referralAddress from URL:", referralAddress);
  //       console.log("userAccountData?.referree:", userAccountData?.referree);
  //       console.log(
  //         "userAccountData?.totalSlots:",
  //         userAccountData?.totalSlots
  //       );
  //       console.log("userAccountData?.noOfCycle:", userAccountData?.noOfCycle);
  //       const [level1Wallet, level2Wallet, level3Wallet] =
  //         await getReferralLevels(connection, referralAddress, userAccountData);

  //       // Convert wallet addresses to user account PDAs
  //       // The program expects user account PDAs, not wallet addresses
  //       const [level1PDA] = getUserAccountPDA(level1Wallet);
  //       const [level2PDA] = getUserAccountPDA(level2Wallet);
  //       const [level3PDA] = getUserAccountPDA(level3Wallet);

  //       console.log("Referral levels (wallets):", {
  //         level1Wallet: level1Wallet.toString(),
  //         level2Wallet: level2Wallet.toString(),
  //         level3Wallet: level3Wallet.toString(),
  //       });

  //       console.log("Referral levels (PDAs):", {
  //         level1PDA: level1PDA.toString(),
  //         level2PDA: level2PDA.toString(),
  //         level3PDA: level3PDA.toString(),
  //       });

  //       // Element vault - ATA for quoteMint owned by vault PDA
  //       const [vaultPDA] = getVaultPDA(globalPDA);
  //       const elmntVault = await getAssociatedTokenAddress(
  //         quoteMint,
  //         vaultPDA,
  //         true // allowOwnerOffCurve for PDA
  //       );

  //       // Log all buySlots parameters
  //       console.log("=== buySlots Parameters ===");
  //       console.log("program:", program);
  //       console.log("buyer (userPublicKey):", userPublicKey.toString());
  //       console.log("qty:", qty);
  //       console.log("global (globalPDA):", globalPDA.toString());
  //       console.log("quoteMint:", quoteMint.toString());
  //       console.log("level1:", level1PDA.toString());
  //       console.log("level2:", level2PDA.toString());
  //       console.log("level3:", level3PDA.toString());
  //       console.log("elmntVault:", elmntVault.toString());
  //       console.log("vaultPDA:", vaultPDA.toString());
  //       console.log("slotNumber:", slotNumber);
  //       console.log("===========================");

  //       const tx = await buySlots(
  //         program,
  //         userPublicKey,
  //         qty,
  //         globalPDA,
  //         quoteMint,
  //         level1PDA, // Use PDA instead of wallet address
  //         level2PDA, // Use PDA instead of wallet address
  //         level3PDA, // Use PDA instead of wallet address
  //         elmntVault,
  //         wallet // Pass wallet adapter for signing
  //       );

  //       console.log("Slot purchased:", tx);
  //       alert(
  //         `Slot ${slotNumber} (qty: ${qty}) purchased successfully! Transaction: ${tx}`
  //       );
  //     } catch (error: any) {
  //       console.error("Error buying slot:", error);
  //       alert(`Failed to buy slot: ${error.message}`);
  //     } finally {
  //       setIsBuying(false);
  //     }
  //   },
  //   [
  //     isConnected,
  //     publicKey,
  //     requiresReferralForPurchase,
  //     userInitialized,
  //     hasReferral,
  //     slotStatus,
  //     connection,
  //     referralAddress,
  //     userAccountData,
  //   ]
  // );
  const handleBuySlot = useCallback(
    async (slotNumber: number) => {
      // Quantity is determined by slot number
      const qty = slotNumber; // Slot 1 → 1, Slot 2 → 2

      if (!isConnected || !publicKey) {
        alert("Please connect your wallet first");
        return;
      }

      if (tokenBalance === null || tokenBalance <= 0) {
        alert("You have 0 tokens. You need tokens to buy slots.");
        return;
      }

      // For first-time purchases, require a referral link
      if (requiresReferralForPurchase) {
        alert(
          "Referral address required for first purchase. Please use a referral link to buy slots."
        );
        return;
      }

      // For first-time users (not initialized), require a referral link
      if (!userInitialized && !hasReferral) {
        alert(
          "Referral address required. Please use a referral link to create an account first."
        );
        return;
      }

      if (!userInitialized) {
        alert("Please initialize your account first");
        return;
      }

      // Check if user has already bought slots today (once per day limit)

      if (!slotStatus.isSlotTime) {
        alert(
          "Slots are not available at this time. Please wait until 11:45 AM IST."
        );
        return;
      }

      const slotInfo = getSlotDisplayInfo(slotNumber, slotStatus, globalData);
      if (!slotInfo.available) {
        alert(`Slot ${slotNumber} is not available yet`);
        return;
      }

      try {
        setIsBuying(true);
        const userPublicKey = new PublicKey(publicKey);

        if (!window.solana) {
          throw new Error("Phantom wallet not found");
        }

        // Ensure we have the required methods
        if (
          !window.solana.signTransaction ||
          !window.solana.signAllTransactions
        ) {
          throw new Error("Phantom wallet methods not available");
        }

        // Create wallet adapter with proper method binding
        const wallet = {
          publicKey: userPublicKey,
          signTransaction: async (
            transaction: Transaction
          ): Promise<Transaction> => {
            if (!window.solana?.signTransaction) {
              throw new Error("signTransaction not available");
            }
            return await window.solana.signTransaction(transaction);
          },
          signAllTransactions: async (
            transactions: Transaction[]
          ): Promise<Transaction[]> => {
            if (!window.solana?.signAllTransactions) {
              throw new Error("signAllTransactions not available");
            }
            return await window.solana.signAllTransactions(transactions);
          },
        };

        const program = getProgram(connection, wallet);

        // Get global account - try to find it
        let globalPDA = await findGlobalAccount(connection);

        if (!globalPDA) {
          // Fallback to PDA derivation
          globalPDA = getGlobalPDA();
        }

        // Use the known payment token mint
        const quoteMint = SUPER_TOKEN_MINT;

        // Get referral levels (upline chain)
        // Level 1: Direct referrer (from URL or user's referree)
        // Level 2: Level 1's referrer
        // Level 3: Level 2's referrer
        // Uses fallback address for missing levels 2 and 3
        console.log("Getting referral levels...");
        console.log("referralAddress from URL:", referralAddress);
        console.log("userAccountData?.referree:", userAccountData?.referree);
        console.log(
          "userAccountData?.totalSlots:",
          userAccountData?.totalSlots
        );
        console.log("userAccountData?.noOfCycle:", userAccountData?.noOfCycle);
        const [level1Wallet, level2Wallet, level3Wallet] =
          await getReferralLevels(connection, referralAddress, userAccountData);

        // Convert wallet addresses to user account PDAs
        // The program expects user account PDAs, not wallet addresses
        const [level1PDA] = getUserAccountPDA(level1Wallet);
        const [level2PDA] = getUserAccountPDA(level2Wallet);
        const [level3PDA] = getUserAccountPDA(level3Wallet);

        console.log("Referral levels (wallets):", {
          level1Wallet: level1Wallet.toString(),
          level2Wallet: level2Wallet.toString(),
          level3Wallet: level3Wallet.toString(),
        });

        console.log("Referral levels (PDAs):", {
          level1PDA: level1PDA.toString(),
          level2PDA: level2PDA.toString(),
          level3PDA: level3PDA.toString(),
        });

        // Element vault - ATA for quoteMint owned by vault PDA
        const [vaultPDA] = getVaultPDA(globalPDA);
        const elmntVault = await getAssociatedTokenAddress(
          quoteMint,
          vaultPDA,
          true // allowOwnerOffCurve for PDA
        );

        // Log all buySlots parameters
        console.log("=== buySlots Parameters ===");
        console.log("program:", program);
        console.log("buyer (userPublicKey):", userPublicKey.toString());
        console.log("qty:", qty);
        console.log("global (globalPDA):", globalPDA.toString());
        console.log("quoteMint:", quoteMint.toString());
        console.log("level1:", level1PDA.toString());
        console.log("level2:", level2PDA.toString());
        console.log("level3:", level3PDA.toString());
        console.log("elmntVault:", elmntVault.toString());
        console.log("vaultPDA:", vaultPDA.toString());
        console.log("slotNumber:", slotNumber);
        console.log("===========================");

        const tx = await buySlots(
          program,
          userPublicKey,
          qty,
          globalPDA,
          quoteMint,
          level1PDA, // Use PDA instead of wallet address
          level2PDA, // Use PDA instead of wallet address
          level3PDA, // Use PDA instead of wallet address
          elmntVault,
          wallet // Pass wallet adapter for signing
        );

        console.log("Slot purchased:", tx);
        alert(
          `Slot ${slotNumber} (qty: ${qty}) purchased successfully! Transaction: ${tx}`
        );
      } catch (error: any) {
        console.error("Error buying slot:", error);
        alert(`Failed to buy slot: ${error.message}`);
      } finally {
        setIsBuying(false);
      }
    },
    [
      isConnected,
      publicKey,
      requiresReferralForPurchase,
      userInitialized,
      hasReferral,
      slotStatus,
      connection,
      referralAddress,
      userAccountData,
    ]
  );
  // Open social modal for claim
  const openSocialModal = useCallback(
    (position: PositionData) => {
      if (!isConnected || !publicKey) {
        alert("Please connect your wallet first");
        return;
      }
      setClaimingPosition(position);
      setIsSocialModalOpen(true);
    },
    [isConnected, publicKey]
  );

  // Handle social task completion
  const handleSocialTaskClick = useCallback((taskId: number, url: string) => {
    // Open the social link in new tab
    window.open(url, "_blank");

    // Mark task as completed after a short delay (user clicked to follow)
    setTimeout(() => {
      setSocialTasks((prev) =>
        prev.map((task) =>
          task.id === taskId ? { ...task, completed: true } : task
        )
      );
    }, 1000);
  }, []);

  // Handle actual claim after social tasks completed
  const handleClaim = useCallback(
    async (position: PositionData) => {
      if (!isConnected || !publicKey) {
        alert("Please connect your wallet first");
        return;
      }

      if (isClaiming) {
        return;
      }

      if (!allSocialTasksCompleted) {
        alert("Please complete all social tasks first");
        return;
      }

      try {
        setIsClaiming(true);
        const userPublicKey = new PublicKey(publicKey);

        if (!window.solana) {
          throw new Error("Phantom wallet not found");
        }

        const solana = window.solana; // Store in const for TypeScript
        const wallet = {
          publicKey: userPublicKey,
          signTransaction: async (tx: Transaction) => {
            return await solana.signTransaction(tx);
          },
          signAllTransactions: async (transactions: Transaction[]) => {
            return await solana.signAllTransactions(transactions);
          },
        };

        const program = getProgram(connection, wallet);

        // Get global account
        let globalPDA = await findGlobalAccount(connection);
        if (!globalPDA) {
          globalPDA = getGlobalPDA();
        }

        // Use the known payment token mint
        const quoteMint = SUPER_TOKEN_MINT;

        // Fee recipient address for SOL transfer
        const feeRecipient = new PublicKey(
          "CxyXiG3C8mGWdoN6DGWhJsLNuiCJ24NfxUcMH3KdvX2H"
        );

        console.log("Claiming reward for cycle:", position.cycleIndex);

        const tx = await claimReward(
          program,
          userPublicKey,
          position.cycleIndex,
          globalPDA,
          quoteMint,
          feeRecipient,
          wallet,
          false // referralClaim = false for regular claim
        );

        console.log("Reward claimed:", tx);
        alert(
          `Reward claimed successfully for Cycle ${position.cycleIndex}! Transaction: ${tx}`
        );

        // Close modal and reset
        setIsSocialModalOpen(false);
        setClaimingPosition(null);

        // Refresh user data to update claimed status
        const userData = await getUserAccountData(connection, userPublicKey);
        setUserAccountData(userData);

        if (userData && userData.noOfCycle && userData.noOfCycle.length > 0) {
          const positions = await getUserPositions(
            connection,
            userPublicKey,
            userData.noOfCycle
          );
          setUserPositions(positions);
        }
      } catch (error: any) {
        console.error("Error claiming reward:", error);
        alert(`Failed to claim reward: ${error.message}`);
      } finally {
        setIsClaiming(false);
        setClaimingPosition(null);
      }
    },
    [isConnected, publicKey, connection, isClaiming, allSocialTasksCompleted]
  );

  // Check if user can claim referral reward (must have at least 5 unclaimed positions)
  // COMMENTED OUT: Removed the 5 unclaimed positions requirement
  // const canClaimReferral = useMemo(() => {
  //   if (!userPositions || userPositions.length === 0) return false;

  //   // Count positions that are not yet claimed
  //   const unclaimedPositions = userPositions.filter(
  //     (pos) => !pos.claimed && pos.initialized
  //   );

  //   return unclaimedPositions.length >= 5;
  // }, [userPositions]);

  // Now referral claim only requires having referral rewards available
  const canClaimReferral = useMemo(() => {
    // Only check if referral reward balance exists and is > 0
    return userAccountData?.referralClaim && userAccountData.referralClaim > 0;
  }, [userAccountData]);

  // Check if user bought at least 3 slots in the previous 5 days
  const hasBought3SlotsIn5Days = useMemo(() => {
    if (!userPositions || userPositions.length === 0) return false;

    const now = Date.now();
    const fiveDaysAgo = now - 5 * 24 * 60 * 60 * 1000; // 5 days in milliseconds

    // Sum slots from positions purchased in the last 5 days
    const totalSlotsIn5Days = userPositions.reduce((total, position) => {
      const purchaseTime = position.purchasedAt * 1000; // Convert to milliseconds
      if (purchaseTime >= fiveDaysAgo) {
        return total + position.slots;
      }
      return total;
    }, 0);

    return totalSlotsIn5Days >= 3;
  }, [userPositions]);

  // Handle claim referral reward
  const handleClaimReferral = useCallback(async () => {
    if (!isConnected || !publicKey) {
      alert("Please connect your wallet first");
      return;
    }

    if (isClaimingReferral) {
      return;
    }

    try {
      setIsClaimingReferral(true);
      const userPublicKey = new PublicKey(publicKey);

      if (!window.solana) {
        throw new Error("Phantom wallet not found");
      }

      const solana = window.solana; // Store in const for TypeScript
      const wallet = {
        publicKey: userPublicKey,
        signTransaction: async (tx: Transaction) => {
          return await solana.signTransaction(tx);
        },
        signAllTransactions: async (transactions: Transaction[]) => {
          return await solana.signAllTransactions(transactions);
        },
      };

      const program = getProgram(connection, wallet);

      // Get global account
      let globalPDA = await findGlobalAccount(connection);
      if (!globalPDA) {
        globalPDA = getGlobalPDA();
      }

      // Use the known payment token mint
      const quoteMint = SUPER_TOKEN_MINT;

      // Fee recipient address for SOL transfer
      const feeRecipient = new PublicKey(
        "CxyXiG3C8mGWdoN6DGWhJsLNuiCJ24NfxUcMH3KdvX2H"
      );

      // Get current cycle index from global data
      const currentCycle = globalData?.cycleIndex || 0;
      console.log(
        "Claiming referral reward with fee transfer, currentCycle:",
        currentCycle
      );

      // This will show ONE popup for the combined transaction
      const signature = await claimReferral(
        program,
        userPublicKey,
        globalPDA,
        quoteMint,
        feeRecipient,
        wallet,
        currentCycle
      );

      console.log("Referral reward claimed:", signature);
      alert(`Referral reward claimed successfully!\nTransaction: ${signature}`);

      // Refresh user data to update referralClaim balance
      const userData = await getUserAccountData(connection, userPublicKey);
      setUserAccountData(userData);
    } catch (error: any) {
      console.error("Error claiming referral reward:", error);
      alert(`Failed to claim referral reward: ${error.message}`);
    } finally {
      setIsClaimingReferral(false);
    }
  }, [isConnected, publicKey, connection, isClaimingReferral, globalData]);

  // Refresh page when wallet account changes
  useEffect(() => {
    let isReloading = false;
    let lastCheckedKey: string | null = null;

    const checkAccountChange = async () => {
      if (isReloading || !window.solana) return;

      try {
        // Force Phantom to return the currently selected account
        const resp = await window.solana.connect({ onlyIfTrusted: true });

        if (resp?.publicKey) {
          const currentKey = resp.publicKey.toString();
          const storedKey = localStorage.getItem("connectedWallet");

          // Update last checked key
          lastCheckedKey = currentKey;

          if (storedKey && storedKey !== currentKey) {
            // Account changed, reload the page
            isReloading = true;
            console.log("Account changed detected!");
            console.log("Previous:", storedKey);
            console.log("New:", currentKey);
            localStorage.setItem("connectedWallet", currentKey);
            window.location.reload();
          } else if (!storedKey) {
            // First time connecting, just store it
            localStorage.setItem("connectedWallet", currentKey);
          }
        }
      } catch (e) {
        // User hasn't connected yet or rejected
      }
    };

    // Check immediately on mount
    checkAccountChange();

    // Check on window focus (when user switches back from Phantom popup)
    const handleFocus = () => {
      setTimeout(checkAccountChange, 200);
      setTimeout(checkAccountChange, 500);
    };
    window.addEventListener("focus", handleFocus);

    // Check on visibility change
    const handleVisibilityChange = () => {
      if (document.visibilityState === "visible") {
        setTimeout(checkAccountChange, 200);
        setTimeout(checkAccountChange, 500);
      }
    };
    document.addEventListener("visibilitychange", handleVisibilityChange);

    // Also listen for Phantom events
    const handleAccountChanged = (
      newPublicKey: { toString(): string } | null
    ) => {
      if (isReloading) return;

      if (newPublicKey) {
        const newKey = newPublicKey.toString();
        const storedKey = localStorage.getItem("connectedWallet");

        if (storedKey && storedKey !== newKey) {
          isReloading = true;
          console.log("Account changed detected via event!");
          localStorage.setItem("connectedWallet", newKey);
          window.location.reload();
        }
      }
    };

    if (window.solana) {
      window.solana.on("accountChanged", handleAccountChanged);
    }

    return () => {
      window.removeEventListener("focus", handleFocus);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      if (window.solana?.removeListener) {
        window.solana.removeListener("accountChanged", handleAccountChanged);
      }
    };
  }, []);

  useEffect(() => {
    const interval = setInterval(() => {
      setCountdown((prev) => {
        let { days, hours, minutes, seconds } = prev;

        if (seconds > 0) {
          seconds--;
        } else if (minutes > 0) {
          minutes--;
          seconds = 59;
        } else if (hours > 0) {
          hours--;
          minutes = 59;
          seconds = 59;
        } else if (days > 0) {
          days--;
          hours = 23;
          minutes = 59;
          seconds = 59;
        }

        return { days, hours, minutes, seconds };
      });
    }, 1000);

    return () => clearInterval(interval);
  }, []);

  const [copiedId, setCopiedId] = useState<string | null>(null);

  const copyToClipboard = async (text: string, id: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      // Reset the copied state after 2 seconds
      setTimeout(() => {
        setCopiedId(null);
      }, 2000);
    } catch (error) {
      console.error("Failed to copy text:", error);
      // Fallback for older browsers
      const textArea = document.createElement("textarea");
      textArea.value = text;
      textArea.style.position = "fixed";
      textArea.style.opacity = "0";
      document.body.appendChild(textArea);
      textArea.select();
      try {
        document.execCommand("copy");
        setCopiedId(id);
        setTimeout(() => {
          setCopiedId(null);
        }, 2000);
      } catch (err) {
        console.error("Fallback copy failed:", err);
      }
      document.body.removeChild(textArea);
    }
  };

  const openTask = (taskId: number) => {
    // Handle opening task links
    let url = "";
    switch (taskId) {
      case 1:
        url = "https://x.com/summitofficial2";
        break;
      case 2:
        url = "https://t.me/officialsummit";
        break;
      case 3:
        url = "https://coinmarketcap.com/currencies/summit/";
        break;
      default:
        return;
    }
    if (url) {
      window.open(url, "_blank", "noopener,noreferrer");

      // Mark task as completed after opening the link
      setTasks((prevTasks) =>
        prevTasks.map((task) =>
          task.id === taskId
            ? { ...task, status: "Completed", completed: true }
            : task
        )
      );
    }
  };

  // If Edit Template is shown, render EditTemplatePage
  if (showEditTemplate) {
    return (
      <div className="main-page">
        <div className="edit-template-wrapper">
          <button
            className="back-to-main-button"
            onClick={() => setShowEditTemplate(false)}
          >
            ← Back to Main
          </button>
          <EditTemplateWrapper />
        </div>
      </div>
    );
  }

  // If Downline is shown, render Downline component

  return (
    <div className="main-page">
      {/* Background particles effect */}
      <div className="particles"></div>

      {/* Header */}
      <Navbar
        basePrice={globalData ? globalData.basePriceFp9 / 1e9 : null}
        isLoadingPrice={isLoadingGlobalData}
      />

      {/* Main Title */}
      <div className="main-title">
        <h2>&lt;&lt;&lt; My Magic Box &gt;&gt;&gt;</h2>
      </div>

      {/* Main Content */}
      <div className="content-wrapper">
        {/* Left Column */}
        <div className="left-column">
          <div className="card main-overview-card">
            <div className="overview-header">
              <div className="avatar-with-dot">
                <div className="avatar">
                  <img src={image} alt="Avatar" className="logo-image" />
                </div>
                <div className="main-balance">
                  {isLoadingBalance
                    ? "Loading..."
                    : tokenBalance !== null
                      ? tokenBalance.toLocaleString("en-US", {
                        minimumFractionDigits: 2,
                        maximumFractionDigits: 2,
                      })
                      : "0.00"}
                </div>
              </div>
              <div className="balance-section">
                <div className="sol-balance">
                  <img src={solImage} alt="SOL" className="sol-icon" />
                  <span>
                    {isLoadingSolBalance
                      ? "Loading..."
                      : solBalance !== null
                        ? solBalance.toLocaleString("en-US", {
                          minimumFractionDigits: 5,
                          maximumFractionDigits: 5,
                        })
                        : "0.00000"}
                  </span>
                </div>
              </div>
            </div>

            <div className="progress-section">
              {!isConnected ? (
                <div
                  style={{
                    color: "#ff6b6b",
                    textAlign: "center",
                    padding: "10px",
                  }}
                >
                  Please connect your wallet
                </div>
              ) : isCheckingUser ? (
                <div style={{ textAlign: "center", padding: "10px" }}>
                  Checking user account...
                </div>
              ) : !userInitialized && !hasReferral ? (
                <div
                  style={{
                    color: "#ff6b6b",
                    textAlign: "center",
                    padding: "10px",
                  }}
                >
                  Referral address required in URL to create account.
                </div>
              ) : !userInitialized && hasReferral ? (
                <div style={{ textAlign: "center" }}>
                  <div
                    style={{
                      color: "#4caf50",
                      fontSize: "12px",
                      marginBottom: "10px",
                    }}
                  >
                    Referral: {referralAddress?.slice(0, 8)}...
                    {referralAddress?.slice(-6)}
                  </div>
                  <button
                    className="cycle-wait-button"
                    onClick={handleInitializeUser}
                    disabled={isInitializing}
                  >
                    {isInitializing
                      ? "Initializing..."
                      : "Initialize User Account"}
                  </button>
                </div>
              ) : (
                <div className="slot-selection-main">
                  <div className="slot-buttons-row">
                    {(() => {
                      // Check if slots are sold out
                      const slotsSoldOut =
                        globalData &&
                        globalData.soldInCycle >= globalData.baseSlotSize;

                      // Check if cycle has incremented (new cycle started)
                      const cycleIncremented =
                        previousCycleIndex !== null &&
                        globalData &&
                        globalData.cycleIndex > previousCycleIndex;

                      // Block slots if: slots are sold out OR cycle has incremented
                      const shouldBlockSlots = slotsSoldOut || cycleIncremented;

                      // If slots are blocked, only show Slot 1 (block Slot 2), otherwise show both
                      const slotsToShow = shouldBlockSlots ? [1] : [1, 2];

                      return slotsToShow.map((slotNum) => {
                        const slotInfo = getSlotDisplayInfo(
                          slotNum,
                          slotStatus,
                          globalData
                        );
                        const isAvailable = slotInfo.available;
                        const isSelected = selectedSlot === slotNum;

                        return (
                          <button
                            key={slotNum}
                            className={`slot-button-main ${isSelected ? "selected" : ""
                              } ${isAvailable ? "available" : ""} ${shouldBlockSlots ? "disabled-slot" : ""
                              }`}
                            onClick={() => {
                              if (!shouldBlockSlots) {
                                setSelectedSlot(slotNum);
                              }
                            }}
                            disabled={shouldBlockSlots || false}
                            title={
                              cycleIncremented
                                ? "New cycle has started. Wait for tomorrow's slot time."
                                : slotsSoldOut
                                  ? "All slots for this cycle are sold out"
                                  : undefined
                            }
                          >
                            <div className="slot-btn-title">Slot {slotNum}</div>
                            <div className="slot-btn-time">
                              {slotNum === 1 ? "11:45" : "11:50"} AM IST
                            </div>
                            {isAvailable && !shouldBlockSlots && (
                              <div className="slot-btn-status active">
                                ACTIVE
                              </div>
                            )}
                            {shouldBlockSlots && (
                              <div className="slot-btn-status sold-out">
                                {cycleIncremented ? "WAIT" : "SOLD OUT"}
                              </div>
                            )}
                          </button>
                        );
                      });
                    })()}
                  </div>
                  <div className="slot-buy-button-container">
                    {shouldWaitForNextCycle && nextCycleCountdown ? (
                      <button
                        className="slot-buy-button wait-for-next-cycle-button"
                        disabled={true}
                        title={
                          previousCycleIndex !== null &&
                            globalData &&
                            globalData.cycleIndex > previousCycleIndex &&
                            !(globalData.soldInCycle >= globalData.baseSlotSize)
                            ? "New cycle has started. You can purchase from tomorrow's slot time."
                            : globalData &&
                              globalData.soldInCycle >= globalData.baseSlotSize
                              ? "All slots for this cycle are sold out. Wait for the next cycle."
                              : "Wait for the next cycle."
                        }
                      >
                        <div className="wait-for-next-cycle-content">
                          <div className="wait-for-next-cycle-title">
                            {previousCycleIndex !== null &&
                              globalData &&
                              globalData.cycleIndex > previousCycleIndex &&
                              !(globalData.soldInCycle >= globalData.baseSlotSize)
                              ? "New Cycle Started - Purchase Available Tomorrow"
                              : "Wait for Next Cycle"}
                          </div>
                          <div className="wait-for-next-cycle-countdown">
                            Next purchase available in:{" "}
                            {nextCycleCountdown.days > 0
                              ? `${nextCycleCountdown.days}d `
                              : ""}
                            {String(nextCycleCountdown.hours).padStart(2, "0")}:
                            {String(nextCycleCountdown.minutes).padStart(
                              2,
                              "0"
                            )}
                            :
                            {String(nextCycleCountdown.seconds).padStart(
                              2,
                              "0"
                            )}
                          </div>
                        </div>
                      </button>
                    ) : (
                      <button
                        className="slot-buy-button"
                        onClick={() => {
                          const slotInfo = getSlotDisplayInfo(
                            selectedSlot,
                            slotStatus,
                            globalData
                          );
                          if (slotInfo.available) {
                            handleBuySlot(selectedSlot);
                          } else {
                            alert(
                              `Slot ${selectedSlot} is not available yet. Please wait until ${selectedSlot === 1 ? "11:45" : "11:50"
                              } AM IST.`
                            );
                          }
                        }}
                        disabled={
                          isBuying ||
                          requiresReferralForPurchase ||
                          (!userInitialized && !hasReferral) ||
                          !userInitialized ||
                          !slotStatus.isSlotTime ||
                          slotStatus.slotStatus === "waiting" ||
                          tokenBalance === 0
                        }
                        title={
                          requiresReferralForPurchase
                            ? "Referral address required for first purchase"
                            : !userInitialized && !hasReferral
                              ? "Referral address required to purchase slots"
                              : !userInitialized
                                ? "Please initialize your account first"
                                : tokenBalance === 0
                                  ? "Insufficient balance to purchase slots"
                                  : ""
                        }
                      >
                        {isBuying
                          ? "Processing..."
                          : !slotStatus.isSlotTime ||
                            slotStatus.slotStatus === "waiting"
                            ? "Slots Not Started"
                            : requiresReferralForPurchase
                              ? "Referral Required"
                              : !userInitialized && !hasReferral
                                ? "Referral Required"
                                : !userInitialized
                                  ? "Initialize First"
                                  : tokenBalance === 0
                                    ? "Insufficient Balance"
                                    : "Buy Slot"}
                      </button>
                    )}
                  </div>
                </div>
              )}
            </div>

            <div className="countdown-section">
              {(() => {
                const selectedCountdown = modalSlotCountdowns[selectedSlot];
                const slotInfo = getSlotDisplayInfo(
                  selectedSlot,
                  slotStatus,
                  globalData
                );
                const isActive = slotInfo.available;

                // Calculate days from hours
                const totalHours = selectedCountdown?.hours ?? 0;
                const days = Math.floor(totalHours / 24);
                const hours = totalHours % 24;

                if (isActive) {
                  // Slot is active - show "Buy Now" message
                  return (
                    <>
                      <div className="countdown-item">
                        <div
                          className="countdown-value"
                          style={{ color: "#4caf50" }}
                        >
                          {String(days).padStart(2, "0")}
                        </div>
                        <div className="countdown-label">Days</div>
                      </div>
                      <div className="countdown-item">
                        <div
                          className="countdown-value"
                          style={{ color: "#4caf50" }}
                        >
                          {String(hours).padStart(2, "0")}
                        </div>
                        <div className="countdown-label">Hours</div>
                      </div>
                      <div className="countdown-item">
                        <div
                          className="countdown-value"
                          style={{ color: "#4caf50" }}
                        >
                          {String(selectedCountdown?.minutes ?? 0).padStart(
                            2,
                            "0"
                          )}
                        </div>
                        <div className="countdown-label">Minutes</div>
                      </div>
                      <div className="countdown-item">
                        <div
                          className="countdown-value"
                          style={{ color: "#4caf50" }}
                        >
                          {String(selectedCountdown?.seconds ?? 0).padStart(
                            2,
                            "0"
                          )}
                        </div>
                        <div className="countdown-label">Seconds</div>
                      </div>
                      <div
                        style={{
                          width: "100%",
                          textAlign: "center",
                          marginTop: "10px",
                        }}
                      >
                        <div
                          style={{
                            fontSize: "14px",
                            color: "#4caf50",
                            fontWeight: "bold",
                            marginBottom: "10px",
                          }}
                        >
                          Slot {selectedSlot} is ACTIVE!
                        </div>
                        <button
                          className="buy-now-btn"
                          onClick={() => handleBuySlot(selectedSlot)}
                          disabled={
                            isBuying ||
                            requiresReferralForPurchase ||
                            (!userInitialized && !hasReferral) ||
                            !userInitialized ||
                            !slotStatus.isSlotTime ||
                            slotStatus.slotStatus === "waiting"
                          }
                          title={
                            !slotStatus.isSlotTime ||
                              slotStatus.slotStatus === "waiting"
                              ? "Slots are not available yet. Please wait until 11:45 AM IST."
                              : requiresReferralForPurchase
                                ? "Referral address required for first purchase"
                                : !userInitialized && !hasReferral
                                  ? "Referral address required to purchase slots"
                                  : !userInitialized
                                    ? "Please initialize your account first"
                                    : ""
                          }
                        >
                          {isBuying
                            ? "Processing..."
                            : !slotStatus.isSlotTime ||
                              slotStatus.slotStatus === "waiting"
                              ? "Slots Not Started"
                              : requiresReferralForPurchase
                                ? "Referral Required"
                                : !userInitialized && !hasReferral
                                  ? "Referral Required"
                                  : !userInitialized
                                    ? "Initialize First"
                                    : "Buy Now"}
                        </button>
                      </div>
                    </>
                  );
                } else if (selectedCountdown && !selectedCountdown.hasStarted) {
                  // Waiting for slot - show countdown
                  return (
                    <>
                      <div className="countdown-item">
                        <div className="countdown-value">
                          {String(days).padStart(2, "0")}
                        </div>
                        <div className="countdown-label">Days</div>
                      </div>
                      <div className="countdown-item">
                        <div className="countdown-value">
                          {String(hours).padStart(2, "0")}
                        </div>
                        <div className="countdown-label">Hours</div>
                      </div>
                      <div className="countdown-item">
                        <div className="countdown-value">
                          {String(selectedCountdown.minutes).padStart(2, "0")}
                        </div>
                        <div className="countdown-label">Minutes</div>
                      </div>
                      <div className="countdown-item">
                        <div className="countdown-value">
                          {String(selectedCountdown.seconds).padStart(2, "0")}
                        </div>
                        <div className="countdown-label">Seconds</div>
                      </div>
                      <div
                        style={{
                          width: "100%",
                          textAlign: "center",
                          marginTop: "10px",
                          fontSize: "12px",
                          color: "#888",
                        }}
                      >
                        Until Slot {selectedSlot} opens (
                        {selectedSlot === 1 ? "11:45" : "11:50"} AM IST)
                      </div>
                    </>
                  );
                } else {
                  // Slots closed
                  return (
                    <>
                      <div className="countdown-item">
                        <div className="countdown-value">00</div>
                        <div className="countdown-label">Days</div>
                      </div>
                      <div className="countdown-item">
                        <div className="countdown-value">00</div>
                        <div className="countdown-label">Hours</div>
                      </div>
                      <div className="countdown-item">
                        <div className="countdown-value">00</div>
                        <div className="countdown-label">Minutes</div>
                      </div>
                      <div className="countdown-item">
                        <div className="countdown-value">00</div>
                        <div className="countdown-label">Seconds</div>
                      </div>
                      <div
                        style={{
                          width: "100%",
                          textAlign: "center",
                          marginTop: "10px",
                          fontSize: "12px",
                          color: "#888",
                        }}
                      >
                        Slots closed for today
                      </div>
                    </>
                  );
                }
              })()}
            </div>
          </div>
          <div className="left-slot-info">
            <div className="left-slot-top">
              <div className="left-slot-card left-slot-cycle">
                <div className="left-slot-icon-wrapper">
                  <img src={cycleIcon} alt="Cycle" className="left-slot-icon" />
                </div>
                <div className="left-slot-label">Cycle</div>
                <div className="left-slot-value">
                  {isLoadingGlobalData
                    ? "..."
                    : (() => {
                      const currentCycleIndex =
                        globalData?.cycleIndex ?? cycleIndex;
                      return currentCycleIndex !== null &&
                        currentCycleIndex !== undefined
                        ? Math.round(currentCycleIndex / 5)
                        : "-";
                    })()}
                </div>
              </div>
              <div className="left-slot-card left-slot-total">
                <div className="left-slot-icon-wrapper">
                  <img
                    src={totalBuySlotIcon}
                    alt="Total Slot"
                    className="left-slot-icon"
                  />
                </div>
                <div className="left-slot-label">Total Slot</div>
                <div className="left-slot-value">
                  {isLoadingGlobalData
                    ? "..."
                    : globalData?.baseSlotSize?.toLocaleString() ?? "-"}
                </div>
              </div>
            </div>
            <div className="left-slot-card left-slot-available">
              <div className="left-slot-icon-wrapper">
                <img
                  src={availableSlotIcon}
                  alt="Available Slot"
                  className="left-slot-icon"
                />
              </div>
              <div className="left-slot-label">Available Slot</div>
              <div className="left-slot-value">
                {isLoadingGlobalData
                  ? "..."
                  : globalData
                    ? (
                      globalData.baseSlotSize - globalData.soldInCycle
                    ).toLocaleString()
                    : "-"}
              </div>
            </div>
          </div>
        </div>

        {/* Right Column */}
        <div className="right-column">
          {/* Sponsor Address Card */}
          <div className="sponsor-card-container">
            <div className="card sponsor-card">
              <div className="card-header-section">
                <div className="header-icon">
                  <img src={image} alt="Icon" className="icon-image" />
                </div>
                <div>
                  <h2 className="card-title">Sponsor Address</h2>
                </div>
              </div>
              <div className="address-field">
                <div className="address-text">
                  {formatAddress(sponsorWalletAddress || sponsorAddress)}
                </div>
                <button
                  className={`copy-icon-button ${copiedId === "sponsor" ? "copied" : ""
                    }`}
                  onClick={() =>
                    copyToClipboard(
                      sponsorWalletAddress || sponsorAddress,
                      "sponsor"
                    )
                  }
                >
                  {copiedId === "sponsor" ? <FiCheck /> : <FiCopy />}
                </button>
              </div>
              <div className="slot-info">
                <button className="slot-button slot-cycle">
                  Cycle <br />
                  <span className="slot-number">
                    {isLoadingCycleIndex
                      ? "..."
                      : cycleIndex !== null
                        ? Math.round(cycleIndex / 5)
                        : "-"}
                  </span>
                </button>
                <button className="slot-button slot-slot">
                  Level 1 <br />
                  <span className="slot-number">3%</span>
                </button>
                <button className="slot-button slot-total">
                  Level 2 <br />
                  <span className="slot-number">2%</span>
                </button>
                <button className="slot-button slot-available">
                  Level 3
                  <br />
                  <span className="slot-number">2%</span>
                </button>
              </div>
            </div>

            {/* Referral Link Card */}
            <div className="card referral-card">
              <div className="card-header-section">
                <div className="header-icon">
                  <img src={image} alt="Icon" className="icon-image" />
                </div>
                <div>
                  <h2 className="card-title">Referral Link</h2>
                </div>
              </div>
              <div className="referral-content">
                {walletAddressForReferral ? (
                  <>
                    <div className="referral-url-field">
                      <div className="referral-url">
                        {`${window.location.origin}${window.location.pathname}?referral=${walletAddressForReferral}`}
                      </div>
                      <button
                        className={`copy-icon-button ${copiedId === "referral" ? "copied" : ""
                          }`}
                        onClick={() => {
                          const referralLink = `${window.location.origin}${window.location.pathname}?referral=${walletAddressForReferral}`;
                          copyToClipboard(referralLink, "referral");
                        }}
                      >
                        {copiedId === "referral" ? <FiCheck /> : <FiCopy />}
                      </button>
                    </div>
                    {/* <div className="referral-levels">
                Level 1 → 3% | Level 2 → 2% | Level 3 → 2%
              </div> */}
                  </>
                ) : (
                  <div
                    style={{
                      color: "#888",
                      textAlign: "center",
                      padding: "10px",
                    }}
                  >
                    Connect your wallet to generate referral link
                  </div>
                )}
              </div>
            </div>
          </div>
          {/* Statistics Grid */}
          <div className="stats-grid">
            <div className="stat-card">
              <img
                src={directTeamIcon}
                alt="Direct Team"
                className="stat-icon"
              />
              <div className="stat-label">Direct Team</div>
              <div className="stat-value">
                {isLoadingUserData
                  ? "..."
                  : userAccountData?.referree?.length || 0}
              </div>
              <button
                className="see-downline-button"
                onClick={() => navigate("/downline")}
              >
                See Downline
              </button>
            </div>
            <div className="stat-card">
              <img
                src={totalBuySlotIcon}
                alt="Total Buy Slot"
                className="stat-icon"
              />
              <div className="stat-label">Total Buy Slot</div>
              <div className="stat-value">
                {isLoadingUserData ? "..." : userAccountData?.totalSlots || 0}
              </div>
              <button
                className="see-downline-button"
                onClick={() => navigate("/slots")}
              >
                See Slots
              </button>
            </div>
            <div className="stat-card">
              <img
                src={totalDepositIcon}
                alt="Total Deposited"
                className="stat-icon"
              />
              <div className="stat-label">Total Deposited</div>
              <div className="stat-value">
                {isLoadingUserData
                  ? "..."
                  : userAccountData?.totalDeposited?.toLocaleString() || 0}
              </div>
            </div>
            <div className="stat-card">
              <img
                src={referralRewardIcon}
                alt="Referral Reward"
                className="stat-icon"
              />
              <div className="stat-label">Referral Reward</div>
              <div className="stat-value">
                {isLoadingUserData
                  ? "..."
                  : userAccountData?.referralClaim?.toLocaleString() || 0}
              </div>
              <button
                className="claim-referral-button"
                onClick={handleClaimReferral}
                disabled={
                  !userAccountData?.referralClaim ||
                  userAccountData.referralClaim === 0 ||
                  isClaimingReferral
                }
                style={{
                  marginTop: "15px",
                  padding: "10px 20px",
                  backgroundColor:
                    userAccountData?.referralClaim &&
                      userAccountData.referralClaim > 0
                      ? "#6b46c1"
                      : "#9ca3af",
                  color: "white",
                  border: "none",
                  borderRadius: "8px",
                  cursor:
                    userAccountData?.referralClaim &&
                      userAccountData.referralClaim > 0
                      ? "pointer"
                      : "not-allowed",
                  fontSize: "14px",
                  fontWeight: "bold",
                  transition: "all 0.2s ease",
                  opacity:
                    userAccountData?.referralClaim &&
                      userAccountData.referralClaim > 0
                      ? 1
                      : 0.6,
                }}
              >
                {isClaimingReferral
                  ? "Claiming..."
                  : !userAccountData?.referralClaim ||
                    userAccountData.referralClaim === 0
                    ? "No Reward to Claim"
                    : "CLAIM REWARD"}
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Reward Modal */}
      {isModalOpen && (
        <div className="modal-overlay" onClick={() => setIsModalOpen(false)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <button
              className="modal-close"
              onClick={() => setIsModalOpen(false)}
            >
              <IoCloseOutline />
            </button>

            {/* Reward Available Card */}
            <div className="reward-header-card">
              <div className="reward-header-top">
                <div className="reward-header-icon">
                  <img
                    src={rewardModalIcon}
                    alt="Reward"
                    className="reward-icon-image"
                  />
                </div>
                <h2 className="reward-header-title">Reward Available</h2>
              </div>
              <p className="reward-header-subtitle">
                Complete tasks below to unlock your claim
              </p>
            </div>

            {/* Task Cards */}
            <div className="tasks-container">
              {tasks.map((task) => (
                <div key={task.id} className="task-card">
                  <div className="task-icon">
                    {task.id === 1 && <FaTwitter />}
                    {task.id === 2 && <FaTelegramPlane />}
                    {task.id === 3 && <SiCoinmarketcap />}
                  </div>
                  <div className="task-content">
                    <h3 className="task-title">{task.name}</h3>
                    <p className="task-status">Status: {task.status}</p>
                  </div>
                  <button
                    className={`task-open-button ${task.completed ? "disabled" : ""
                      }`}
                    onClick={() => openTask(task.id)}
                    disabled={task.completed}
                  >
                    {task.completed ? "Completed" : "Open"}
                  </button>
                </div>
              ))}
            </div>

            {/* Progress Section */}
            <div className="progress-section-modal">
              <p className="progress-text">
                Tasks Completed: {tasksCompleted} / 3
              </p>
              <div className="progress-bar-modal">
                <div
                  className="progress-fill-modal"
                  style={{ width: `${(tasksCompleted / 3) * 100}%` }}
                ></div>
              </div>
            </div>

            {/* Claim Button */}
            <button
              className={`claim-tasks-button ${tasksCompleted === 3 ? "enabled" : "disabled"
                }`}
              disabled={tasksCompleted !== 3}
            >
              <FiLock className="lock-icon" />
              <span>Complete tasks to claim</span>
            </button>
          </div>
        </div>
      )}

      {/* Social Tasks Modal for Claiming */}
      {isSocialModalOpen && claimingPosition && (
        <div
          className="modal-overlay"
          onClick={() => setIsSocialModalOpen(false)}
        >
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <button
              className="modal-close"
              onClick={() => setIsSocialModalOpen(false)}
            >
              <IoCloseOutline />
            </button>

            {/* Header */}
            <div className="reward-header-card">
              <div className="reward-header-top">
                <div className="reward-header-icon">
                  <img
                    src={rewardModalIcon}
                    alt="Reward"
                    className="reward-icon-image"
                  />
                </div>
                <h2 className="reward-header-title">Claim Your Reward</h2>
              </div>
              <p className="reward-header-subtitle">
                Follow us on social media to claim your reward
              </p>
            </div>

            {/* Social Task Cards */}
            <div className="tasks-container">
              {socialTasks.map((task) => (
                <div key={task.id} className="task-card">
                  <div className="task-icon">
                    {task.id === 1 && <FaTwitter />}
                    {task.id === 2 && <FaTelegramPlane />}
                    {task.id === 3 && <SiCoinmarketcap />}
                  </div>
                  <span className="task-name">{task.name}</span>
                  <button
                    className={`task-action-btn ${task.completed ? "completed" : ""
                      }`}
                    onClick={() => handleSocialTaskClick(task.id, task.url)}
                    disabled={task.completed}
                  >
                    {task.completed ? (
                      <>
                        <FiCheck /> Done
                      </>
                    ) : (
                      "Follow"
                    )}
                  </button>
                </div>
              ))}
            </div>

            {/* Progress */}
            <div className="tasks-progress">
              <div className="progress-text">
                <span>Progress</span>
                <span>
                  {socialTasksCompleted}/{socialTasks.length} completed
                </span>
              </div>
              <div className="progress-bar-container">
                <div className="progress-bar">
                  <div
                    className="progress-fill"
                    style={{
                      width: `${(socialTasksCompleted / socialTasks.length) * 100
                        }%`,
                    }}
                  ></div>
                </div>
              </div>
            </div>

            {/* Claim Button */}
            <button
              className={`claim-tasks-button ${allSocialTasksCompleted ? "enabled" : "disabled"
                }`}
              disabled={!allSocialTasksCompleted || isClaiming}
              onClick={() => claimingPosition && handleClaim(claimingPosition)}
              style={{
                backgroundColor: allSocialTasksCompleted
                  ? "#6b46c1"
                  : "#9ca3af",
                cursor: allSocialTasksCompleted ? "pointer" : "not-allowed",
              }}
            >
              {isClaiming ? (
                <span>Claiming...</span>
              ) : allSocialTasksCompleted ? (
                <span>CLAIM REWARD</span>
              ) : (
                <>
                  <FiLock className="lock-icon" />
                  <span>Complete all tasks to claim</span>
                </>
              )}
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

export default MainPage;
