"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import {
  Instagram,
  Linkedin,
  Menu,
  Plus,
  Twitter,
  Youtube,
  ArrowLeft,
  CheckCircle2,
  Search,
  ChevronDown,
  X,
  XCircle,
} from "lucide-react";
import SocialMediaCard from "@/components/social-media-card";
import MobileNavigation from "@/components/mobile-navigation";
import { Sheet, SheetContent, SheetTrigger } from "@/components/ui/sheet";
import { ConnectWalletButton } from "@/components/connect-wallet-button";
import { Input } from "@/components/ui/input";
import {
  Tabs as TraderTabs,
  TabsList as TraderTabsList,
  TabsTrigger as TraderTabsTrigger,
} from "@/components/ui/tabs";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import SettingsModal from "@/components/settings-modal";
import {
  useTraderProfile,
  useTraderTrades,
  useCopyTrading,
  useLeaderboard,
  FEATURED_TRADERS,
} from "@/lib/polymarket";
import { useWallets } from "@privy-io/react-auth";
import { CopyTradingModal } from "@/components/polymarket/CopyTradingModal";
import { ManualTraderModal } from "@/components/polymarket/ManualTraderModal";
import { useUser } from "@/lib/auth/hooks";
import { UserProfile } from "@/components/user-profile";

export default function Dashboard() {
  const [selectedTrader, setSelectedTrader] = useState<string | null>(null);
  const [currentView, setCurrentView] = useState<
    "dashboard" | "traders" | "docs"
  >("dashboard");
  const [selectedCategory, setSelectedCategory] = useState("All Categories");
  const [showBudgetModal, setShowBudgetModal] = useState(false);
  const [budgetAmount, setBudgetAmount] = useState("");
  const [selectedTraderForBudget, setSelectedTraderForBudget] =
    useState<any>(null);
  const [viewingFromLeaderboard, setViewingFromLeaderboard] = useState(false);
  const [showSettingsModal, setShowSettingsModal] = useState(false);
  const [copyingTraders, setCopyingTraders] = useState<Set<string>>(new Set());
  const [showCopyModal, setShowCopyModal] = useState(false);
  const [selectedTraderForCopy, setSelectedTraderForCopy] = useState<any>(null);
  const [showManualTraderModal, setShowManualTraderModal] = useState(false);
  const [manualTraderAddress, setManualTraderAddress] = useState("");
  const [manualTraderDetails, setManualTraderDetails] = useState<any>(null);
  const [timePeriod, setTimePeriod] = useState<
    "today" | "weekly" | "monthly" | "all"
  >("monthly");
  const [searchQuery, setSearchQuery] = useState("");

  // Authentication
  const { user, isLoading: userLoading, isAuthenticated } = useUser();

  console.log(user);
  console.log("Page.tsx: Auth state:", { user, userLoading, isAuthenticated });

  // Copy session state for current user (to toggle Copy/View Trading)
  const [userSessions, setUserSessions] = useState<any[]>([]);
  const [sessionsLoading, setSessionsLoading] = useState(false);
  const [copiedTrades, setCopiedTrades] = useState<any[]>([]);
  const [tradesLoading, setTradesLoading] = useState(false);

  useEffect(() => {
    const fetchSessions = async () => {
      if (!user?.email) {
        setUserSessions([]);
        return;
      }
      try {
        setSessionsLoading(true);
        const res = await fetch(
          `/api/copy-trade/list?user_email=${encodeURIComponent(user.email)}`
        );
        const data = await res.json();
        if (data.success) {
          setUserSessions(data.sessions || []);
        } else {
          setUserSessions([]);
        }
      } catch (e) {
        console.error("Failed to load user sessions", e);
        setUserSessions([]);
      } finally {
        setSessionsLoading(false);
      }
    };

    // Add a small delay to prevent immediate calls
    const timeoutId = setTimeout(fetchSessions, 300);

    return () => clearTimeout(timeoutId);
  }, [user?.email]);

  // Fetch copied trades for dashboard display (with debouncing)
  useEffect(() => {
    if (!user?.email) {
      setCopiedTrades([]);
      return;
    }

    const fetchCopiedTrades = async () => {
      try {
        setTradesLoading(true);
        const res = await fetch(
          `/api/copy-trade/logs?user_email=${encodeURIComponent(
            user.email
          )}&limit=10`
        );
        const data = await res.json();
        if (data.success) {
          setCopiedTrades(data.trades || []);
        } else {
          setCopiedTrades([]);
        }
      } catch (e) {
        console.error("Failed to load copied trades", e);
        setCopiedTrades([]);
      } finally {
        setTradesLoading(false);
      }
    };

    // Add a small delay to prevent immediate calls
    const timeoutId = setTimeout(fetchCopiedTrades, 500);

    return () => clearTimeout(timeoutId);
  }, [user?.email]);

  const hasActiveSessionFor = (addr?: string) => {
    if (!addr) return false;
    const a = addr.toLowerCase();
    return userSessions.some(
      (s) =>
        s.status === "active" &&
        typeof s.trader_proxy_address === "string" &&
        s.trader_proxy_address.toLowerCase() === a
    );
  };
  // Prevent body scroll when budget modal is open
  useEffect(() => {
    if (showBudgetModal) {
      document.body.classList.add("modal-open");
    } else {
      document.body.classList.remove("modal-open");
    }

    return () => {
      document.body.classList.remove("modal-open");
    };
  }, [showBudgetModal]);

  // Fetch real Polymarket leaderboard
  const { wallets } = useWallets();
  const { startCopyTrading } = useCopyTrading();
  const {
    leaderboard,
    loading: leaderboardLoading,
    error: leaderboardError,
    refetch: refetchLeaderboard,
  } = useLeaderboard(50, "pnl", timePeriod);

  const userAddress = wallets[0]?.address;

  const handleCopyClick = (trader: any) => {
    setSelectedTraderForBudget(trader);
    setShowBudgetModal(true);
  };

  const handleBudgetSubmit = async () => {
    if (!user) {
      alert("Please connect your wallet first");
      return;
    }

    if (budgetAmount && selectedTraderForBudget && userAddress) {
      try {
        // Start copy trading with real Polymarket integration
        await startCopyTrading(
          selectedTraderForBudget.address,
          userAddress,
          parseFloat(budgetAmount),
          0.1 // Copy 10% of trader's position size
        );

        // Mark trader as being copied
        setCopyingTraders((prev) =>
          new Set(prev).add(selectedTraderForBudget.address)
        );

        console.log(
          `Started copy trading ${selectedTraderForBudget.name} with $${budgetAmount}`
        );

        setShowBudgetModal(false);
        setBudgetAmount("");
        setSelectedTraderForBudget(null);

        if (viewingFromLeaderboard) {
          setSelectedTrader(selectedTraderForBudget.address);
          setCurrentView("traders");
          setViewingFromLeaderboard(false);
        } else {
          setCurrentView("dashboard");
        }
      } catch (error) {
        console.error("Failed to start copy trading:", error);
        alert("Failed to start copy trading. Please try again.");
      }
    }
  };

  const handleManualTraderValidated = (traderDetails: any) => {
    // Set the validated trader details and open copy trading modal
    setSelectedTraderForCopy({
      address: traderDetails.address,
      name: traderDetails.username,
      username: traderDetails.username,
    });
    setShowCopyModal(true);
  };

  const trades = [
    {
      id: 1,
      result: "Won",
      market: "Blue Jays vs. Yankees",
      details: "829,483.2 Blue Jays at 40¢",
      totalBet: "$331,793.28",
      amountWon: "$829,483.19",
      profit: "$497,689.91 (150%)",
      icon: "⚾",
    },
    {
      id: 2,
      result: "Won",
      market: "Lions vs. Chiefs",
      details: "1,000,799.7 Chiefs at 57¢",
      totalBet: "$570,455.82",
      amountWon: "$1,000,799.68",
      profit: "$430,343.86 (75.44%)",
      icon: "🏈",
    },
    {
      id: 3,
      result: "Won",
      market: "Eagles vs. Giants",
      details: "499,999.9 Giants at 22¢",
      totalBet: "$109,999.98",
      amountWon: "$499,999.92",
      profit: "$389,999.94 (354.55%)",
      icon: "🏈",
    },
    {
      id: 4,
      result: "Won",
      market: "Spread: Broncos (-7.5)",
      details: "632,802.6 Jets at 55¢",
      totalBet: "$348,041.44",
      amountWon: "$632,802.63",
      profit: "$284,761.18 (81.82%)",
      icon: "🏈",
    },
  ];

  // Filter leaderboard by search query and category
  const filteredLeaderboard = leaderboard.filter((trader) => {
    // Filter by search query
    if (searchQuery) {
      const query = searchQuery.toLowerCase();
      const username = (trader.username || "").toLowerCase();
      const address = (trader.address || "").toLowerCase();

      if (!username.includes(query) && !address.includes(query)) {
        return false;
      }
    }

    // Filter by category
    if (selectedCategory !== "All Categories") {
      const traderCategories = trader.categories || [];
      if (!traderCategories.includes(selectedCategory)) {
        return false;
      }
    }

    return true;
  });

  // Use real Polymarket leaderboard data
  const topTraders = filteredLeaderboard.map((trader, index) => ({
    id: index + 1,
    rank: index + 1,
    name: trader.username || `Trader ${trader.address.slice(0, 6)}...`,
    address: trader.address,
    avatar: trader.username ? "🏆" : "📈",
    profitLoss:
      trader.totalPnl >= 0
        ? `+$${trader.totalPnl.toLocaleString(undefined, {
            maximumFractionDigits: 0,
          })}`
        : `-$${Math.abs(trader.totalPnl).toLocaleString(undefined, {
            maximumFractionDigits: 0,
          })}`,
    volume: `$${trader.totalVolume.toLocaleString(undefined, {
      maximumFractionDigits: 0,
    })}`,
    isCopying: copyingTraders.has(trader.address),
  }));

  const categories = [
    "All Categories",
    "Politics",
    "Sports",
    "Crypto",
    "Culture",
    "Mentions",
    "Weather",
    "Economics",
    "Tech",
  ];

  // Show loading state while user data is being fetched
  if (userLoading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-purple-50 to-blue-50 p-2 sm:p-4 md:p-8 flex items-center justify-center">
        <div className="text-center">
          <div className="inline-block animate-spin rounded-full h-12 w-12 border-b-2 border-black mb-4"></div>
          <p className="text-lg font-bold text-gray-600">
            Loading your dashboard...
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-purple-50 to-blue-50 p-2 sm:p-4 md:p-8">
      <SettingsModal
        isOpen={showSettingsModal}
        onClose={() => setShowSettingsModal(false)}
      />

      {showBudgetModal && (
        <div className="modal-overlay flex items-center justify-center bg-black/50 backdrop-blur-sm">
          <div className="bg-white border-4 border-black rounded-2xl shadow-[12px_12px_0px_0px_rgba(0,0,0,1)] p-6 w-[280px] mx-4 relative animate-in zoom-in-95 duration-200">
            <button
              onClick={() => {
                setShowBudgetModal(false);
                setBudgetAmount("");
              }}
              className="absolute -top-3 -right-3 w-8 h-8 bg-red-500 border-2 border-black rounded-full flex items-center justify-center hover:bg-red-600 transition-colors shadow-[2px_2px_0px_0px_rgba(0,0,0,1)]"
            >
              <X className="h-4 w-4 text-white" />
            </button>

            <div className="text-center mb-6">
              <div className="text-4xl mb-3">💰</div>
              <h3 className="text-xl font-black mb-2">Set Budget</h3>
              <p className="text-sm text-gray-600 font-bold">
                How much do you want to copy trade{" "}
                {selectedTraderForBudget?.name} with?
              </p>
            </div>

            <div className="mb-6">
              <div className="relative">
                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-lg font-black">
                  $
                </span>
                <Input
                  type="number"
                  value={budgetAmount}
                  onChange={(e) => setBudgetAmount(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      handleBudgetSubmit();
                    }
                  }}
                  placeholder="0"
                  className="pl-8 text-center text-2xl font-black border-2 border-black rounded-xl h-14 bg-white"
                  autoFocus
                />
              </div>
            </div>

            <Button
              onClick={handleBudgetSubmit}
              disabled={!budgetAmount || Number(budgetAmount) <= 0}
              className="w-full bg-black text-white hover:bg-gray-800 font-black text-lg rounded-xl border-2 border-black shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] hover:shadow-[6px_6px_0px_0px_rgba(0,0,0,1)] transition-all disabled:opacity-50 disabled:cursor-not-allowed h-12"
            >
              Go
            </Button>
          </div>
        </div>
      )}

      {/* Glassmorphic container */}
      <div className="w-full max-w-7xl mx-auto backdrop-blur-xl bg-white/30 border-4 border-black rounded-3xl shadow-[8px_8px_0px_0px_rgba(0,0,0,1)] overflow-hidden relative z-0">
        {/* Header */}
        <header className="border-b-4 border-black p-4 sm:p-6 bg-white/40 backdrop-blur-md relative z-10">
          <div className="flex justify-between items-center gap-4 relative">
            <h1 className="text-2xl sm:text-3xl md:text-4xl font-black tracking-tight">
              ZEITGEIST
            </h1>

            <span className="hidden lg:block absolute left-1/2 -translate-x-1/2 text-xs sm:text-sm font-bold bg-white px-4 py-1 border-2 border-black rounded-full shadow-[2px_2px_0px_0px_rgba(0,0,0,1)]">
              Copy Trade Polymarket's Most Profitable Smart Money for Free
            </span>

            {/* Mobile menu */}
            <div className="flex md:hidden">
              <Sheet>
                <SheetTrigger asChild>
                  <Button
                    variant="outline"
                    size="icon"
                    className="rounded-xl border-2 border-black bg-transparent"
                  >
                    <Menu className="h-5 w-5" />
                  </Button>
                </SheetTrigger>
                <SheetContent
                  side="left"
                  className="border-r-4 border-black p-0"
                >
                  <MobileNavigation />
                </SheetContent>
              </Sheet>
            </div>

            {/* Desktop buttons */}
            <div className="hidden sm:flex items-center gap-3">
              {user ? (
                <UserProfile variant="header" />
              ) : (
                <ConnectWalletButton />
              )}

              {user && (
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button
                      variant="outline"
                      className="rounded-xl border-2 border-black font-bold shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] bg-transparent"
                    >
                      Account
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent className="border-2 border-black rounded-xl shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] p-2 w-80">
                    <div className="px-2 py-1">
                      <div className="text-xs text-gray-600 font-bold">
                        Email
                      </div>
                      <div className="text-sm font-bold truncate">
                        {user.email}
                      </div>
                    </div>
                    <div className="px-2 py-1">
                      <div className="text-xs text-gray-600 font-bold">
                        Wallet
                      </div>
                      <div className="text-sm font-bold truncate">
                        {user.polyMarket?.address || "—"}
                      </div>
                    </div>
                  </DropdownMenuContent>
                </DropdownMenu>
              )}

              <Button
                onClick={() => setShowSettingsModal(true)}
                variant="outline"
                className="rounded-xl border-2 border-black font-bold shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] bg-transparent"
              >
                Settings
              </Button>
            </div>
          </div>
        </header>

        <div className="grid md:grid-cols-[280px_1fr] h-[calc(100vh-6rem)]">
          {/* Sidebar - Desktop only */}
          <div className="hidden md:block border-r-4 border-black bg-white/40 p-4">
            <nav className="space-y-2">
              <button
                onClick={() => {
                  setCurrentView("dashboard");
                  setSelectedTrader(null);
                }}
                className={`w-full text-left flex items-center gap-2 text-lg font-bold p-3 rounded-xl ${
                  currentView === "dashboard"
                    ? "bg-black text-white"
                    : "hover:bg-black/10"
                }`}
              >
                Dashboard
              </button>
              <button
                onClick={() => setCurrentView("traders")}
                className={`w-full text-left flex items-center gap-2 text-lg font-bold p-3 rounded-xl ${
                  currentView === "traders"
                    ? "bg-black text-white"
                    : "hover:bg-black/10"
                }`}
              >
                Traders
              </button>
              <button
                onClick={() => setCurrentView("docs")}
                className={`w-full text-left flex items-center gap-2 text-lg font-bold p-3 rounded-xl ${
                  currentView === "docs"
                    ? "bg-black text-white"
                    : "hover:bg-black/10"
                }`}
              >
                Docs
              </button>
              <Link
                href="#"
                className="flex items-center gap-2 text-lg font-bold p-3 hover:bg-black/10 rounded-xl"
              >
                Support
              </Link>
            </nav>

            <div className="mt-8">
              <h2 className="text-xl font-black mb-4">PLATFORMS</h2>
              <div className="space-y-2">
                <Button
                  variant="outline"
                  className="w-full justify-start gap-2 rounded-xl border-2 border-black font-bold bg-transparent"
                >
                  <Instagram className="h-5 w-5" /> Instagram
                </Button>
                <Button
                  variant="outline"
                  className="w-full justify-start gap-2 rounded-xl border-2 border-black font-bold bg-transparent"
                >
                  <Twitter className="h-5 w-5" /> Twitter
                </Button>
                <Button
                  variant="outline"
                  className="w-full justify-start gap-2 rounded-xl border-2 border-black font-bold bg-transparent"
                >
                  <Linkedin className="h-5 w-5" /> LinkedIn
                </Button>
                <Button
                  variant="outline"
                  className="w-full justify-start gap-2 rounded-xl border-2 border-black font-bold bg-transparent"
                >
                  <Youtube className="h-5 w-5" /> YouTube
                </Button>
              </div>
            </div>
          </div>

          {/* Main content */}
          <div className="overflow-auto p-4 sm:p-6">
            {currentView === "docs" ? (
              // Docs View
              <div className="max-w-4xl">
                <h2 className="text-3xl sm:text-4xl font-black mb-8">
                  Documentation
                </h2>

                {/* Fee Structure Section */}
                <div className="bg-white border-4 border-black rounded-xl shadow-[8px_8px_0px_0px_rgba(0,0,0,1)] p-6 mb-6">
                  <h3 className="text-2xl font-black mb-4 flex items-center gap-2">
                    <span className="text-3xl">💰</span>
                    Fee Structure
                  </h3>
                  <div className="space-y-4">
                    <p className="text-lg font-bold leading-relaxed">
                      We take{" "}
                      <span className="bg-yellow-200 px-2 py-1 border-2 border-black rounded">
                        5% of all winning trades
                      </span>
                      .
                    </p>
                    <p className="text-base leading-relaxed">
                      In this way we do not profit off of your losses, and{" "}
                      <span className="underline font-bold">
                        it's our sincerest interest to see you win
                      </span>
                      .
                    </p>
                  </div>
                </div>

                {/* Proportional Trade Sizing Section */}
                <div className="bg-white border-4 border-black rounded-xl shadow-[8px_8px_0px_0px_rgba(0,0,0,1)] p-6">
                  <h3 className="text-2xl font-black mb-4 flex items-center gap-2">
                    <span className="text-3xl">⚖️</span>
                    Proportional Trade Sizing
                  </h3>
                  <div className="space-y-4">
                    <p className="text-base leading-relaxed">
                      Our bot will automatically take into account the size
                      you've allocated to each strategy to make sure the size of
                      each trade is proportional to what the trader is making on
                      their account. In this way we follow the same{" "}
                      <span className="underline font-bold">
                        embedded risk management
                      </span>{" "}
                      strategies that they do.
                    </p>
                  </div>
                </div>
              </div>
            ) : currentView === "traders" ? (
              <div>
                {selectedTrader ? (
                  // Trader detail view from leaderboard
                  <div>
                    {/* Back button and trader info header */}
                    <div className="mb-6">
                      <Button
                        variant="ghost"
                        onClick={() => setSelectedTrader(null)}
                        className="mb-4 font-bold hover:bg-black/10 rounded-xl"
                      >
                        <ArrowLeft className="h-5 w-5 mr-2" />
                        Back
                      </Button>

                      <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
                        <div className="flex items-center gap-4">
                          <div className="w-16 h-16 rounded-xl bg-gradient-to-br from-purple-500 to-pink-500 border-4 border-black shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] flex items-center justify-center text-2xl">
                            {topTraders.find(
                              (t) => t.id.toString() === selectedTrader
                            )?.avatar || "👤"}
                          </div>
                          <div>
                            <h3 className="text-2xl font-black">
                              {topTraders.find(
                                (t) => t.id.toString() === selectedTrader
                              )?.name || "Trader Name"}
                            </h3>
                            <p className="text-gray-600 font-bold">
                              @tradertag
                            </p>
                          </div>
                        </div>

                        <Button className="bg-red-500 hover:bg-red-600 text-white font-bold rounded-xl border-4 border-black shadow-[4px_4px_0px_0px_rgba(0,0,0,1)]">
                          Stop Copying
                        </Button>
                      </div>

                      {/* Stats cards */}
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">
                        <div className="bg-white border-4 border-black rounded-xl p-4 shadow-[4px_4px_0px_0px_rgba(0,0,0,1)]">
                          <p className="text-sm text-gray-600 font-bold mb-1">
                            Copying Since
                          </p>
                          <p className="text-xl font-black">Jan 15, 2025</p>
                        </div>
                        <div className="bg-white border-4 border-black rounded-xl p-4 shadow-[4px_4px_0px_0px_rgba(0,0,0,1)]">
                          <p className="text-sm text-gray-600 font-bold mb-1">
                            Aggregate Performance
                          </p>
                          <p className="text-xl font-black text-green-600">
                            +127.5%
                          </p>
                        </div>
                        <button className="bg-white border-4 border-black rounded-xl p-4 shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] hover:shadow-[6px_6px_0px_0px_rgba(0,0,0,1)] transition-all text-left">
                          <p className="text-sm text-gray-600 font-bold mb-1">
                            Budget
                          </p>
                          <p className="text-xl font-black">$10,000</p>
                          <p className="text-xs text-blue-600 font-bold mt-1">
                            Click to adjust →
                          </p>
                        </button>
                      </div>
                    </div>

                    {/* Trade log section - same as strategies view */}
                    <div className="bg-white border-4 border-black rounded-xl shadow-[8px_8px_0px_0px_rgba(0,0,0,1)] overflow-hidden">
                      {/* Tabs */}
                      <div className="border-b-4 border-black p-4 bg-white/40">
                        <TraderTabs defaultValue="positions" className="w-full">
                          <TraderTabsList className="bg-white/50 border-2 border-black rounded-xl p-1">
                            <TraderTabsTrigger
                              value="positions"
                              className="rounded-lg data-[state=active]:bg-black data-[state=active]:text-white font-bold"
                            >
                              Positions
                            </TraderTabsTrigger>
                            <TraderTabsTrigger
                              value="activity"
                              className="rounded-lg data-[state=active]:bg-black data-[state=active]:text-white font-bold"
                            >
                              Activity
                            </TraderTabsTrigger>
                          </TraderTabsList>
                        </TraderTabs>
                      </div>

                      {/* Filters */}
                      <div className="p-4 border-b-4 border-black flex flex-wrap gap-3 items-center">
                        <Button
                          variant="outline"
                          className="rounded-xl border-2 border-black font-bold bg-white shadow-[2px_2px_0px_0px_rgba(0,0,0,1)]"
                        >
                          Active Trades
                        </Button>
                        <Button
                          variant="ghost"
                          className="rounded-xl font-bold hover:bg-black/10"
                        >
                          Closed
                        </Button>
                        <Input
                          placeholder="Search positions"
                          className="flex-1 min-w-[200px] rounded-xl border-2 border-black font-bold"
                        />
                        <Button
                          variant="outline"
                          className="rounded-xl border-2 border-black font-bold bg-white shadow-[2px_2px_0px_0px_rgba(0,0,0,1)]"
                        >
                          Profit/Loss
                        </Button>
                      </div>

                      {/* Table header */}
                      <div className="grid grid-cols-12 gap-4 p-4 border-b-2 border-black bg-gray-50 text-xs font-bold text-gray-600">
                        <div className="col-span-1">RESULT</div>
                        <div className="col-span-5">MARKET</div>
                        <div className="col-span-3 text-right">TOTAL BET</div>
                        <div className="col-span-3 text-right">AMOUNT WON</div>
                      </div>

                      {/* Trade rows */}
                      <div className="divide-y-2 divide-black">
                        {trades.map((trade) => (
                          <div
                            key={trade.id}
                            className="grid grid-cols-12 gap-4 p-4 hover:bg-gray-50 transition-colors items-center"
                          >
                            <div className="col-span-1">
                              <div className="flex items-center gap-2">
                                <CheckCircle2 className="h-5 w-5 text-green-600" />
                                <span className="text-sm font-bold text-green-600 hidden lg:inline">
                                  Won
                                </span>
                              </div>
                            </div>
                            <div className="col-span-5">
                              <div className="flex items-center gap-3">
                                <div className="w-10 h-10 rounded-lg bg-gray-200 border-2 border-black flex items-center justify-center text-xl">
                                  {trade.icon}
                                </div>
                                <div>
                                  <p className="font-bold">{trade.market}</p>
                                  <p className="text-sm text-gray-600">
                                    {trade.details}
                                  </p>
                                </div>
                              </div>
                            </div>
                            <div className="col-span-3 text-right">
                              <p className="font-bold">{trade.totalBet}</p>
                            </div>
                            <div className="col-span-3 text-right">
                              <p className="font-bold">{trade.amountWon}</p>
                              <p className="text-sm text-green-600 font-bold">
                                {trade.profit}
                              </p>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                ) : (
                  // Leaderboard list view
                  <>
                    <div className="flex items-center justify-between mb-6">
                      <h2 className="text-3xl sm:text-4xl font-black">
                        Leaderboard
                      </h2>
                      <div className="flex items-center gap-4">
                        <Button
                          onClick={() => setShowManualTraderModal(true)}
                          className="bg-black cursor-pointer hover:bg-black text-white font-bold rounded-xl border-2 border-black shadow-[2px_2px_0px_0px_rgba(0,0,0,1)]"
                        >
                          <Plus className="h-4 w-4 mr-2" />
                          Copy User
                        </Button>
                        <div className="text-sm font-bold text-gray-600">
                          {filteredLeaderboard.length} traders
                          {selectedCategory !== "All Categories" && (
                            <span className="ml-2 px-2 py-1 bg-black text-white rounded-lg">
                              {selectedCategory}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Time period filters */}
                    <div className="flex flex-wrap gap-3 mb-6">
                      <Button
                        variant={timePeriod === "today" ? "outline" : "ghost"}
                        className={`rounded-xl font-bold ${
                          timePeriod === "today"
                            ? "border-2 border-black bg-white shadow-[2px_2px_0px_0px_rgba(0,0,0,1)]"
                            : "hover:bg-black/10"
                        }`}
                        onClick={() => setTimePeriod("today")}
                      >
                        Today
                      </Button>
                      <Button
                        variant={timePeriod === "weekly" ? "outline" : "ghost"}
                        className={`rounded-xl font-bold ${
                          timePeriod === "weekly"
                            ? "border-2 border-black bg-white shadow-[2px_2px_0px_0px_rgba(0,0,0,1)]"
                            : "hover:bg-black/10"
                        }`}
                        onClick={() => setTimePeriod("weekly")}
                      >
                        Weekly
                      </Button>
                      <Button
                        variant={timePeriod === "monthly" ? "outline" : "ghost"}
                        className={`rounded-xl font-bold ${
                          timePeriod === "monthly"
                            ? "border-2 border-black bg-white shadow-[2px_2px_0px_0px_rgba(0,0,0,1)]"
                            : "hover:bg-black/10"
                        }`}
                        onClick={() => setTimePeriod("monthly")}
                      >
                        Monthly
                      </Button>
                      <Button
                        variant={timePeriod === "all" ? "outline" : "ghost"}
                        className={`rounded-xl font-bold ${
                          timePeriod === "all"
                            ? "border-2 border-black bg-white shadow-[2px_2px_0px_0px_rgba(0,0,0,1)]"
                            : "hover:bg-black/10"
                        }`}
                        onClick={() => setTimePeriod("all")}
                      >
                        All
                      </Button>
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button
                            variant="outline"
                            className="ml-auto rounded-xl border-2 border-black font-bold bg-white shadow-[2px_2px_0px_0px_rgba(0,0,0,1)]"
                          >
                            {selectedCategory}{" "}
                            <ChevronDown className="ml-2 h-4 w-4" />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent className="border-2 border-black rounded-xl shadow-[4px_4px_0px_0px_rgba(0,0,0,1)]">
                          {categories.map((category) => (
                            <DropdownMenuItem
                              key={category}
                              onClick={() => setSelectedCategory(category)}
                              className="font-bold cursor-pointer"
                            >
                              {category}
                            </DropdownMenuItem>
                          ))}
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </div>

                    {/* Search bar */}
                    <div className="relative mb-6">
                      <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-gray-400" />
                      <Input
                        placeholder="Search by name or address"
                        className="pl-10 rounded-xl border-2 border-black font-bold"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                      />
                    </div>

                    {/* Leaderboard table */}
                    <div className="bg-white border-4 border-black rounded-xl shadow-[8px_8px_0px_0px_rgba(0,0,0,1)] overflow-hidden">
                      <div className="grid grid-cols-[60px_1fr_180px_180px_140px] gap-4 p-4 border-b-2 border-black bg-gray-50">
                        <div className="text-sm font-bold text-gray-600"></div>
                        <div className="text-sm font-bold text-gray-600"></div>
                        <div className="text-center text-sm font-bold text-gray-600">
                          Profit/Loss
                        </div>
                        <div className="text-center text-sm font-bold text-gray-600">
                          Volume
                        </div>
                        <div className="text-sm font-bold text-gray-600"></div>
                      </div>

                      <div className="divide-y-2 divide-gray-100">
                        {leaderboardLoading ? (
                          <div className="p-12 text-center">
                            <div className="inline-block animate-spin rounded-full h-8 w-8 border-b-2 border-black"></div>
                            <p className="mt-4 text-gray-600 font-bold">
                              Loading traders for{" "}
                              {timePeriod === "today"
                                ? "today"
                                : timePeriod === "weekly"
                                ? "this week"
                                : timePeriod === "monthly"
                                ? "this month"
                                : "all time"}
                              ...
                            </p>
                            <p className="mt-2 text-sm text-gray-500">
                              Analyzing trading activity and calculating stats
                            </p>
                          </div>
                        ) : leaderboardError ? (
                          <div className="p-12 text-center text-red-600 font-bold">
                            Error loading leaderboard: {leaderboardError}
                          </div>
                        ) : topTraders.length === 0 ? (
                          <div className="p-12 text-center text-gray-500 font-bold">
                            <p>No traders found for the selected filters</p>
                            <p className="mt-2 text-sm">
                              Try selecting a different time period or category
                            </p>
                          </div>
                        ) : (
                          topTraders.map((trader) => (
                            <div
                              key={trader.id}
                              className="grid grid-cols-[60px_1fr_180px_180px_140px] gap-4 p-4 hover:bg-gray-50 transition-colors items-center"
                            >
                              <div>
                                <span className="text-lg font-bold text-gray-600">
                                  {trader.rank}
                                </span>
                              </div>
                              <div className="min-w-0">
                                <Link
                                  href={`/trader/${trader.address}`}
                                  className="flex items-center gap-3 hover:opacity-80 transition-opacity"
                                >
                                  <div className="w-12 h-12 rounded-full bg-gradient-to-br from-purple-400 via-pink-400 to-blue-400 border-2 border-black flex items-center justify-center text-2xl overflow-hidden flex-shrink-0">
                                    {typeof trader.avatar === "string" &&
                                    trader.avatar.startsWith("http") ? (
                                      <img
                                        src={trader.avatar}
                                        alt={trader.name}
                                        className="w-full h-full object-cover"
                                      />
                                    ) : (
                                      trader.avatar
                                    )}
                                  </div>
                                  <div className="text-left min-w-0 flex-1">
                                    <span className="font-bold block truncate">
                                      {trader.name}
                                    </span>
                                    <span className="text-xs text-gray-500 block truncate">
                                      {trader.address.slice(0, 6)}...
                                      {trader.address.slice(-4)}
                                    </span>
                                  </div>
                                </Link>
                              </div>
                              <div className="text-center">
                                <p className="font-bold text-green-600">
                                  {trader.profitLoss}
                                </p>
                              </div>
                              <div className="text-center">
                                <p className="font-bold text-gray-600">
                                  {trader.volume}
                                </p>
                              </div>
                              <div className="flex justify-center">
                                <Button
                                  size="sm"
                                  onClick={() => {
                                    if (!user) {
                                      alert("Please connect your wallet first");
                                      return;
                                    }
                                    setSelectedTraderForCopy(trader);
                                    setShowCopyModal(true);
                                  }}
                                  className="rounded-full border-2 border-black font-bold shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] px-6 bg-black text-white hover:bg-gray-800"
                                >
                                  {hasActiveSessionFor(trader.address)
                                    ? "View Trading"
                                    : "Copy"}
                                </Button>
                              </div>
                            </div>
                          ))
                        )}
                      </div>
                    </div>
                  </>
                )}
              </div>
            ) : (
              // Dashboard View (existing content)
              <>
                {/* Copy Trading Status Section */}
                {user && (
                  <div className="mb-8">
                    <div className="flex items-center justify-between mb-4">
                      <h2 className="text-xl sm:text-2xl font-black">
                        COPY TRADING STATUS
                      </h2>
                      <div className="flex items-center gap-2">
                        <div
                          className={`w-3 h-3 rounded-full ${
                            userSessions.some((s) => s.status === "active")
                              ? "bg-green-500"
                              : "bg-gray-400"
                          }`}
                        ></div>
                        <span className="text-sm font-bold text-gray-600">
                          {
                            userSessions.filter((s) => s.status === "active")
                              .length
                          }{" "}
                          Active Sessions
                        </span>
                      </div>
                    </div>

                    {/* Active Sessions */}
                    {userSessions.filter((s) => s.status === "active").length >
                    0 ? (
                      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 mb-6">
                        {userSessions
                          .filter((s) => s.status === "active")
                          .map((session, index) => (
                            <div
                              key={index}
                              className="bg-white border-4 border-black rounded-xl shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] p-4"
                            >
                              <div className="flex items-center justify-between mb-3">
                                <div className="flex items-center gap-2">
                                  <div className="w-3 h-3 rounded-full bg-green-500"></div>
                                  <span className="font-bold text-green-700">
                                    Active
                                  </span>
                                </div>

                                <Button
                                  size="sm"
                                  onClick={() => {
                                    // Create trader object for the copy modal
                                    const trader = {
                                      address: session.trader_proxy_address,
                                      name: `Trader ${session.trader_proxy_address?.slice(
                                        0,
                                        6
                                      )}...`,
                                      username: `Trader ${session.trader_proxy_address?.slice(
                                        0,
                                        6
                                      )}...`,
                                    };
                                    setSelectedTraderForCopy(trader);
                                    setShowCopyModal(true);
                                  }}
                                  className="rounded-lg border-2 border-black font-bold text-xs px-3 py-1 bg-blue-500 text-white hover:bg-blue-600"
                                >
                                  View
                                </Button>
                              </div>
                              <div className="space-y-2">
                                <div className="flex items-center gap-2">
                                  <span className="text-sm font-bold text-gray-600">
                                    Trader:
                                  </span>
                                  <span className="text-sm font-bold">
                                    {session.trader_proxy_address?.slice(0, 6)}
                                    ...{session.trader_proxy_address?.slice(-4)}
                                  </span>
                                </div>
                                <div className="flex items-center gap-2">
                                  <span className="text-sm font-bold text-gray-600">
                                    Budget:
                                  </span>
                                  <span className="text-sm font-bold text-green-600">
                                    ${session.max_investment}
                                  </span>
                                </div>
                                <div className="flex items-center gap-2">
                                  <span className="text-sm font-bold text-gray-600">
                                    Started:
                                  </span>
                                  <span className="text-sm font-bold">
                                    {new Date(
                                      session.created_at
                                    ).toLocaleDateString()}
                                  </span>
                                </div>
                              </div>
                            </div>
                          ))}
                      </div>
                    ) : (
                      <div className="bg-gray-50 border-2 border-dashed border-gray-400 rounded-xl p-8 text-center mb-6">
                        <div className="text-4xl mb-3">📊</div>
                        <p className="font-bold text-gray-600 mb-2">
                          No Active Copy Trading Sessions
                        </p>
                        <p className="text-sm text-gray-500">
                          Start copying traders from the leaderboard below
                        </p>
                      </div>
                    )}

                    {/* Recent Copied Trades */}
                    {copiedTrades.length > 0 && (
                      <div className="mb-8">
                        <h3 className="text-lg font-black mb-4">
                          RECENT COPIED TRADES
                        </h3>
                        <div className="bg-white border-4 border-black rounded-xl shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] overflow-hidden">
                          <div className="grid grid-cols-12 gap-4 p-4 border-b-2 border-black bg-gray-50 text-xs font-bold text-gray-600">
                            <div className="col-span-3">TRADER</div>
                            <div className="col-span-2">DIRECTION</div>
                            <div className="col-span-2">AMOUNT</div>
                            <div className="col-span-3">ASSET</div>
                            <div className="col-span-2">TIME</div>
                          </div>
                          <div className="divide-y-2 divide-gray-100">
                            {copiedTrades.slice(0, 5).map((trade, index) => (
                              <div
                                key={index}
                                className="grid grid-cols-12 gap-4 p-4 hover:bg-gray-50 transition-colors items-center"
                              >
                                <div className="col-span-3">
                                  <span className="text-sm font-bold">
                                    {trade.trader_proxy_address?.slice(0, 6)}...
                                    {trade.trader_proxy_address?.slice(-4)}
                                  </span>
                                </div>
                                <div className="col-span-2">
                                  <span
                                    className={`px-2 py-1 rounded text-xs font-bold ${
                                      trade.direction === "BUY"
                                        ? "bg-green-100 text-green-700"
                                        : "bg-red-100 text-red-700"
                                    }`}
                                  >
                                    {trade.direction}
                                  </span>
                                </div>
                                <div className="col-span-2">
                                  <span className="text-sm font-bold">
                                    {trade.amount?.toLocaleString()}
                                  </span>
                                </div>
                                <div className="col-span-3">
                                  <span className="text-sm font-bold truncate">
                                    {trade.asset?.slice(0, 8)}...
                                  </span>
                                </div>
                                <div className="col-span-2">
                                  <span className="text-sm font-bold">
                                    {new Date(
                                      trade.timestamp
                                    ).toLocaleTimeString()}
                                  </span>
                                </div>
                              </div>
                            ))}
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                )}

                <div className="mb-8">
                  <div className="flex items-baseline gap-2 mb-1">
                    <h2 className="text-xl sm:text-2xl font-black">
                      ACTIVE STRATEGIES
                    </h2>
                    <span className="text-sm text-gray-500 font-bold">
                      ({topTraders.filter((t) => t.isCopying).length} active)
                    </span>
                  </div>

                  {selectedTrader ? (
                    // Trader detail view
                    <div>
                      {/* Back button and trader info header */}
                      <div className="mb-6">
                        <Button
                          variant="ghost"
                          onClick={() => setSelectedTrader(null)}
                          className="mb-4 font-bold hover:bg-black/10 rounded-xl"
                        >
                          <ArrowLeft className="h-5 w-5 mr-2" />
                          Back
                        </Button>

                        <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
                          <div className="flex items-center gap-4">
                            <div className="w-16 h-16 rounded-xl bg-gradient-to-br from-purple-500 to-pink-500 border-4 border-black shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] flex items-center justify-center text-2xl">
                              {topTraders.find(
                                (t) => t.id.toString() === selectedTrader
                              )?.avatar || "👤"}
                            </div>
                            <div>
                              <h3 className="text-2xl font-black">
                                {topTraders.find(
                                  (t) => t.id.toString() === selectedTrader
                                )?.name || "Trader Name"}
                              </h3>
                              <p className="text-gray-600 font-bold">
                                @tradertag
                              </p>
                            </div>
                          </div>

                          <Button className="bg-red-500 hover:bg-red-600 text-white font-bold rounded-xl border-4 border-black shadow-[4px_4px_0px_0px_rgba(0,0,0,1)]">
                            Stop Copying
                          </Button>
                        </div>

                        {/* Stats cards */}
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">
                          <div className="bg-white border-4 border-black rounded-xl p-4 shadow-[4px_4px_0px_0px_rgba(0,0,0,1)]">
                            <p className="text-sm text-gray-600 font-bold mb-1">
                              Copying Since
                            </p>
                            <p className="text-xl font-black">Jan 15, 2025</p>
                          </div>
                          <div className="bg-white border-4 border-black rounded-xl p-4 shadow-[4px_4px_0px_0px_rgba(0,0,0,1)]">
                            <p className="text-sm text-gray-600 font-bold mb-1">
                              Aggregate Performance
                            </p>
                            <p className="text-xl font-black text-green-600">
                              +127.5%
                            </p>
                          </div>
                          <button className="bg-white border-4 border-black rounded-xl p-4 shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] hover:shadow-[6px_6px_0px_0px_rgba(0,0,0,1)] transition-all text-left">
                            <p className="text-sm text-gray-600 font-bold mb-1">
                              Budget
                            </p>
                            <p className="text-xl font-black">$10,000</p>
                            <p className="text-xs text-blue-600 font-bold mt-1">
                              Click to adjust →
                            </p>
                          </button>
                        </div>
                      </div>

                      {/* Trade log section */}
                      <div className="bg-white border-4 border-black rounded-xl shadow-[8px_8px_0px_0px_rgba(0,0,0,1)] overflow-hidden">
                        {/* Tabs */}
                        <div className="border-b-4 border-black p-4 bg-white/40">
                          <TraderTabs
                            defaultValue="positions"
                            className="w-full"
                          >
                            <TraderTabsList className="bg-white/50 border-2 border-black rounded-xl p-1">
                              <TraderTabsTrigger
                                value="positions"
                                className="rounded-lg data-[state=active]:bg-black data-[state=active]:text-white font-bold"
                              >
                                Positions
                              </TraderTabsTrigger>
                              <TraderTabsTrigger
                                value="activity"
                                className="rounded-lg data-[state=active]:bg-black data-[state=active]:text-white font-bold"
                              >
                                Activity
                              </TraderTabsTrigger>
                            </TraderTabsList>
                          </TraderTabs>
                        </div>

                        {/* Filters */}
                        <div className="p-4 border-b-4 border-black flex flex-wrap gap-3 items-center">
                          <Button
                            variant="outline"
                            className="rounded-xl border-2 border-black font-bold bg-white shadow-[2px_2px_0px_0px_rgba(0,0,0,1)]"
                          >
                            Active Trades
                          </Button>
                          <Button
                            variant="ghost"
                            className="rounded-xl font-bold hover:bg-black/10"
                          >
                            Closed
                          </Button>
                          <Input
                            placeholder="Search positions"
                            className="flex-1 min-w-[200px] rounded-xl border-2 border-black font-bold"
                          />
                          <Button
                            variant="outline"
                            className="rounded-xl border-2 border-black font-bold bg-white shadow-[2px_2px_0px_0px_rgba(0,0,0,1)]"
                          >
                            Profit/Loss
                          </Button>
                        </div>

                        {/* Table header */}
                        <div className="grid grid-cols-12 gap-4 p-4 border-b-2 border-black bg-gray-50 text-xs font-bold text-gray-600">
                          <div className="col-span-1">RESULT</div>
                          <div className="col-span-5">MARKET</div>
                          <div className="col-span-3 text-right">TOTAL BET</div>
                          <div className="col-span-3 text-right">
                            AMOUNT WON
                          </div>
                        </div>

                        {/* Trade rows */}
                        <div className="divide-y-2 divide-black">
                          {trades.map((trade) => (
                            <div
                              key={trade.id}
                              className="grid grid-cols-12 gap-4 p-4 hover:bg-gray-50 transition-colors items-center"
                            >
                              <div className="col-span-1">
                                <div className="flex items-center gap-2">
                                  <CheckCircle2 className="h-5 w-5 text-green-600" />
                                  <span className="text-sm font-bold text-green-600 hidden lg:inline">
                                    Won
                                  </span>
                                </div>
                              </div>
                              <div className="col-span-5">
                                <div className="flex items-center gap-3">
                                  <div className="w-10 h-10 rounded-lg bg-gray-200 border-2 border-black flex items-center justify-center text-xl">
                                    {trade.icon}
                                  </div>
                                  <div>
                                    <p className="font-bold">{trade.market}</p>
                                    <p className="text-sm text-gray-600">
                                      {trade.details}
                                    </p>
                                  </div>
                                </div>
                              </div>
                              <div className="col-span-3 text-right">
                                <p className="font-bold">{trade.totalBet}</p>
                              </div>
                              <div className="col-span-3 text-right">
                                <p className="font-bold">{trade.amountWon}</p>
                                <p className="text-sm text-green-600 font-bold">
                                  {trade.profit}
                                </p>
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    </div>
                  ) : (
                    // Strategy cards grid
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                      <SocialMediaCard
                        platform="Chopper"
                        username="@0x7fB7Ad0d194D7123e711e7db6C9D418fAc14E33d"
                        icon={<Instagram className="h-6 w-6" />}
                        traderAvatar="🏆"
                        color="bg-gradient-to-br from-purple-500 to-pink-500"
                        onSelect={() => setSelectedTrader("trader-1")}
                      />
                      <SocialMediaCard
                        platform="WhaleKing"
                        username="@0x8fC8B1d2e194E8234f822f8eb7D0E529gBd25F44e"
                        icon={<Twitter className="h-6 w-6" />}
                        traderAvatar="🐋"
                        color="bg-blue-400"
                        onSelect={() => setSelectedTrader("trader-2")}
                      />
                      <SocialMediaCard
                        platform="DiamondHands"
                        username="@0x9gD9C2f3f295F9345g933g9fc8E1F640hCe36G55f"
                        icon={<Linkedin className="h-6 w-6" />}
                        traderAvatar="💎"
                        color="bg-blue-600"
                        onSelect={() => setSelectedTrader("trader-3")}
                      />

                      <div className="h-full min-h-[200px] border-4 border-dashed border-black rounded-xl flex items-center justify-center bg-white/50 hover:bg-white/70 transition-colors">
                        <Button className="font-bold text-lg rounded-xl border-2 border-black shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] bg-white hover:bg-gray-50 text-black">
                          <Plus className="h-5 w-5 mr-2" />
                          Add Strategy
                        </Button>
                      </div>
                    </div>
                  )}
                </div>

                {!selectedTrader && (
                  <>
                    <div className="mb-10">
                      <h2 className="text-xl sm:text-2xl font-black mb-4">
                        PORTFOLIO PERFORMANCE
                      </h2>
                      <div className="bg-white border-4 border-black rounded-xl shadow-[8px_8px_0px_0px_rgba(0,0,0,1)] p-6">
                        <div className="h-[300px] flex items-center justify-center text-gray-400">
                          <div className="text-center">
                            <div className="text-6xl mb-4">📈</div>
                            <p className="font-bold text-lg">
                              Portfolio graph coming soon
                            </p>
                            <p className="text-sm mt-2">
                              Track your performance over time
                            </p>
                          </div>
                        </div>
                      </div>
                    </div>
                  </>
                )}
              </>
            )}
          </div>
        </div>
      </div>

      {/* Copy Trading Modal */}
      {selectedTraderForCopy && (
        <CopyTradingModal
          traderAddress={selectedTraderForCopy.address}
          traderName={
            selectedTraderForCopy.name || selectedTraderForCopy.username
          }
          isOpen={showCopyModal}
          onClose={() => {
            setShowCopyModal(false);
            setSelectedTraderForCopy(null);
          }}
        />
      )}

      {/* Manual Trader Modal */}
      <ManualTraderModal
        isOpen={showManualTraderModal}
        onClose={() => setShowManualTraderModal(false)}
        onTraderValidated={handleManualTraderValidated}
      />
    </div>
  );
}
