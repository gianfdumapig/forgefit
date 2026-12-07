import mongoose from "mongoose";
import { INSTRUCTOR_STATUSES } from "@/lib/gym";

const userSchema = new mongoose.Schema(
  {
    firstName: {
      type: String,
      required: [true, "First name is required"],
      trim: true,
    },
    lastName: {
      type: String,
      required: [true, "Last name is required"],
      trim: true,
    },
    email: {
      type: String,
      required: [true, "Email is required"],
      unique: true,
      lowercase: true,
      trim: true,
      match: [/^\S+@\S+\.\S+$/, "Please provide a valid email"],
    },
    password: {
      type: String,
      required: [true, "Password is required"],
      minlength: [8, "Password must be at least 8 characters"],
      select: true,
    },
    phone: {
      type: String,
      required: [true, "Phone number is required"],
      trim: true,
    },

    role: {
      type: String,
      enum: ["admin", "receptionist", "instructor"],
      required: [true, "Role is required"],
      default: "receptionist",
    },

    isActive: {
      type: Boolean,
      default: true,
    },
    lastLogin: {
      type: Date,
    },

    avatar: {
      type: String,
      default: "",
    },

    specialization: {
      type: String,
      trim: true,
      required: [
        function (this: any) {
          return this.role === "instructor";
        },
        "Specialization is required for instructors",
      ],
    },
    bio: {
      type: String,
      trim: true,
      maxlength: 500,
    },
    status: {
      type: String,
      enum: [...INSTRUCTOR_STATUSES],
      default: "Available",
    },

    shift: {
      type: String,
      enum: ["morning", "afternoon", "evening"],
      required: [
        function (this: any) {
          return this.role === "receptionist";
        },
        "Shift is required for receptionists",
      ],
    },
  },
  { timestamps: true },
);

const userModel = mongoose.models.users || mongoose.model("users", userSchema);

export default userModel;
