import mongoose, { Schema, Document, Model, model } from "mongoose";

export interface IUser extends Document {
  _id: string;
  privyId: string;
  email: string; // Required - no user without email
  walletAddress?: string;
  walletType?: "ethereum" | "solana";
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

export const User = model<IUser>("User", UserSchema);
