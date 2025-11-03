# Authentication & User State Management System

This document describes the comprehensive authentication and user state management system implemented for the Polymarket Bot application.

## 🏗️ Architecture Overview

The authentication system integrates **Privy** (for wallet/social login) with **MongoDB** (for user data storage) and provides a complete state management solution using React Context and custom hooks.

## 📁 File Structure

```
lib/
├── auth/
│   ├── AuthProvider.tsx    # React Context for auth state
│   ├── auth.ts            # Core auth utilities & JWT handling
│   ├── api-helpers.ts     # API authentication helpers
│   └── hooks.ts           # Custom hooks for auth features
├── database/
│   └── mongodb.ts         # MongoDB connection setup
├── models/
│   └── User.ts            # User schema & database operations
└── api/
    └── client.ts          # Client-side API wrapper

app/api/auth/
├── register/route.ts       # User registration endpoint
├── verify/route.ts         # Token verification endpoint
└── profile/route.ts        # Profile update endpoint

middleware.ts               # Route protection middleware
```

## 🔐 Authentication Flow

### 1. User Login Process

```mermaid
graph TD
    A[User clicks Login] --> B[Privy Authentication]
    B --> C{Authentication Success?}
    C -->|Yes| D[Extract User Data]
    C -->|No| E[Show Error]
    D --> F[Call /api/auth/register]
    F --> G[Create/Update User in MongoDB]
    G --> H[Generate JWT Token]
    H --> I[Store Token & User Data]
    I --> J[User Authenticated]
```

### 2. API Request Flow

```mermaid
graph TD
    A[Client makes API request] --> B[Add Authorization header]
    B --> C[Middleware checks token]
    C --> D{Token Valid?}
    D -->|Yes| E[Add user info to headers]
    D -->|No| F[Return 401 Unauthorized]
    E --> G[API route processes request]
    G --> H[Return response]
```

## 🛠️ Core Components

### AuthProvider

The main React Context provider that manages authentication state:

```typescript
interface AuthContextType {
  user: AuthUser | null;
  token: string | null;
  isLoading: boolean;
  isAuthenticated: boolean;
  login: (privyUser: any) => Promise<void>;
  logout: () => void;
  updateUser: (updates: Partial<AuthUser>) => Promise<void>;
  refreshUser: () => Promise<void>;
}
```

### User Schema

MongoDB schema for storing user data:

```typescript
interface IUser {
  privyId: string; // Unique Privy identifier
  email?: string; // User's email
  walletAddress?: string; // Connected wallet address
  walletType?: "ethereum" | "solana";
  displayName?: string; // User's display name
  profilePicture?: string; // Profile picture URL

  // Polymarket specific
  polymarketCredentials?: {
    l2ApiKey?: string; // Encrypted L2 API key
    l2Secret?: string; // Encrypted L2 secret
    l2Passphrase?: string; // Encrypted L2 passphrase
    funderAddress?: string; // Polymarket funder address
    isSetup: boolean; // Whether Polymarket is configured
  };

  // Copy trading settings
  copyTradingSettings?: {
    isEnabled: boolean;
    defaultBudget: number;
    maxTraders: number;
    riskLevel: "low" | "medium" | "high";
  };

  // User preferences
  preferences?: {
    theme: "light" | "dark";
    notifications: boolean;
    emailUpdates: boolean;
  };
}
```

## 🎯 Usage Examples

### Using Authentication Hooks

```typescript
import { useAuth, useUser, usePolymarketSetup } from "@/lib/auth/hooks";

function MyComponent() {
  const { user, isLoading, isAuthenticated } = useUser();
  const { isPolymarketSetup, updatePolymarketCredentials } =
    usePolymarketSetup();

  if (isLoading) return <div>Loading...</div>;
  if (!isAuthenticated) return <div>Please login</div>;

  return (
    <div>
      <h1>Welcome, {user?.displayName}!</h1>
      <p>Polymarket Setup: {isPolymarketSetup ? "Complete" : "Pending"}</p>
    </div>
  );
}
```

### Making Authenticated API Calls

```typescript
import { useAuthenticatedAPI } from "@/lib/api/client";

function TradingComponent() {
  const api = useAuthenticatedAPI();

  const handleCheckAccount = async () => {
    try {
      const result = await api.checkAccount(user.walletAddress);
      console.log("Account status:", result);
    } catch (error) {
      console.error("Error:", error);
    }
  };

  return <button onClick={handleCheckAccount}>Check Account</button>;
}
```

### Updating User Profile

