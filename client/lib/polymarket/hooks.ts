"use client";

import { useState, useEffect, useCallback } from "react";
import axios from "axios";
import type { TraderProfile, PolymarketTrade } from "./types";
import type { LeaderboardEntry } from "./leaderboard";
import {
  positionTracker,
  type Position,
  type PositionSummary,
} from "./position-tracker";
import { pnlCalculator, type TradeWithPnl } from "./pnl-calculator";

/**
 * Hook to fetch and manage trader profile data
 */
export function useTraderProfile(traderAddress: string | null) {
  const [profile, setProfile] = useState<TraderProfile | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchProfile = useCallback(async () => {
    if (!traderAddress) return;

    setLoading(true);
    setError(null);

    try {
      const response = await axios.get<TraderProfile>(
        `/api/polymarket/trader/${traderAddress}`
      );
      setProfile(response.data);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to fetch trader profile"
      );
      console.error("Error fetching trader profile:", err);
    } finally {
      setLoading(false);
    }
  }, [traderAddress]);

  useEffect(() => {
    fetchProfile();
  }, [fetchProfile]);

  return { profile, loading, error, refetch: fetchProfile };
}

/**
 * Hook to fetch trader's trades
 */
export function useTraderTrades(
  traderAddress: string | null,
  limit: number = 50
) {
  const [trades, setTrades] = useState<PolymarketTrade[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchTrades = useCallback(async () => {
    if (!traderAddress) return;

    setLoading(true);
    setError(null);

    try {
      const response = await axios.get<PolymarketTrade[]>(
        `/api/polymarket/trades/${traderAddress}`,
        { params: { limit } }
      );
      setTrades(response.data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to fetch trades");
      console.error("Error fetching trades:", err);
    } finally {
      setLoading(false);
    }
  }, [traderAddress, limit]);

  useEffect(() => {
    fetchTrades();
  }, [fetchTrades]);

  return { trades, loading, error, refetch: fetchTrades };
}

/**
 * Hook to manage copy trading
 */
export function useCopyTrading() {
  const [isStarting, setIsStarting] = useState(false);
  const [isStopping, setIsStopping] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const startCopyTrading = useCallback(
    async (
      traderAddress: string,
      userAddress: string,
      budget: number,
      copyRatio?: number
    ) => {
      setIsStarting(true);
      setError(null);

      try {
        const response = await axios.post("/api/polymarket/copy-trade/start", {
          traderAddress,
          userAddress,
          budget,
          copyRatio,
        });

        return response.data;
      } catch (err) {
        const errorMessage =
          err instanceof Error ? err.message : "Failed to start copy trading";
        setError(errorMessage);
        console.error("Error starting copy trading:", err);
        throw err;
      } finally {
        setIsStarting(false);
      }
    },
    []
  );

  const stopCopyTrading = useCallback(
    async (traderAddress: string, userAddress: string) => {
      setIsStopping(true);
      setError(null);

      try {
        const response = await axios.post("/api/polymarket/copy-trade/stop", {
          traderAddress,
          userAddress,
        });

        return response.data;
      } catch (err) {
        const errorMessage =
          err instanceof Error ? err.message : "Failed to stop copy trading";
        setError(errorMessage);
        console.error("Error stopping copy trading:", err);
        throw err;
      } finally {
        setIsStopping(false);
      }
    },
    []
  );

  return {
    startCopyTrading,
    stopCopyTrading,
    isStarting,
    isStopping,
    error,
  };
}

/**
 * Hook to poll for new trades in real-time
 */
export function useRealtimeTrades(
  traderAddress: string | null,
  intervalMs: number = 1000
) {
  const [trades, setTrades] = useState<PolymarketTrade[]>([]);
  const [lastUpdate, setLastUpdate] = useState<number>(Date.now());

  useEffect(() => {
    if (!traderAddress) return;

    const fetchTrades = async () => {
      try {
        const response = await axios.get<PolymarketTrade[]>(
          `/api/polymarket/trades/${traderAddress}`,
          { params: { limit: 10 } }
        );
        setTrades(response.data);
        setLastUpdate(Date.now());
      } catch (err) {
        console.error("Error fetching real-time trades:", err);
      }
    };

    // Initial fetch
    fetchTrades();

    // Set up polling
    const interval = setInterval(fetchTrades, intervalMs);

    return () => clearInterval(interval);
  }, [traderAddress, intervalMs]);

  return { trades, lastUpdate };
}

/**
 * Hook to fetch Polymarket leaderboard (real data from API aggregation)
 */
export function useLeaderboard(
  limit: number = 50,
  sortBy: "volume" | "pnl" | "winRate" | "trades" = "pnl",
  timePeriod: "today" | "weekly" | "monthly" | "all" = "monthly",
  forceRefresh: boolean = false
) {
  const [leaderboard, setLeaderboard] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchLeaderboard = useCallback(async () => {
    setLoading(true);
    setError(null);

    try {
      const response = await axios.get("/api/polymarket/leaderboard", {
        params: { limit, sortBy, period: timePeriod, refresh: forceRefresh },
      });

      console.log("Leaderboard response:", response.data);
      if (response.data.success) {
        setLeaderboard(response.data.data);
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to fetch leaderboard"
      );
      console.error("Error fetching leaderboard:", err);
    } finally {
      setLoading(false);
    }
  }, [limit, sortBy, timePeriod, forceRefresh]);

  useEffect(() => {
    fetchLeaderboard();
  }, [fetchLeaderboard]);

  return { leaderboard, loading, error, refetch: fetchLeaderboard };
}

/**
 * Hook to fetch trades with P&L information
 */
export function useTradesWithPnl(
  traderAddress: string | null,
  userAddress: string | null,
  limit: number = 50
) {
  const [trades, setTrades] = useState<TradeWithPnl[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchTrades = useCallback(async () => {
    if (!traderAddress || !userAddress) return;

    setLoading(true);
    setError(null);

    try {
      // Fetch raw trades
      const response = await axios.get<PolymarketTrade[]>(
        `/api/polymarket/trades/${traderAddress}`,
        { params: { limit } }
      );

      // Enrich with P&L
      const tradesWithPnl = await pnlCalculator.enrichTradesWithPnl(
        response.data,
        userAddress
      );

      setTrades(tradesWithPnl);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to fetch trades");
      console.error("Error fetching trades with P&L:", err);
    } finally {
      setLoading(false);
    }
  }, [traderAddress, userAddress, limit]);

  useEffect(() => {
    fetchTrades();
  }, [fetchTrades]);

  return { trades, loading, error, refetch: fetchTrades };
}

/**
 * Hook to manage user positions
 */
export function usePositions(userAddress: string | null) {
  const [positions, setPositions] = useState<Position[]>([]);
  const [summary, setSummary] = useState<PositionSummary | null>(null);
  const [loading, setLoading] = useState(false);

  const refreshPositions = useCallback(async () => {
    if (!userAddress) return;

    setLoading(true);

    try {
      // Update position prices
      await pnlCalculator.updateAllPositionPrices(userAddress);

      // Get updated positions
      const updatedPositions = positionTracker.getPositions(userAddress);
      const updatedSummary = positionTracker.getPositionSummary(userAddress);

      setPositions(updatedPositions);
      setSummary(updatedSummary);
    } catch (error) {
      console.error("Error refreshing positions:", error);
    } finally {
      setLoading(false);
    }
  }, [userAddress]);

  useEffect(() => {
    refreshPositions();
  }, [refreshPositions]);

  return { positions, summary, loading, refresh: refreshPositions };
}

/**
 * Hook to build positions from trade history
 */
export function useBuildPositions(
  userAddress: string | null,
  traderAddress: string | null
) {
  const [building, setBuilding] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const buildPositions = useCallback(async () => {
    if (!userAddress || !traderAddress) return;

    setBuilding(true);
    setError(null);

    try {
      // Fetch all trades
      const response = await axios.get<PolymarketTrade[]>(
        `/api/polymarket/trades/${traderAddress}`,
        { params: { limit: 1000 } }
      );

      // Build positions from trades
      positionTracker.buildPositionsFromTrades(userAddress, response.data);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to build positions"
      );
      console.error("Error building positions:", err);
    } finally {
      setBuilding(false);
    }
  }, [userAddress, traderAddress]);

  return { buildPositions, building, error };
}

/**
 * Hook to calculate total P&L
 */
export function useTotalPnl(
  traderAddress: string | null,
  userAddress: string | null
) {
  const [pnlData, setPnlData] = useState<{
    totalPnl: number;
    unrealizedPnl: number;
    realizedPnl: number;
    totalInvested: number;
    roi: number;
  } | null>(null);
  const [loading, setLoading] = useState(false);

  const calculatePnl = useCallback(async () => {
    if (!traderAddress || !userAddress) return;

    setLoading(true);

    try {
      // Fetch trades
      const response = await axios.get<PolymarketTrade[]>(
        `/api/polymarket/trades/${traderAddress}`,
        { params: { limit: 1000 } }
      );

      // Calculate P&L
      const pnl = await pnlCalculator.calculateTotalPnl(
        response.data,
        userAddress
      );
      setPnlData(pnl);
    } catch (error) {
      console.error("Error calculating P&L:", error);
    } finally {
      setLoading(false);
    }
  }, [traderAddress, userAddress]);

  useEffect(() => {
    calculatePnl();
  }, [calculatePnl]);

  return { pnlData, loading, refresh: calculatePnl };
}
