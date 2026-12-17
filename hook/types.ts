export type RegisterPayload = {
  firstName: string;
  lastName: string;
  email: string;
  password: string;
  phone: string;
  role: "admin" | "receptionist" | "instructor";
  specialization?: string;
  shift?: "morning" | "afternoon" | "evening";
  bio?: string;
  avatar?: string;
};

export type SessionStatus = "Confirmed" | "Pending" | "Completed" | "Declined";
export type InstructorStatus = "Available" | "Currently Training" | "On Break" | "Unavailable" | "Off Duty";
export type ShiftLabel = "Morning" | "Afternoon" | "Evening";
export type StaffRole = "receptionist" | "instructor";
export type MemberPlan = "monthly" | "pack" | "personal";

export type SessionRecord = {
  id: string;
  activity: string;
  memberId: string;
  memberName: string;
  instructorName: string;
  date: string;
  time: string;
  status: SessionStatus;
};
export type Receptionist = { id: string; name: string; shift: ShiftLabel; status: "Active" | "Inactive" };
export type Member = {
  id: string;
  name: string;
  plan: MemberPlan;
  expiresAt: string;
  status: "Active" | "Expired";
};
export type Instructor = {
  id: string;
  name: string;
  specialties: string;
  status: InstructorStatus;
  isActive: boolean;
  assignedMembersCount: number;
  openSlots: string[];
};
export type AttendanceRecord = {
  id: string;
  memberName: string;
  memberId: string;
  checkIn: string;
  checkOut: string;
  result: "Approved" | "Denied";
};

export type DashboardStats = {
  adminName: string;
  today: string;
  todayLabel: string;
  totalMembers: number;
  activeMembers: number;
  expiredMembers: number;
  onFloor: number;
  checkInsToday: number;
  deniedScans: number;
  instructorsCount: number;
  sessionsToday: number;
  distribution: { label: string; percent: number }[];
};

export type AddStaffInput = {
  name: string;
  email: string;
  phone: string;
  password: string;
  role: StaffRole;
  shift: ShiftLabel;
  specialization: string;
};

export type AddMemberInput = {
  name: string;
  plan: MemberPlan;
  expiresAt: string;
};

export type AssignSessionInput = {
  memberId: string;
  activity: string;
  date: string;
  time: string;
  instructorId: string;
  status: "Confirmed" | "Pending";
};

export type GateMember = {
  id: string;
  name: string;
  plan: MemberPlan;
  expiresAt: string;
  status: "Active" | "Expired";
};

export type GateAttendance = {
  id: string;
  memberName: string;
  memberId: string;
  checkIn: string;
  checkOut: string | null;
  result: "Approved" | "Denied";
};

export type InstructorProfile = {
  id: string;
  staffId: string;
  name: string;
  email: string;
  phone: string;
  specialization: string;
  bio: string;
  status: InstructorStatus;
};

export type InstructorSession = {
  id: string;
  activity: string;
  memberId: string;
  memberName: string;
  date: string;
  time: string;
  status: SessionStatus;
};

export type AssignedMember = {
  id: string;
  name: string;
  plan: MemberPlan;
  expiresAt: string;
  status: "Active" | "Expired";
  sessionsTotal: number;
  sessionsCompleted: number;
  nextSession: { date: string; time: string } | null;
};

export type ApiResult<T> = ({ success: true; message: string } & T) | { success: false; message: string };