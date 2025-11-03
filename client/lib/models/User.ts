import mongoose, { Schema, Document, Model } from "mongoose";

export interface IUser extends Document {
  _id: string;
  privyId: string;
  email: string; // Required - no user without email
  walletAddress?: string;
  walletType?: "ethereum" | "solana";
  polyMarket: {
    privateKey?: string;
    publicKey?: string;
    address?: string;
    safeAddress?: string;
  };
  displayName?: string;
  profilePicture?: string;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const UserSchema = new Schema<IUser>(
  {
    privyId: {
      type: String,
      required: true,
      unique: true,
      index: true,
    },
    email: {
      type: String,
      required: true,
      index: true,
    },
    walletAddress: {
      type: String,
      sparse: true,
      index: true,
    },
    walletType: {
      type: String,
      enum: ["ethereum", "solana"],
      default: "ethereum",
    },
    polyMarket: {
      privateKey: { type: String, select: false },
      publicKey: String,
      address: { type: String, index: true },
      safeAddress: String,
    },
    displayName: String,
    profilePicture: String,
    isActive: {
      type: Boolean,
      default: true,
    },
  },
  {
    timestamps: true,
    collection: "users",
  }
);

// Indexes for better performance
UserSchema.index({ privyId: 1 });
UserSchema.index({ email: 1 });
UserSchema.index({ walletAddress: 1 });
UserSchema.index({ createdAt: -1 });

export const User: Model<IUser> =
  mongoose.models.User || mongoose.model<IUser>("User", UserSchema);

// Connection function
export async function connectToDatabase() {
  if (mongoose.connections[0].readyState) {
    return;
  }

  try {
    await mongoose.connect(process.env.MONGODB_URI!);
    console.log("Connected to MongoDB");
  } catch (error) {
    console.error("MongoDB connection error:", error);
    throw error;
  }
}
