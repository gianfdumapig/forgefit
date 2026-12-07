import { RegisterPayload } from "./types";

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
      body: JSON.stringify({email, password}),
      cache: "no-store",
    });

    const data = await res.json();

    if (!res.ok || !data.success) {
      return { success: false, message: data.message || "Login failed" };
    }

    return { success: true, message: data.message };
  } catch (error) {
    return { success: false, message: handleError(error) };
  }
}
//end of auth
