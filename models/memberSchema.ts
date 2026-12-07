import mongoose from "mongoose";
import { MEMBER_PLANS } from "@/lib/gym";

const memberSchema = new mongoose.Schema(
  {
    memberId: { type: String, required: true, unique: true, trim: true, uppercase: true },
    name: { type: String, required: true, trim: true },
    plan: { type: String, enum: [...MEMBER_PLANS], required: true },
    expiresAt: { type: Date, required: true },
  },
  { timestamps: true },
);

const memberModel = mongoose.models.members || mongoose.model("members", memberSchema);

export default memberModel;