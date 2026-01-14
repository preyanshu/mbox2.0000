import { useState, useEffect, useMemo, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { useWallet } from "../../hooks/useWallet";
import { Connection, PublicKey, Transaction } from "@solana/web3.js";
import {
  getProgram,
  getUserAccountData,
  getUserPositions,
  getGlobalAccountData,
  findGlobalAccount,
  getGlobalPDA,
  claimReward,
  SUPER_TOKEN_MINT,
  type UserAccountData,
  type PositionData,
  type GlobalAccountData,
} from "../../utils/solanaProgram";
import "./Slots.css";
import cycleHeaderIcon from "../../assets/icon a8.png";
import cycleBoxIcon from "../../assets/icon a9.png";
import cycleDepositIcon from "../../assets/icon a10.png";
import cycleCalendarIcon from "../../assets/icon a11.png";
import cycleRewardIcon from "../../assets/icon a12.png";
import Navbar from "../Navbar/Navbar";

const Slots = () => {
  const navigate = useNavigate();
  const { publicKey, isConnected } = useWallet();

  // State
  const [userAccountData, setUserAccountData] = useState<UserAccountData | null>(null);
  const [userPositions, setUserPositions] = useState<PositionData[]>([]);
  const [globalData, setGlobalData] = useState<GlobalAccountData | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isClaiming, setIsClaiming] = useState(false);
  const [claimingPosition, setClaimingPosition] = useState<PositionData | null>(null);

  // Connection
  const connection = useMemo(
    () =>
      new Connection(
        import.meta.env.VITE_SOLANA_RPC_URL ||
        "https://lb.drpc.live/solana/AsDUKCdAJU-gvfbFDMFe_ir_kud58KoR8JvhKjINvnIG",
        "confirmed"
      ),
    []
  );

  // Fetch user data
  useEffect(() => {
    const fetchData = async () => {
      if (!isConnected || !publicKey) {
        setIsLoading(false);
        return;
      }

      try {
        setIsLoading(true);
        const userPublicKey = new PublicKey(publicKey);

        // Fetch user account data
        const userData = await getUserAccountData(connection, userPublicKey);
        setUserAccountData(userData);

        // Fetch global data
        const global = await getGlobalAccountData(connection);
        setGlobalData(global);

        // Fetch user positions
        if (userData && userData.noOfCycle && userData.noOfCycle.length > 0) {
          const positions = await getUserPositions(
            connection,
            userPublicKey,
            userData.noOfCycle
          );
          setUserPositions(positions);
        }
      } catch (error) {
        console.error("Error fetching slots data:", error);
      } finally {
        setIsLoading(false);
      }
    };

    fetchData();
    // Refresh every 30 seconds
    const interval = setInterval(fetchData, 30000);
    return () => clearInterval(interval);
  }, [isConnected, publicKey, connection]);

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

  // Handle claim reward
  const handleClaimReward = useCallback(
    async (position: PositionData) => {
      if (!isConnected || !publicKey) {
        alert("Please connect your wallet first");
        return;
      }

      if (isClaiming) {
        return;
      }

      try {
        setIsClaiming(true);
        setClaimingPosition(position);
        const userPublicKey = new PublicKey(publicKey);

        if (!window.solana) {
          throw new Error("Phantom wallet not found");
        }

        const solana = window.solana;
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

        // Refresh global data
        const global = await getGlobalAccountData(connection);
        setGlobalData(global);
      } catch (error: any) {
        console.error("Error claiming reward:", error);
        alert(`Failed to claim reward: ${error.message}`);
      } finally {
        setIsClaiming(false);
        setClaimingPosition(null);
      }
    },
    [isConnected, publicKey, connection, isClaiming]
  );

  if (!isConnected || !publicKey) {
    return (
      <div className="slots-page">
        {/* Background particles effect */}
        <div className="particles"></div>
        <Navbar />
        <div className="slots-container">
          <div className="slots-header">
            <h1>My Slots</h1>
            <button onClick={() => navigate("/")} className="back-button">
              Back to Dashboard
            </button>
          </div>
          <div className="slots-empty">
            <p>Please connect your wallet to view your slots</p>
          </div>
        </div>
      </div>
    );
  }

  if (isLoading) {
    return (
      <div className="slots-page">
        {/* Background particles effect */}
        <div className="particles"></div>
        <Navbar />
        <div className="slots-container">
          <div className="slots-header">
            <h1>My Slots</h1>
            <button onClick={() => navigate("/")} className="back-button">
              Back to Dashboard
            </button>
          </div>
          <div className="slots-loading">
            <p>Loading slots...</p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="slots-page">
      {/* Background particles effect */}
      <div className="particles"></div>
      <Navbar />
      <div className="slots-container">
        <div className="slots-header">
          <h1>My Slots ({cycleCards.length})</h1>
          <button onClick={() => navigate("/")} className="back-button">
            Back to Dashboard
          </button>
        </div>

        {cycleCards.length === 0 ? (
          <div className="slots-empty">
            <p>You don't have any slots yet. Purchase slots from the dashboard to get started.</p>
            <button onClick={() => navigate("/")} className="buy-slots-button">
              Buy Slots
            </button>
          </div>
        ) : (
          <div className="cycle-section">
            {cycleCards.map((card) => (
              <div key={card.id} className="cycle-card">
                <div className="cycle-header">
                  <div className="cycle-header-left">
                    <img
                      src={cycleDepositIcon}
                      alt="Deposited"
                      className="cycle-detail-icon-image"
                    />
                    <span className="cycle-label">Cycle {card.cycle}</span>
                  </div>
                  <img
                    src={cycleHeaderIcon}
                    alt="Cycle"
                    className="cycle-icon-image"
                  />
                </div>
                <div className="cycle-details">
                  <div className="cycle-detail-item">
                    <img
                      src={cycleBoxIcon}
                      alt="Box"
                      className="cycle-icon-image"
                    />
                    <div className="cycle-detail-content">
                      <span className="detail-label">Deposited:</span>
                      <span className="detail-value">{card.deposited}</span>
                    </div>
                  </div>
                  <div className="cycle-detail-item">
                    <img
                      src={cycleCalendarIcon}
                      alt="Calendar"
                      className="cycle-detail-icon-image"
                    />
                    <div className="cycle-detail-content">
                      <span className="detail-label">Purchased At:</span>
                      <span className="detail-value">{card.purchasedAt}</span>
                    </div>
                  </div>
                  <div className="cycle-detail-item">
                    <img
                      src={cycleRewardIcon}
                      alt="Reward"
                      className="cycle-detail-icon-image"
                    />
                    <div className="cycle-detail-content">
                      <span className="detail-label">Reward:</span>
                      <span className="detail-value reward-text">
                        {card.reward}
                      </span>
                    </div>
                  </div>
                </div>
                <button
                  className="claim-button"
                  onClick={() => handleClaimReward(card.position)}
                  disabled={!card.canClaim || isClaiming}
                  style={{
                    backgroundColor: card.canClaim ? "#6b46c1" : "#9ca3af",
                    cursor: card.canClaim ? "pointer" : "not-allowed",
                    opacity: card.canClaim ? 1 : 0.6,
                  }}
                >
                  {isClaiming && claimingPosition?.cycleIndex === card.position.cycleIndex
                    ? "Claiming..."
                    : card.position.claimed
                      ? "Already Claimed"
                      : !card.isAfter6Days
                        ? `Claim `
                        : "CLAIM NOW"}
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

export default Slots;