```typescript
import { useAuthActions } from "@/lib/auth/hooks";

function ProfileSettings() {
  const { updateUser } = useAuthActions();

  const handleUpdateProfile = async () => {
    await updateUser({
      displayName: "New Name",
      preferences: {
        theme: "dark",
        notifications: true,
      },
    });
  };

  return <button onClick={handleUpdateProfile}>Update Profile</button>;
}
```

## 🔒 Security Features

### JWT Token Management

- Tokens expire after 7 days
- Automatic token refresh on API calls
- Secure token storage in localStorage
- Token validation on every protected route

### API Protection

- Middleware automatically protects `/api/*` routes
- User authentication required for sensitive operations
- User ID and Privy ID added to request headers
- Graceful error handling for unauthorized requests

### Data Encryption

- Polymarket credentials stored encrypted in database
- Sensitive data never returned to client
- Secure credential derivation process

## 🚀 Environment Setup

### Required Environment Variables

```env
# MongoDB Configuration
MONGODB_URI=mongodb://localhost:27017/polymarket-bot
MONGODB_DATABASE=polymarket-bot

# JWT Secret (change in production!)
JWT_SECRET=your-super-secret-jwt-key-change-this-in-production

# Privy Configuration
NEXT_PUBLIC_PRIVY_APP_ID=your-privy-app-id

# WalletConnect Configuration
NEXT_PUBLIC_WALLETCONNECT_PROJECT_ID=your-walletconnect-project-id
```

### Database Setup

1. **Install MongoDB** (local or cloud)
2. **Create database** with the name specified in `MONGODB_DATABASE`
3. **Run the application** - user schema will be created automatically

## 📊 API Endpoints

### Authentication Endpoints

| Method | Endpoint             | Description                          |
| ------ | -------------------- | ------------------------------------ |
| POST   | `/api/auth/register` | Register/update user with Privy data |
| GET    | `/api/auth/verify`   | Verify JWT token and get user data   |
| PUT    | `/api/auth/profile`  | Update user profile and settings     |

### Protected Endpoints

All Polymarket API endpoints now require authentication:

| Method | Endpoint                           | Description                     |
| ------ | ---------------------------------- | ------------------------------- |
| GET    | `/api/polymarket/check-account`    | Check Polymarket account status |
| POST   | `/api/polymarket/keys`             | Derive L2 API credentials       |
| GET    | `/api/polymarket/keys`             | Check L2 credentials status     |
| GET    | `/api/polymarket/leaderboard`      | Get trader leaderboard          |
| POST   | `/api/polymarket/copy-trade/start` | Start copy trading              |
| POST   | `/api/polymarket/copy-trade/stop`  | Stop copy trading               |

## 🔄 State Management Flow

### User State Updates

1. **Login**: User data fetched and stored in context
2. **Profile Updates**: Changes saved to database and context updated
3. **Polymarket Setup**: Credentials stored securely, setup status updated
4. **Logout**: All state cleared, token removed

### Persistence

- User authentication state persists across browser sessions
- Token automatically refreshed on app startup
- User preferences and settings maintained in database

## 🧪 Testing the System

### 1. Test User Registration

```typescript
// This happens automatically when user logs in with Privy
const { login } = useAuthActions();
await login(privyUser);
```

### 2. Test API Authentication

```typescript
const api = useAuthenticatedAPI();
const result = await api.getKeysStatus();
console.log("Keys status:", result);
```

### 3. Test Profile Updates

```typescript
const { updateUser } = useAuthActions();
await updateUser({
  copyTradingSettings: {
    isEnabled: true,
    defaultBudget: 200,
  },
});
```

## 🚨 Error Handling

The system includes comprehensive error handling:

- **Authentication Errors**: Automatic logout on token expiration
- **API Errors**: Graceful error messages and fallbacks
- **Network Errors**: Retry logic and user-friendly messages
- **Validation Errors**: Clear error messages for invalid data

## 🔧 Troubleshooting

### Common Issues

1. **"User not found" errors**

   - Check MongoDB connection
   - Verify user exists in database
   - Check Privy ID matching

2. **Token validation failures**

   - Verify JWT_SECRET is set correctly
   - Check token expiration
   - Ensure proper token format

3. **API authentication failures**
   - Check middleware configuration
   - Verify Authorization header format
   - Ensure user is properly authenticated

### Debug Mode

Enable debug logging by setting `NODE_ENV=development` to see detailed authentication flow logs.

## 📈 Performance Considerations

- **Token Caching**: Tokens cached in memory and localStorage
- **Database Indexing**: Optimized indexes on frequently queried fields
- **API Batching**: Multiple API calls can be batched efficiently
- **Lazy Loading**: User data loaded only when needed

This authentication system provides a robust, secure, and scalable foundation for the Polymarket Bot application, ensuring proper user management and API security throughout the platform.
