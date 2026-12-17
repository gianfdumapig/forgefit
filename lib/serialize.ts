import { formatTime, TIMEZONE } from "@/lib/gym";

const cap = (s = "") => s.charAt(0).toUpperCase() + s.slice(1);

export const serializeSession = (s: any) => ({
  id: String(s._id),
  activity: s.activity,
  memberId: s.memberId,
  memberName: s.memberName,
  instructorName: s.instructorName,
  date: s.date,
  time: s.time,
  status: s.status,
});

export const serializeAttendance = (a: any) => ({
  id: String(a._id),
  memberName: a.memberName,
  memberId: a.memberId,
  checkIn: formatTime(a.checkIn),
  checkOut: a.checkOut ? formatTime(a.checkOut) : "On floor",
  result: a.result,
});

export const serializeMember = (m: any) => ({
  id: m.memberId,
  name: m.name,
  plan: m.plan,
  expiresAt: new Date(m.expiresAt).toLocaleDateString("en-CA", { timeZone: TIMEZONE }),
  status: new Date(m.expiresAt) >= new Date() ? "Active" : "Expired",
});

export const serializeReceptionist = (u: any) => ({
  id: String(u._id),
  name: `${u.firstName} ${u.lastName}`,
  shift: cap(u.shift),
  status: u.isActive ? "Active" : "Inactive",
});

export const serializeGateMember = (m: any) => ({
  id: m.memberId,
  name: m.name,
  plan: m.plan,
  expiresAt: new Date(m.expiresAt).toISOString(),
  status: new Date(m.expiresAt) >= new Date() ? "Active" : "Expired",
});

export const serializeGateAttendance = (a: any) => ({
  id: String(a._id),
  memberName: a.memberName,
  memberId: a.memberId,
  checkIn: new Date(a.checkIn).toISOString(),
  checkOut: a.checkOut ? new Date(a.checkOut).toISOString() : null,
  result: a.result,
});