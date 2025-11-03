"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";

export default function TestLeaderboard() {
  const [loading, setLoading] = useState(false);
  const [data, setData] = useState<any>(null);
  const [error, setError] = useState<string | null>(null);

  const testLeaderboardAPI = async () => {
    setLoading(true);
    setError(null);
    setData(null);

    try {
      const response = await fetch("/api/polymarket/leaderboard?limit=10");
      const json = await response.json();
      
      if (!response.ok) {
        setError(`API Error: ${JSON.stringify(json)}`);
      } else {
        setData(json);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unknown error");
    } finally {
      setLoading(false);
    }
  };

  const testDirectAPI = async () => {
    setLoading(true);
    setError(null);
    setData(null);

    try {
      // Test direct Polymarket API
      const response = await fetch("https://data-api.polymarket.com/leaderboard?limit=10");
      const json = await response.json();
      
      if (!response.ok) {
        setError(`Direct API Error: ${JSON.stringify(json)}`);
      } else {
        setData(json);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unknown error");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-purple-50 via-pink-50 to-blue-50 p-8">
      <div className="max-w-4xl mx-auto">
        <h1 className="text-4xl font-black mb-8">Test Polymarket Leaderboard API</h1>

        <div className="flex gap-4 mb-8">
          <Button
            onClick={testLeaderboardAPI}
            disabled={loading}
            className="bg-black text-white font-bold rounded-xl border-2 border-black shadow-[4px_4px_0px_0px_rgba(0,0,0,1)]"
          >
            {loading ? "Loading..." : "Test Our API Route"}
          </Button>

          <Button
            onClick={testDirectAPI}
            disabled={loading}
            className="bg-purple-500 text-white font-bold rounded-xl border-2 border-black shadow-[4px_4px_0px_0px_rgba(0,0,0,1)]"
          >
            {loading ? "Loading..." : "Test Direct Polymarket API"}
          </Button>
        </div>

        {error && (
          <div className="bg-red-100 border-4 border-red-500 rounded-xl p-6 mb-8">
            <h2 className="text-xl font-black text-red-700 mb-2">Error</h2>
            <pre className="text-sm text-red-600 whitespace-pre-wrap">{error}</pre>
          </div>
        )}

        {data && (
          <div className="bg-white border-4 border-black rounded-xl p-6 shadow-[8px_8px_0px_0px_rgba(0,0,0,1)]">
            <h2 className="text-xl font-black mb-4">Response Data</h2>
            <pre className="text-xs bg-gray-100 p-4 rounded-lg overflow-auto max-h-[600px]">
              {JSON.stringify(data, null, 2)}
            </pre>
          </div>
        )}
      </div>
    </div>
  );
}

