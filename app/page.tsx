"use client";

import { useState } from "react";
import type { FormEvent } from "react";
import {
  Dumbbell,
  Eye,
  EyeOff,
  LockKeyhole,
  Mail,
  Phone,
  UserRound,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { login, register } from "@/hook/actions";
import { toast } from "sonner";
import { Spinner } from "@/components/ui/spinner";
import { useRouter } from "next/navigation";

type AuthMode = "login" | "register";
type UserRole = "admin" | "receptionist" | "instructor";
type Shift = "morning" | "afternoon" | "evening";

type RegisterForm = {
  firstName: string;
  lastName: string;
  email: string;
  password: string;
  phone: string;
  role: UserRole;
  specialization: string;
  bio: string;
  shift: Shift;
};

const initialRegisterForm: RegisterForm = {
  firstName: "",
  lastName: "",
  email: "",
  password: "",
  phone: "",
  role: "receptionist",
  specialization: "",
  bio: "",
  shift: "morning",
};

export default function AuthPage() {
  const [mode, setMode] = useState<AuthMode>("login");
  const [showPassword, setShowPassword] = useState(false);
  const [loginEmail, setLoginEmail] = useState("");
  const [loginPassword, setLoginPassword] = useState("");
  const [registerForm, setRegisterForm] =
    useState<RegisterForm>(initialRegisterForm);
  const [submitted, setSubmitted] = useState(false);
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<{
    success: boolean;
    message: string;
  } | null>(null);

  const updateRegister = <K extends keyof RegisterForm>(
    key: K,
    value: RegisterForm[K],
  ) => {
    setRegisterForm((current) => ({ ...current, [key]: value }));
  };

  const switchMode = (nextMode: AuthMode) => {
    setMode(nextMode);
    setSubmitted(false);
    setShowPassword(false);
    setResult(null);
  };

  const handleLogin = async (event: React.SubmitEvent) => {
    event.preventDefault();
    setLoading(true);
    try {
      const data = await login(loginEmail, loginPassword);
      if (data.success) {
        toast.success(data.message);
        setSubmitted(true);
        router.replace(data.redirect)
      } else {
        toast.error(data.message);
      }
    } catch (error) {
      console.log(error);
    } finally {
      setLoading(false);
    }
  };

  const handleRegister = async (event: React.SubmitEvent) => {
    event.preventDefault();
    setSubmitted(true);
    setLoading(true);
    setResult(null);

    const { role, specialization, shift, bio, ...rest } = registerForm;

    const res = await register({
      ...rest,
      role,
      bio: bio || undefined,
      ...(role === "instructor" && { specialization }),
      ...(role === "receptionist" && { shift }),
    });

    setResult({ success: res.success, message: res.message });
    setLoading(false);

    if (res.success) {
      setRegisterForm(initialRegisterForm);
      setSubmitted(false);
      setMode("login");
    }
  };

  const inputClassName =
    "h-11 border-border bg-background text-foreground placeholder:text-muted-foreground focus-visible:ring-ring";
  const iconClassName =
    "pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground";

  return (
    <main className="min-h-dvh bg-muted/30 text-foreground lg:grid lg:grid-cols-[minmax(0,0.9fr)_minmax(420px,1.1fr)]">
      <section className="flex min-h-dvh items-center justify-center px-4 py-8 sm:px-6 lg:px-10 xl:px-16">
        <div className="w-full max-w-md">
          <Card className="w-full rounded-2xl border-border/80 bg-card shadow-xl shadow-foreground/5">
            <CardHeader className="space-y-6 px-5 pb-4 pt-6 sm:px-8 sm:pt-8">
              <div className="flex flex-col items-center text-center">
                <div className="mb-4 grid size-12 place-items-center rounded-xl bg-sidebar text-accent">
                  <Dumbbell className="size-6" aria-hidden="true" />
                </div>
                <h1 className="text-3xl font-bold tracking-tight text-foreground">
                  ForgeFit
                </h1>
                <p className="mt-2 max-w-xs text-sm leading-5 text-muted-foreground">
                  {mode === "login"
                    ? "Sign in to manage your gym workspace."
                    : "Create your staff account to get started."}
                </p>
              </div>

              <div
                className="grid grid-cols-2 rounded-xl border border-border bg-muted/70 p-1"
                role="tablist"
                aria-label="Authentication mode"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={mode === "login"}
                  onClick={() => switchMode("login")}
                  className={`min-h-10 rounded-lg px-3 text-sm font-medium ${mode === "login" ? "bg-background text-foreground shadow-sm" : "text-muted-foreground"}`}
                >
                  Sign in
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={mode === "register"}
                  onClick={() => switchMode("register")}
                  className={`min-h-10 rounded-lg px-3 text-sm font-medium ${mode === "register" ? "bg-background text-foreground shadow-sm" : "text-muted-foreground"}`}
                >
                  Create account
                </button>
              </div>
            </CardHeader>

            <CardContent className="px-5 pb-6 sm:px-8 sm:pb-8">
              {mode === "login" ? (
                <form onSubmit={handleLogin} className="space-y-5">
                  <div className="space-y-2">
                    <Label htmlFor="login-email">Email</Label>
                    <div className="relative">
                      <Mail className={iconClassName} aria-hidden="true" />
                      <Input
                        id="login-email"
                        name="email"
                        type="email"
                        inputMode="email"
                        autoComplete="email"
                        placeholder="you@example.com"
                        value={loginEmail}
                        onChange={(event) => setLoginEmail(event.target.value)}
                        className={`${inputClassName} pl-10`}
                        required
                      />
                    </div>
                  </div>

                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-3">
                      <Label htmlFor="login-password">Password</Label>
                      <button
                        type="button"
                        className="text-xs font-medium text-primary hover:underline"
                      >
                        Forgot password?
                      </button>
                    </div>
                    <div className="relative">
                      <LockKeyhole
                        className={iconClassName}
                        aria-hidden="true"
                      />
                      <Input
                        id="login-password"
                        name="password"
                        type={showPassword ? "text" : "password"}
                        autoComplete="current-password"
                        placeholder="Enter your password"
                        value={loginPassword}
                        onChange={(event) =>
                          setLoginPassword(event.target.value)
                        }
                        className={`${inputClassName} pl-10 pr-10`}
                        required
                      />
                      <button
                        type="button"
                        aria-label={
                          showPassword ? "Hide password" : "Show password"
                        }
                        onClick={() => setShowPassword((current) => !current)}
                        className="absolute right-2 top-1/2 grid size-8 -translate-y-1/2 place-items-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground"
                      >
                        {showPassword ? (
                          <EyeOff className="size-4" />
                        ) : (
                          <Eye className="size-4" />
                        )}
                      </button>
                    </div>
                  </div>

                  {submitted && (
                    <p className="text-sm text-muted-foreground">
                      Sign-in form submitted.
                    </p>
                  )}

                  <Button
                    disabled={loading}
                    type="submit"
                    className="h-11 w-full bg-primary text-primary-foreground hover:bg-primary/90"
                  >
                    {loading ? (
                      <>
                        <Spinner /> Signing you in
                      </>
                    ) : (
                      " Sign in"
                    )}
                  </Button>

                  <p className="text-center text-sm text-muted-foreground">
                    Don&apos;t have an account?{" "}
                    <button
                      type="button"
                      onClick={() => switchMode("register")}
                      className="font-medium text-primary hover:underline"
                    >
                      Create one
                    </button>
                  </p>
                </form>
              ) : (
                <form onSubmit={handleRegister} className="space-y-4">
                  <div className="grid gap-4 sm:grid-cols-2">
                    <div className="space-y-2">
                      <Label htmlFor="first-name">First name</Label>
                      <div className="relative">
                        <UserRound
                          className={iconClassName}
                          aria-hidden="true"
                        />
                        <Input
                          id="first-name"
                          name="firstName"
                          placeholder="First name"
                          value={registerForm.firstName}
                          onChange={(event) =>
                            updateRegister("firstName", event.target.value)
                          }
                          className={`${inputClassName} pl-10`}
                          required
                        />
                      </div>
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="last-name">Last name</Label>
                      <Input
                        id="last-name"
                        name="lastName"
                        placeholder="Last name"
                        value={registerForm.lastName}
                        onChange={(event) =>
                          updateRegister("lastName", event.target.value)
                        }
                        className={inputClassName}
                        required
                      />
                    </div>
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="register-email">Email</Label>
                    <div className="relative">
                      <Mail className={iconClassName} aria-hidden="true" />
                      <Input
                        id="register-email"
                        name="email"
                        type="email"
                        inputMode="email"
                        autoComplete="email"
                        placeholder="you@example.com"
                        value={registerForm.email}
                        onChange={(event) =>
                          updateRegister("email", event.target.value)
                        }
                        className={`${inputClassName} pl-10`}
                        required
                      />
                    </div>
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="register-password">Password</Label>
                    <div className="relative">
                      <LockKeyhole
                        className={iconClassName}
                        aria-hidden="true"
                      />
                      <Input
                        id="register-password"
                        name="password"
                        type={showPassword ? "text" : "password"}
                        autoComplete="new-password"
                        placeholder="At least 8 characters"
                        minLength={8}
                        value={registerForm.password}
                        onChange={(event) =>
                          updateRegister("password", event.target.value)
                        }
                        className={`${inputClassName} pl-10 pr-10`}
                        required
                      />
                      <button
                        type="button"
                        aria-label={
                          showPassword ? "Hide password" : "Show password"
                        }
                        onClick={() => setShowPassword((current) => !current)}
                        className="absolute right-2 top-1/2 grid size-8 -translate-y-1/2 place-items-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground"
                      >
                        {showPassword ? (
                          <EyeOff className="size-4" />
                        ) : (
                          <Eye className="size-4" />
                        )}
                      </button>
                    </div>
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="phone">Phone number</Label>
                    <div className="relative">
                      <Phone className={iconClassName} aria-hidden="true" />
                      <Input
                        id="phone"
                        name="phone"
                        type="tel"
                        autoComplete="tel"
                        placeholder="Phone number"
                        value={registerForm.phone}
                        onChange={(event) =>
                          updateRegister("phone", event.target.value)
                        }
                        className={`${inputClassName} pl-10`}
                        required
                      />
                    </div>
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="role">Role</Label>
                    <Select
                      value={registerForm.role}
                      onValueChange={(value) =>
                        updateRegister("role", value as UserRole)
                      }
                    >
                      <SelectTrigger id="role" className={inputClassName}>
                        <SelectValue placeholder="Select role" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="admin">Admin</SelectItem>
                        <SelectItem value="receptionist">
                          Receptionist
                        </SelectItem>
                        <SelectItem value="instructor">Instructor</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  {registerForm.role === "receptionist" && (
                    <div className="space-y-2">
                      <Label htmlFor="shift">Shift</Label>
                      <Select
                        value={registerForm.shift}
                        onValueChange={(value) =>
                          updateRegister("shift", value as Shift)
                        }
                      >
                        <SelectTrigger id="shift" className={inputClassName}>
                          <SelectValue placeholder="Select shift" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="morning">Morning</SelectItem>
                          <SelectItem value="afternoon">Afternoon</SelectItem>
                          <SelectItem value="evening">Evening</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  )}

                  {registerForm.role === "instructor" && (
                    <div className="space-y-2">
                      <Label htmlFor="specialization">Specialization</Label>
                      <Input
                        id="specialization"
                        name="specialization"
                        placeholder="e.g. Strength training"
                        value={registerForm.specialization}
                        onChange={(event) =>
                          updateRegister("specialization", event.target.value)
                        }
                        className={inputClassName}
                        required
                      />
                    </div>
                  )}

                  <div className="space-y-2">
                    <Label htmlFor="bio">Bio</Label>
                    <Textarea
                      id="bio"
                      name="bio"
                      placeholder="Tell us about yourself"
                      maxLength={500}
                      value={registerForm.bio}
                      onChange={(event) =>
                        updateRegister("bio", event.target.value)
                      }
                      className="min-h-24 resize-none border-border bg-background text-foreground placeholder:text-muted-foreground focus-visible:ring-ring"
                    />
                  </div>

                  {result && (
                    <p
                      className={`text-sm ${result.success ? "text-green-600" : "text-destructive"}`}
                      role="alert"
                    >
                      {result.message}
                    </p>
                  )}

                  <Button
                    type="submit"
                    disabled={loading}
                    className="h-11 w-full bg-primary text-primary-foreground hover:bg-primary/90"
                  >
                    {loading ? "Creating account..." : "Create account"}
                  </Button>

                  <p className="text-center text-sm text-muted-foreground">
                    Already have an account?{" "}
                    <button
                      type="button"
                      onClick={() => switchMode("login")}
                      className="font-medium text-primary hover:underline"
                    >
                      Sign in
                    </button>
                  </p>
                </form>
              )}
            </CardContent>
          </Card>
        </div>
      </section>

      <aside className="relative hidden overflow-hidden bg-sidebar px-10 py-12 text-sidebar-foreground lg:flex lg:min-h-dvh lg:items-center xl:px-16">
        <div className="absolute inset-0 opacity-20 [background-image:linear-gradient(hsl(var(--sidebar-foreground)/.12)_1px,transparent_1px),linear-gradient(90deg,hsl(var(--sidebar-foreground)/.12)_1px,transparent_1px)] [background-size:44px_44px]" />
        <div className="relative max-w-lg">
          <div className="mb-8 grid size-16 place-items-center rounded-2xl border border-accent/40 bg-accent/10 text-accent shadow-[0_0_50px_hsl(var(--accent)/.18)]">
            <Dumbbell className="size-8" aria-hidden="true" />
          </div>
          <p className="text-sm font-semibold uppercase tracking-[0.2em] text-accent">
            ForgeFit workspace
          </p>
          <h2 className="mt-4 text-5xl font-bold leading-[0.95] tracking-[-0.06em] xl:text-6xl">
            Keep your gym moving.
          </h2>
          <p className="mt-6 max-w-sm text-base leading-7 text-sidebar-foreground/70">
            Manage members, staff access, and daily operations from one focused
            workspace.
          </p>
          <div className="mt-12 grid grid-cols-2 gap-4 border-t border-sidebar-border pt-6">
            <div className="rounded-xl border border-sidebar-border bg-sidebar-accent/70 p-4">
              <strong className="block text-2xl text-sidebar-foreground">
                24/7
              </strong>
              <span className="mt-1 block text-xs text-sidebar-foreground/60">
                Access tracking
              </span>
            </div>
            <div className="rounded-xl border border-sidebar-border bg-sidebar-accent/70 p-4">
              <strong className="block text-2xl text-sidebar-foreground">
                Secure
              </strong>
              <span className="mt-1 block text-xs text-sidebar-foreground/60">
                Role-based workspace
              </span>
            </div>
          </div>
        </div>
      </aside>
    </main>
  );
}
