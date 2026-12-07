import mongoose from "mongoose";

const attendanceSchema = new mongoose.Schema(
  {
    memberId: { type: String, required: true },
    memberName: { type: String, required: true },
    checkIn: { type: Date, default: Date.now },
    checkOut: { type: Date, default: null },
    result: { type: String, enum: ["Approved", "Denied"], required: true },
  },
  { timestamps: true },
);

attendanceSchema.index({ checkIn: -1 });

const attendanceModel = mongoose.models.attendance || mongoose.model("attendance", attendanceSchema);

export default attendanceModel;