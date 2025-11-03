// Featured Polymarket traders for the dashboard
// These are example addresses - replace with real top traders from Polymarket

export const FEATURED_TRADERS = [
  {
    id: "trader-1",
    address: "0x56813812fc837eedb614d8c231787f83a865e113", // Real Polymarket trader
    name: "Chopper",
    avatar: "🏆",
    displayName: "Chopper",
  },
  {
    id: "trader-2",
    address: "0x0000000000000000000000000000000000000002", // Replace with real address
    name: "WhaleKing",
    avatar: "🐋",
    displayName: "WhaleKing",
  },
  {
    id: "trader-3",
    address: "0x0000000000000000000000000000000000000003", // Replace with real address
    name: "DiamondHands",
    avatar: "💎",
    displayName: "DiamondHands",
  },
  {
    id: "trader-4",
    address: "0x0000000000000000000000000000000000000004", // Replace with real address
    name: "kch123",
    avatar: "💎",
    displayName: "kch123",
  },
  {
    id: "trader-5",
    address: "0x0000000000000000000000000000000000000005", // Replace with real address
    name: "XiXi95",
    avatar: "🚀",
    displayName: "XiXi95",
  },
];

// Helper function to get trader by ID
export function getTraderById(id: string) {
  return FEATURED_TRADERS.find((t) => t.id === id);
}

// Helper function to get trader by address
export function getTraderByAddress(address: string) {
  return FEATURED_TRADERS.find((t) => t.address.toLowerCase() === address.toLowerCase());
}

