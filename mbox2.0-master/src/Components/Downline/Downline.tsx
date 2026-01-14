import React, { useEffect, useState, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { Connection, PublicKey } from "@solana/web3.js";
import "./Downline.css";
import Navbar from "../Navbar/Navbar";
import { useWallet } from "../../hooks/useWallet";
import {
  getUserAccountData,
  getWalletAddressFromPDA,
} from "../../utils/solanaProgram";

/* ================= TYPES ================= */
interface RowData {
  id: number;
  level: number;
  address: string;
  sponsor: string;
  total: number;
}

interface LevelData {
  level: number;
  members: number;
  totalAmount: number;
  rows: RowData[];
}

/* ================= COMPONENT ================= */
const Downline: React.FC = () => {
  const navigate = useNavigate();
  const { publicKey, isConnected } = useWallet();
  const [data, setData] = useState<LevelData[]>([]);
  const [openLevels, setOpenLevels] = useState<number[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Connection - using mainnet-beta
  const connection = useMemo(
    () =>
      new Connection(
        import.meta.env.VITE_SOLANA_RPC_URL ||
        "https://lb.drpc.live/solana/AsDUKCdAJU-gvfbFDMFe_ir_kud58KoR8JvhKjINvnIG",
        "confirmed"
      ),
    []
  );

  // Fetch downline data from blockchain
  useEffect(() => {
    const fetchDownlineData = async () => {
      if (!isConnected || !publicKey) {
        setIsLoading(false);
        setError("Please connect your wallet to view downline");
        return;
      }

      setIsLoading(true);
      setError(null);

      try {
        const userPublicKey = new PublicKey(publicKey);
        const userAccountData = await getUserAccountData(
          connection,
          userPublicKey
        );

        if (!userAccountData) {
          setError(
            "User account not found. Please initialize your account first."
          );
          setIsLoading(false);
          return;
        }

        const downlineData: LevelData[] = [];

        // Level 1: Direct referrals
        const level1Referrals = userAccountData.referree || [];
        console.log("=== Downline Data Fetch ===");
        console.log("User referree.length:", level1Referrals.length);
        console.log(
          "User referree array:",
          level1Referrals.map((r) => r.toString())
        );
        const level1Rows: RowData[] = [];
        let level1Total = 0;

        for (let i = 0; i < level1Referrals.length; i++) {
          const referralAddress = level1Referrals[i];
          try {
            // Convert PDA to wallet address
            const walletAddress = await getWalletAddressFromPDA(
              connection,
              referralAddress
            );
            const displayAddress = walletAddress
              ? walletAddress.toString()
              : referralAddress.toString();

            const referralData = await getUserAccountData(
              connection,
              referralAddress
            );
            // Always add the row, even if referralData is null
            const totalDeposited = referralData?.totalDeposited || 0;
            level1Rows.push({
              id: i + 1,
              level: 1,
              address: displayAddress,
              sponsor: userPublicKey.toString(),
              total: totalDeposited,
            });
            level1Total += totalDeposited;
          } catch (err) {
            console.error(
              `Error fetching referral ${referralAddress.toString()}:`,
              err
            );
            // Try to convert PDA to wallet address even on error
            try {
              const walletAddress = await getWalletAddressFromPDA(
                connection,
                referralAddress
              );
              const displayAddress = walletAddress
                ? walletAddress.toString()
                : referralAddress.toString();
              level1Rows.push({
                id: i + 1,
                level: 1,
                address: displayAddress,
                sponsor: userPublicKey.toString(),
                total: 0,
              });
            } catch (conversionErr) {
              // If conversion fails, use original address
              level1Rows.push({
                id: i + 1,
                level: 1,
                address: referralAddress.toString(),
                sponsor: userPublicKey.toString(),
                total: 0,
              });
            }
          }
        }

        downlineData.push({
          level: 1,
          members: level1Rows.length,
          totalAmount: level1Total,
          rows: level1Rows,
        });

        // Level 2: Referrals of Level 1 members
        const level2Rows: RowData[] = [];
        let level2Total = 0;
        let level2Id = 1;

        for (const level1Referral of level1Referrals) {
          try {
            const level1Data = await getUserAccountData(
              connection,
              level1Referral
            );
            if (level1Data && level1Data.referree) {
              console.log(
                `Level 1 member ${level1Referral.toString()} referree.length:`,
                level1Data.referree.length
              );
              // Convert level1Referral (sponsor) to wallet address
              const level1WalletAddress = await getWalletAddressFromPDA(
                connection,
                level1Referral
              );
              const level1SponsorAddress = level1WalletAddress
                ? level1WalletAddress.toString()
                : level1Referral.toString();

              for (const level2Referral of level1Data.referree) {
                try {
                  // Convert level2Referral (address) to wallet address
                  const level2WalletAddress = await getWalletAddressFromPDA(
                    connection,
                    level2Referral
                  );
                  const level2DisplayAddress = level2WalletAddress
                    ? level2WalletAddress.toString()
                    : level2Referral.toString();

                  const level2Data = await getUserAccountData(
                    connection,
                    level2Referral
                  );
                  // Always add the row, even if level2Data is null
                  const totalDeposited = level2Data?.totalDeposited || 0;
                  level2Rows.push({
                    id: level2Id++,
                    level: 2,
                    address: level2DisplayAddress,
                    sponsor: level1SponsorAddress,
                    total: totalDeposited,
                  });
                  level2Total += totalDeposited;
                } catch (err) {
                  console.error(
                    `Error fetching level 2 referral ${level2Referral.toString()}:`,
                    err
                  );
                  // Try to convert addresses even on error
                  try {
                    const level2WalletAddress = await getWalletAddressFromPDA(
                      connection,
                      level2Referral
                    );
                    const level2DisplayAddress = level2WalletAddress
                      ? level2WalletAddress.toString()
                      : level2Referral.toString();
                    level2Rows.push({
                      id: level2Id++,
                      level: 2,
                      address: level2DisplayAddress,
                      sponsor: level1SponsorAddress,
                      total: 0,
                    });
                  } catch (conversionErr) {
                    level2Rows.push({
                      id: level2Id++,
                      level: 2,
                      address: level2Referral.toString(),
                      sponsor: level1Referral.toString(),
                      total: 0,
                    });
                  }
                }
              }
            }
          } catch (err) {
            console.error(
              `Error fetching level 1 data for ${level1Referral.toString()}:`,
              err
            );
          }
        }

        downlineData.push({
          level: 2,
          members: level2Rows.length,
          totalAmount: level2Total,
          rows: level2Rows,
        });

        // Level 3: Referrals of Level 2 members
        const level3Rows: RowData[] = [];
        let level3Total = 0;
        let level3Id = 1;

        // Get all level 2 referrals first
        const allLevel2Referrals: PublicKey[] = [];
        for (const level1Referral of level1Referrals) {
          try {
            const level1Data = await getUserAccountData(
              connection,
              level1Referral
            );
            if (level1Data && level1Data.referree) {
              console.log(
                `Level 1 member ${level1Referral.toString()} referree.length (for level 3):`,
                level1Data.referree.length
              );
              allLevel2Referrals.push(...level1Data.referree);
            }
          } catch (err) {
            console.error(
              `Error fetching level 1 data for level 3: ${level1Referral.toString()}`,
              err
            );
          }
        }

        for (const level2Referral of allLevel2Referrals) {
          try {
            // Convert level2Referral (sponsor) to wallet address
            const level2WalletAddress = await getWalletAddressFromPDA(
              connection,
              level2Referral
            );
            const level2SponsorAddress = level2WalletAddress
              ? level2WalletAddress.toString()
              : level2Referral.toString();

            const level2Data = await getUserAccountData(
              connection,
              level2Referral
            );
            if (level2Data && level2Data.referree) {
              console.log(
                `Level 2 member ${level2Referral.toString()} referree.length:`,
                level2Data.referree.length
              );
              for (const level3Referral of level2Data.referree) {
                try {
                  // Convert level3Referral (address) to wallet address
                  const level3WalletAddress = await getWalletAddressFromPDA(
                    connection,
                    level3Referral
                  );
                  const level3DisplayAddress = level3WalletAddress
                    ? level3WalletAddress.toString()
                    : level3Referral.toString();

                  const level3Data = await getUserAccountData(
                    connection,
                    level3Referral
                  );
                  // Always add the row, even if level3Data is null
                  const totalDeposited = level3Data?.totalDeposited || 0;
                  level3Rows.push({
                    id: level3Id++,
                    level: 3,
                    address: level3DisplayAddress,
                    sponsor: level2SponsorAddress,
                    total: totalDeposited,
                  });
                  level3Total += totalDeposited;
                } catch (err) {
                  console.error(
                    `Error fetching level 3 referral ${level3Referral.toString()}:`,
                    err
                  );
                  // Try to convert addresses even on error
                  try {
                    const level3WalletAddress = await getWalletAddressFromPDA(
                      connection,
                      level3Referral
                    );
                    const level3DisplayAddress = level3WalletAddress
                      ? level3WalletAddress.toString()
                      : level3Referral.toString();
                    level3Rows.push({
                      id: level3Id++,
                      level: 3,
                      address: level3DisplayAddress,
                      sponsor: level2SponsorAddress,
                      total: 0,
                    });
                  } catch (conversionErr) {
                    level3Rows.push({
                      id: level3Id++,
                      level: 3,
                      address: level3Referral.toString(),
                      sponsor: level2Referral.toString(),
                      total: 0,
                    });
                  }
                }
              }
            }
          } catch (err) {
            console.error(
              `Error fetching level 2 data for level 3: ${level2Referral.toString()}`,
              err
            );
          }
        }

        downlineData.push({
          level: 3,
          members: level3Rows.length,
          totalAmount: level3Total,
          rows: level3Rows,
        });

        console.log("=== Downline Data Summary ===");
        console.log("Level 1 members:", downlineData[0]?.members || 0);
        console.log("Level 2 members:", downlineData[1]?.members || 0);
        console.log("Level 3 members:", downlineData[2]?.members || 0);
        console.log("=============================");

        setData(downlineData);
        setIsLoading(false);
      } catch (err: any) {
        console.error("Error fetching downline data:", err);
        setError(err.message || "Failed to fetch downline data");
        setIsLoading(false);
      }
    };

    fetchDownlineData();
  }, [isConnected, publicKey, connection]);

  const toggleLevel = (level: number) => {
    setOpenLevels((prev) =>
      prev.includes(level) ? prev.filter((l) => l !== level) : [...prev, level]
    );
  };

  // Format address for display
  const formatAddress = (address: string) => {
    if (!address || address.length <= 10) return address;
    return `${address.slice(0, 8)}...${address.slice(-6)}`;
  };

  return (
    <div className="main-page">
      <Navbar />

      <div className="downline-container-full">
        <div className="downline-header">
          <button
            className="downline-back-button"
            onClick={() => navigate("/")}
          >
            &lt; Go Back
          </button>
          <h1 className="downline-title">My Downline</h1>
        </div>

        {isLoading ? (
          <div style={{ textAlign: "center", padding: "40px", color: "#888" }}>
            Loading downline data...
          </div>
        ) : error ? (
          <div
            style={{ textAlign: "center", padding: "40px", color: "#ff6b6b" }}
          >
            {error}
          </div>
        ) : data.length === 0 ? (
          <div style={{ textAlign: "center", padding: "40px", color: "#888" }}>
            No downline data found. Start referring users to see your downline
            here!
          </div>
        ) : (
          <div className="downline-table">
            {data.map((level) => {
              const isOpen = openLevels.includes(level.level);

              return (
                <div key={level.level} className="level-block">
                  {/* Level Summary */}
                  <div
                    className="level-summary-row"
                    onClick={() => toggleLevel(level.level)}
                  >
                    <div>LEVEL {level.level}</div>
                    <div>{level.members}</div>
                    <div>${level.totalAmount.toLocaleString()}</div>
                    <div className="accordion-icon">{isOpen ? "−" : "+"}</div>
                  </div>

                  {/* Table */}
                  {isOpen && (
                    <div className="level-table">
                      <div className="table-header simple">
                        <div>S.NO</div>
                        <div>LEVEL</div>
                        <div>ADDRESS</div>
                        <div>SPONSOR</div>
                        <div>TOTAL</div>
                      </div>

                      {level.rows.length === 0 ? (
                        <div
                          style={{
                            textAlign: "center",
                            padding: "20px",
                            color: "#888",
                          }}
                        >
                          No members in this level
                        </div>
                      ) : (
                        level.rows.map((row, index) => (
                          <div key={row.id} className="table-row simple">
                            <div>{index + 1}</div>
                            <div>{row.level}</div>
                            <div>{formatAddress(row.address)}</div>
                            <div>{formatAddress(row.sponsor)}</div>
                            <div>${row.total.toLocaleString()}</div>
                          </div>
                        ))
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};

export default Downline;
