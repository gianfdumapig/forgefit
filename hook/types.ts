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