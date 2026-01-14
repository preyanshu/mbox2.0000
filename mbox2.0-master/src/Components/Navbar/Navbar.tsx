import React from "react";
import { IoWalletOutline } from "react-icons/io5";
import "./Navbar.css";
import headerIcon from "../../assets/headerlogo.png";
import { useWallet } from "../../hooks/useWallet";

interface NavbarProps {
  basePrice?: number | null;
  isLoadingPrice?: boolean;
}

const Navbar: React.FC<NavbarProps> = ({
  basePrice,
  isLoadingPrice = false,
}) => {
  const {
    publicKey,
    isConnected,
    isLoading,
    error,
    connectWallet,
    disconnectWallet,
    formatAddress,
    isPhantomInstalled,
  } = useWallet();

  const handleWalletClick = async () => {
    if (isConnected) {
      await disconnectWallet();
    } else {
      await connectWallet();
    }
  };

  return (
    <header className="header">
      <div className="logo-section">
        <img src={headerIcon} alt="Magic Box Logo" className="header-logo" />
      </div>

      <div className="header-right">
        {error && (
          <div
            className="wallet-error"
            style={{
              marginRight: "10px",
              color: "#ff6b6b",
              fontSize: "12px",
              maxWidth: "200px",
            }}
            title={error}
          >
            {!isPhantomInstalled
              ? "Install Phantom"
              : error.length > 20
              ? error.slice(0, 20) + "..."
              : error}
          </div>
        )}
        <button
          className="wallet-button"
          onClick={handleWalletClick}
          disabled={isLoading}
          title={
            error || (isPhantomInstalled ? "" : "Phantom wallet not detected")
          }
        >
          <IoWalletOutline className="wallet-icon" />
          <span>
            {isLoading
              ? "Connecting..."
              : isConnected && publicKey
              ? formatAddress(publicKey)
              : "Connect Wallet"}
          </span>
        </button>
      </div>
    </header>
  );
};

export default Navbar;
