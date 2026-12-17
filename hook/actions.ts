import type {
  AddMemberInput,
  AddStaffInput,
  ApiResult,
  AssignedMember,
  AssignSessionInput,
  AttendanceRecord,
  DashboardStats,
  GateAttendance,
  GateMember,
  Instructor,
  InstructorProfile,
  InstructorSession,
  InstructorStatus,
  Member,
  Receptionist,
  RegisterPayload,
  SessionRecord,
  SessionStatus,
} from "./types";

function handleError(error: any) {
  return error instanceof Error ? error.message : "Something went wrong";
}

const headers = {
  "Content-Type": "application/json",
};

//auth
export async function register(payload: RegisterPayload) {
  try {
    const res = await fetch(`/api/v1/auth/register`, {
      method: "POST",
      headers: headers,
      body: JSON.stringify(payload),
      cache: "no-store",
    });

    const data = await res.json();

    if (!res.ok || !data.success) {
      return { success: false, message: data.message || "Registration failed" };
    }

    return { success: true, message: data.message, user: data.user };
  } catch (error) {
    return { success: false, message: handleError(error) };
  }
}

export async function login(email: string, password: string) {
  try {
    const res = await fetch(`/api/v1/auth/login`, {
      method: "POST",
      headers: headers,
      body: JSON.stringify({ email, password }),
      cache: "no-store",
    });

    const data = await res.json();

    if (!res.ok || !data.success) {
      return { success: false, message: data.message || "Login failed" };
    }

    return { success: true, message: data.message, redirect: data.redirect };
  } catch (error) {
    return { success: false, message: handleError(error) };
  }
}

export const logout = () => request<object>("/api/v1/auth/logout", { method: "POST" });
//end of auth

//admin
const ADMIN = "/api/v1/admin";

async function request<T>(url: string, init?: RequestInit): Promise<ApiResult<T>> {
  try {
    const res = await fetch(url, { headers, cache: "no-store", ...init });
    const data = await res.json();

    if (!res.ok || !data.success) {
      return { success: false, message: data.message || "Request failed" };
    }

    return data;
  } catch (error) {
    return { success: false, message: handleError(error) };
  }
}

export const getStats = () => request<{ stats: DashboardStats }>(`${ADMIN}/stats`);

// staff
export const getStaff = () =>
  request<{ receptionists: Receptionist[]; instructors: Instructor[] }>(`${ADMIN}/staff`);

export const addStaff = (input: AddStaffInput) =>
  request<object>(`${ADMIN}/staff`, { method: "POST", body: JSON.stringify(input) });

export const setStaffActive = (id: string, isActive: boolean) =>
  request<object>(`${ADMIN}/staff/${id}`, { method: "PATCH", body: JSON.stringify({ isActive }) });

export const setInstructorStatus = (id: string, status: InstructorStatus) =>
  request<object>(`${ADMIN}/instructors/${id}`, { method: "PATCH", body: JSON.stringify({ status }) });

// members
export const getMembers = () => request<{ members: Member[] }>(`${ADMIN}/members`);

export const addMember = (input: AddMemberInput) =>
  request<object>(`${ADMIN}/members`, { method: "POST", body: JSON.stringify(input) });

export const renewMember = (id: string, renewMonths: number) =>
  request<object>(`${ADMIN}/members/${encodeURIComponent(id)}`, {
    method: "PATCH",
    body: JSON.stringify({ renewMonths }),
  });

export const removeMember = (id: string) =>
  request<object>(`${ADMIN}/members/${encodeURIComponent(id)}`, { method: "DELETE" });

// sessions
export const getSessions = () => request<{ sessions: SessionRecord[] }>(`${ADMIN}/sessions`);

export const assignSession = (input: AssignSessionInput) =>
  request<object>(`${ADMIN}/sessions`, { method: "POST", body: JSON.stringify(input) });

export const setSessionStatus = (id: string, status: SessionStatus) =>
  request<object>(`${ADMIN}/sessions/${id}`, { method: "PATCH", body: JSON.stringify({ status }) });

// attendance
export const getAttendance = () => request<{ attendance: AttendanceRecord[] }>(`${ADMIN}/attendance`);

export const scanMember = (identifier: string) =>
  request<{ approved: boolean }>(`${ADMIN}/attendance`, {
    method: "POST",
    body: JSON.stringify({ identifier }),
  });
//end of admin

//recep
//receptionist
const RECEPTION = "/api/v1/receptionist";

export const getReceptionMembers = () => request<{ members: GateMember[] }>(`${RECEPTION}/members`);

export const registerMember = (input: { name: string; plan: string }) =>
  request<{ member: GateMember }>(`${RECEPTION}/members`, {
    method: "POST",
    body: JSON.stringify(input),
  });

export const getReceptionAttendance = () =>
  request<{ attendance: GateAttendance[] }>(`${RECEPTION}/attendance`);

export const checkInMember = (memberId: string) =>
  request<{ approved: boolean; record: GateAttendance }>(`${RECEPTION}/attendance/check-in`, {
    method: "POST",
    body: JSON.stringify({ memberId }),
  });

export const checkOutMember = (memberId: string) =>
  request<{ record: GateAttendance }>(`${RECEPTION}/attendance/check-out`, {
    method: "POST",
    body: JSON.stringify({ memberId }),
  });
//end of receptionist
//enf of recep

//instructor
const INSTRUCTOR = "/api/v1/instructor";

export const getInstructorProfile = () => request<{ profile: InstructorProfile }>(`${INSTRUCTOR}/me`);

export const setMyStatus = (status: InstructorStatus) =>
  request<object>(`${INSTRUCTOR}/me`, { method: "PATCH", body: JSON.stringify({ status }) });

export const getMySessions = () => request<{ sessions: InstructorSession[] }>(`${INSTRUCTOR}/sessions`);

export const setMySessionStatus = (id: string, status: SessionStatus) =>
  request<object>(`${INSTRUCTOR}/sessions/${id}`, { method: "PATCH", body: JSON.stringify({ status }) });

export const getMyMembers = () => request<{ members: AssignedMember[] }>(`${INSTRUCTOR}/members`);
//end of instructor