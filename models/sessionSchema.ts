import mongoose from "mongoose";
import { ACTIVITIES, SESSION_STATUSES, TIME_SLOTS } from "@/lib/gym";

const sessionSchema = new mongoose.Schema(
  {
    activity: { type: String, enum: [...ACTIVITIES], required: true },
    memberId: { type: String, required: true },
    memberName: { type: String, required: true },
    instructorId: { type: mongoose.Schema.Types.ObjectId, ref: "users", required: true },
    instructorName: { type: String, required: true },
    date: { type: String, required: true }, // YYYY-MM-DD
    time: { type: String, enum: [...TIME_SLOTS], required: true },
    status: { type: String, enum: [...SESSION_STATUSES], default: "Confirmed" },
  },
  { timestamps: true },
);

sessionSchema.index({ instructorId: 1, date: 1, time: 1 });

const sessionModel = mongoose.models.sessions || mongoose.model("sessions", sessionSchema);

export default sessionModel;