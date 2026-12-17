"use client";

import { useCallback, useEffect, useRef, useState, type FormEvent, type ReactNode, type RefObject } from "react";
import {
  Activity,
  CalendarCheck,
  CalendarDays,
  CalendarX,
  Camera,
  CameraOff,
  Check,
  ClipboardCheck,
  ClipboardList,
  Download,
  Dumbbell,
  IdCard,
  LayoutDashboard,
  LogIn,
  Menu,
  Moon,
  QrCode,
  Search,
  ShieldCheck,
  ShieldX,
  Sun,
  UserRoundCog,
  Users,
  X,
  Zap,
  type LucideIcon,
} from "lucide-react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { useTheme } from "next-themes";
import { useRouter } from "next/navigation";
import QRCode from "qrcode";
import jsQR from "jsqr";
import { FLOOR_CAPACITY, INSTRUCTOR_STATUSES, PLAN_LABELS } from "@/lib/gym";
import * as actions from "@/hook/actions";
import type {
  AddMemberInput,
  AddStaffInput,
  AssignSessionInput,
  AttendanceRecord,
  DashboardStats,
  Instructor,
  InstructorStatus,
  Member,
  MemberPlan,
  Receptionist,
  SessionRecord,
  SessionStatus,
  ShiftLabel,
  StaffRole,
} from "@/hook/types";

type NavItem = { id: string; label: string; icon: LucideIcon };

const navigation: NavItem[] = [
  { id: "dashboard", label: "Dashboard", icon: LayoutDashboard },
  { id: "members", label: "Members", icon: Users },
  { id: "staff", label: "Staff & Instructors", icon: IdCard },
  { id: "assign", label: "Instructors & Assign", icon: UserRoundCog },
  { id: "schedule", label: "Schedule", icon: CalendarDays },
  { id: "scanner", label: "Barcode Scanner", icon: QrCode },
  { id: "logs", label: "Attendance Logs", icon: ClipboardCheck },
];

const membershipColors = ["bg-foreground", "bg-muted-foreground", "bg-secondary-foreground", "bg-destructive"];

const fieldClass = "h-10 rounded-md border border-input bg-background px-3 text-sm font-normal outline-none focus-visible:ring-2 focus-visible:ring-ring";
const primaryButton = "inline-flex h-10 items-center justify-center rounded-md bg-foreground px-5 text-sm font-semibold text-background transition hover:bg-foreground/90 active:scale-[.98] disabled:cursor-not-allowed disabled:opacity-50";
const smallButton = "h-7 whitespace-nowrap rounded-md border border-input bg-background px-2.5 text-xs font-medium transition-colors hover:bg-accent";

function plusMonths(date: string, months: number) {
  const [y, m, d] = date.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1 + months, d)).toISOString().slice(0, 10);
}

function Panel({ children, className = "", delay = 0 }: { children: ReactNode; className?: string; delay?: number }) {
  const reduceMotion = useReducedMotion();
  return (
    <motion.section
      initial={reduceMotion ? false : { opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: reduceMotion ? 0 : 0.36, delay, ease: "easeOut" }}
      className={`rounded-2xl border border-border bg-card shadow-sm shadow-foreground/5 ${className}`}
    >
      {children}
    </motion.section>
  );
}

function StatusBadge({ label }: { label: string }) {
  const tone =
    label === "Approved" || label === "Confirmed" || label === "Completed" || label === "Available" || label === "Active"
      ? "bg-muted text-foreground"
      : label === "Pending" || label === "Currently Training" || label === "On Break"
        ? "bg-secondary text-secondary-foreground"
        : "bg-destructive/10 text-destructive";
  return <span className={`inline-flex whitespace-nowrap rounded-full px-2.5 py-1 text-[11px] font-semibold ${tone}`}>{label}</span>;
}

/* ---------- QR (drawn on canvas; encodes only the member ID) ---------- */
function QrCanvas({ value, size = 240, canvasRef }: { value: string; size?: number; canvasRef: RefObject<HTMLCanvasElement | null> }) {
  useEffect(() => {
    if (!canvasRef.current) return;
    QRCode.toCanvas(canvasRef.current, value, {
      width: size,
      margin: 2,
      errorCorrectionLevel: "M",
      color: { dark: "#000000", light: "#ffffff" },
    }).catch(() => {});
  }, [value, size, canvasRef]);
  return <canvas ref={canvasRef} width={size} height={size} className="rounded-lg border border-border bg-white" aria-label={`QR code for ${value}`} />;
}

function downloadQr(canvas: HTMLCanvasElement | null, memberId: string) {
  if (!canvas) return;
  canvas.toBlob((blob) => {
    if (!blob) return;
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${memberId}-qr.png`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }, "image/png");
}

function QrModal({ member, onClose }: { member: { id: string; name: string }; onClose: () => void }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/50 p-4" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label={`QR code for ${member.name}`}
        onClick={(e) => e.stopPropagation()}
        className="flex w-full max-w-sm flex-col items-center gap-4 rounded-2xl border border-border bg-card p-6 text-card-foreground shadow-xl"
      >
        <div className="text-center">
          <h2 className="text-base font-bold tracking-tight">{member.name}</h2>
          <p className="mt-1 font-mono text-xs text-muted-foreground">{member.id}</p>
        </div>
        <QrCanvas value={member.id} canvasRef={canvasRef} />
        <p className="text-center text-xs text-muted-foreground">This QR only contains the member ID. Scan it at the gate.</p>
        <div className="flex w-full gap-2">
          <button type="button" onClick={() => downloadQr(canvasRef.current, member.id)} className={`${primaryButton} flex-1 gap-2`}>
            <Download className="size-4" /> Download
          </button>
          <button type="button" onClick={onClose} className="inline-flex h-10 flex-1 items-center justify-center rounded-md border border-input bg-background px-4 text-sm font-medium transition-colors hover:bg-accent">
            Done
          </button>
        </div>
      </div>
    </div>
  );
}

/* ---------- camera scanner (jsQR on video frames, keeps running with a cooldown) ---------- */
function CameraScanner({ onDetect }: { onDetect: (text: string) => void }) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const onDetectRef = useRef(onDetect);
  const [error, setError] = useState("");

  useEffect(() => {
    onDetectRef.current = onDetect;
  }, [onDetect]);

  useEffect(() => {
    let stream: MediaStream | null = null;
    let raf = 0;
    let stopped = false;
    let last = { text: "", at: 0 };
    const canvas = document.createElement("canvas");
    const ctx = canvas.getContext("2d", { willReadFrequently: true });

    const tick = () => {
      const v = videoRef.current;
      if (stopped || !v || !ctx) return;
      if (v.readyState === v.HAVE_ENOUGH_DATA && v.videoWidth) {
        canvas.width = v.videoWidth;
        canvas.height = v.videoHeight;
        ctx.drawImage(v, 0, 0, canvas.width, canvas.height);
        const img = ctx.getImageData(0, 0, canvas.width, canvas.height);
        const code = jsQR(img.data, img.width, img.height, { inversionAttempts: "dontInvert" });
        const text = code?.data?.trim();
        if (text) {
          const now = Date.now();
          if (text !== last.text || now - last.at > 4000) {
            last = { text, at: now };
            onDetectRef.current(text);
          } else {
            last.at = now;
          }
        }
      }
      raf = requestAnimationFrame(tick);
    };

    (async () => {
      if (!navigator.mediaDevices?.getUserMedia) {
        setError("Camera is not available. Use HTTPS or localhost.");
        return;
      }
      try {
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" }, audio: false });
        if (stopped) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        const v = videoRef.current;
        if (!v) return;
        v.srcObject = stream;
        await v.play();
        raf = requestAnimationFrame(tick);
      } catch {
        setError("Could not access the camera. Check browser permissions.");
      }
    })();

    return () => {
      stopped = true;
      cancelAnimationFrame(raf);
      stream?.getTracks().forEach((t) => t.stop());
    };
  }, []);

  if (error) return <p className="rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive">{error}</p>;

  return (
    <div className="relative overflow-hidden rounded-xl border border-border bg-black">
      <video ref={videoRef} playsInline muted className="aspect-video w-full object-cover" />
      <div className="pointer-events-none absolute inset-0 m-auto size-44 rounded-xl border-2 border-white/70" />
    </div>
  );
}

function Sidebar({
  activeTab,
  mobileOpen,
  adminName,
  onNavigate,
  onClose,
}: {
  activeTab: string;
  mobileOpen: boolean;
  adminName: string;
  onNavigate: (id: string) => void;
  onClose: () => void;
}) {
  const reduceMotion = useReducedMotion();
  const initials = adminName.split(" ").map((part) => part[0]).join("").slice(0, 2).toUpperCase() || "AD";
  return (
    <>
      <AnimatePresence>
        {mobileOpen && (
          <motion.button
            type="button"
            aria-label="Close navigation menu"
            onClick={onClose}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: reduceMotion ? 0 : 0.2 }}
            className="fixed inset-0 z-30 bg-foreground/50 backdrop-blur-[1px] lg:hidden"
          />
        )}
      </AnimatePresence>
      <motion.aside
        id="app-sidebar"
        aria-label="Admin sidebar"
        initial={false}
        animate={{ x: mobileOpen ? 0 : -240 }}
        transition={{ type: "tween", duration: reduceMotion ? 0 : 0.28, ease: "easeOut" }}
        className="fixed inset-y-0 left-0 z-40 flex h-dvh w-[240px] flex-col border-r border-background/10 bg-foreground text-background shadow-2xl dark:border-border dark:bg-background dark:text-foreground lg:sticky lg:top-0 lg:z-auto lg:h-screen lg:shrink-0 lg:!transform-none lg:shadow-none"
      >
        <div className="flex h-[72px] shrink-0 items-center justify-between gap-3 border-b border-background/10 dark:border-border px-4">
          <div className="flex min-w-0 items-center gap-3">
            <div className="flex size-9 shrink-0 items-center justify-center rounded-md border border-background/10 dark:border-border bg-background/10 dark:bg-accent text-background dark:text-foreground"><Zap className="size-5 fill-current" /></div>
            <div className="min-w-0 leading-tight">
              <div className="whitespace-nowrap text-sm font-bold tracking-tight">ForgeFit</div>
              <div className="mt-1 truncate text-xs text-background/70 dark:text-foreground/70">Admin Portal</div>
            </div>
          </div>
          <button type="button" onClick={onClose} aria-label="Close menu" className="inline-flex size-8 items-center justify-center rounded-md text-background/70 dark:text-foreground/70 transition-colors hover:bg-background/10 dark:hover:bg-accent hover:text-background dark:hover:text-foreground lg:hidden"><X className="size-5" /></button>
        </div>
        <nav aria-label="Admin navigation" className="flex-1 space-y-1 overflow-y-auto px-2.5 py-3">
          {navigation.map(({ id, label, icon: Icon }) => {
            const active = activeTab === id;
            return (
              <button key={id} type="button" aria-current={active ? "page" : undefined} onClick={() => onNavigate(id)} className={`flex h-12 w-full items-center gap-3 rounded-lg border px-3 text-left text-[13px] transition-all duration-200 ${active ? "border-background/10 dark:border-border bg-background/10 dark:bg-accent font-medium text-foreground shadow-inner shadow-foreground/10" : "border-transparent text-background/70 dark:text-foreground/70 hover:translate-x-0.5 hover:bg-background/10 dark:hover:bg-accent hover:text-background dark:hover:text-foreground"}`}>
                <Icon className={`size-[21px] shrink-0 ${active ? "text-background dark:text-foreground" : "text-background/70 dark:text-foreground/70"}`} />
                <span className="truncate">{label}</span>
              </button>
            );
          })}
        </nav>
        <div className="flex shrink-0 items-center gap-3 border-t border-background/10 dark:border-border p-4">
          <div className="flex size-9 shrink-0 items-center justify-center rounded-full border border-background/10 dark:border-border bg-background/10 dark:bg-accent text-xs font-semibold text-background dark:text-foreground">{initials}</div>
          <div className="min-w-0 leading-tight"><div className="truncate text-[13px] font-medium text-background dark:text-foreground">{adminName}</div><div className="mt-1 text-xs text-background/70 dark:text-foreground/70">Admin</div></div>
        </div>
      </motion.aside>
    </>
  );
}

function MetricCard({ label, value, icon: Icon, tone, index }: { label: string; value: string; icon: LucideIcon; tone: string; index: number }) {
  return (
    <Panel delay={Math.min(index * 0.035, 0.24)} className="min-h-[98px] p-4 sm:px-4 sm:py-4">
      <div className="flex items-start justify-between gap-2"><p className="text-[13px] leading-5 text-muted-foreground">{label}</p><Icon className={`mt-0.5 size-5 shrink-0 ${tone}`} strokeWidth={2.2} /></div>
      <p className="mt-2 text-[25px] font-bold leading-none tracking-tight tabular-nums sm:text-[26px]">{value}</p>
    </Panel>
  );
}

function DashboardOverview({
  sessions,
  attendance,
  stats,
  onSessionStatus,
}: {
  sessions: SessionRecord[];
  attendance: AttendanceRecord[];
  stats: DashboardStats;
  onSessionStatus: (session: SessionRecord, status: SessionStatus) => void;
}) {
  const [scanSearchOpen, setScanSearchOpen] = useState(false);
  const [scanSearch, setScanSearch] = useState("");
  const reduceMotion = useReducedMotion();
  const todaySessions = sessions.filter((session) => session.date === stats.today).slice(0, 5);
  const filteredAttendance = attendance.filter((row) => `${row.memberName} ${row.memberId} ${row.result}`.toLowerCase().includes(scanSearch.toLowerCase()));
  const metrics = [
    { label: "Total members", value: stats.totalMembers.toLocaleString("en-US"), icon: Users, tone: "text-foreground" },
    { label: "Active", value: stats.activeMembers.toLocaleString("en-US"), icon: ShieldCheck, tone: "text-foreground" },
    { label: "Expired", value: stats.expiredMembers.toLocaleString("en-US"), icon: CalendarX, tone: "text-destructive" },
    { label: "On the floor", value: `${stats.onFloor} / ${FLOOR_CAPACITY}`, icon: Dumbbell, tone: "text-foreground" },
    { label: "Check-ins today", value: stats.checkInsToday.toLocaleString("en-US"), icon: LogIn, tone: "text-foreground" },
    { label: "Denied scans", value: stats.deniedScans.toLocaleString("en-US"), icon: ShieldX, tone: "text-destructive" },
    { label: "Instructors", value: String(stats.instructorsCount), icon: Activity, tone: "text-foreground" },
    { label: "Sessions today", value: String(stats.sessionsToday), icon: CalendarCheck, tone: "text-foreground" },
  ];

  return (
    <main className="mx-auto max-w-[1600px] space-y-5 p-4 sm:space-y-6 sm:p-6">
      <section aria-label="Membership and attendance overview" className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        {metrics.map((metric, index) => <MetricCard key={metric.label} {...metric} index={index} />)}
      </section>

      <div className="grid gap-4 xl:grid-cols-[1fr_1fr]">
        <Panel className="p-4 sm:p-5">
          <div className="mb-5 flex items-center justify-between gap-3"><h2 className="text-base font-bold tracking-tight">Membership distribution</h2><span className="whitespace-nowrap text-xs text-muted-foreground">{stats.totalMembers.toLocaleString("en-US")} total</span></div>
          <div className="space-y-4">
            {stats.distribution.map((item, index) => <div key={item.label}><div className="mb-1.5 flex items-center justify-between gap-3 text-sm"><span className="min-w-0 truncate">{item.label}</span><span className="font-medium tabular-nums">{item.percent}%</span></div><div className="h-2.5 overflow-hidden rounded-full bg-muted"><motion.div initial={{ scaleX: reduceMotion ? 1 : 0 }} animate={{ scaleX: 1 }} transition={{ duration: reduceMotion ? 0 : 0.75, delay: reduceMotion ? 0 : 0.12, ease: "easeOut" }} className={`h-full origin-left rounded-full ${membershipColors[index]}`} style={{ width: `${item.percent}%` }} /></div></div>)}
          </div>
        </Panel>

        <Panel className="p-4 sm:p-5">
          <div className="mb-2 flex items-center justify-between gap-3"><h2 className="text-base font-bold tracking-tight">Today&apos;s sessions</h2><span className="whitespace-nowrap text-xs text-muted-foreground">{stats.todayLabel}</span></div>
          <div className="divide-y divide-border">
            {todaySessions.map((session) => <div key={session.id} className="flex flex-col gap-3 py-3 transition-colors sm:flex-row sm:items-center sm:justify-between">
              <div className="min-w-0"><p className="truncate text-sm font-semibold">{session.activity} — {session.memberName}</p><p className="mt-0.5 text-xs text-muted-foreground">{session.time} · Coach {session.instructorName}</p></div>
              <div className="flex shrink-0 items-center gap-2 self-start sm:self-auto"><StatusBadge label={session.status} />
                {session.status === "Pending" && <button type="button" onClick={() => onSessionStatus(session, "Confirmed")} className="h-7 rounded-md border border-foreground bg-foreground px-3 text-xs font-medium text-background transition-all hover:bg-foreground/90 active:scale-95">Accept</button>}
                {session.status === "Confirmed" && <button type="button" onClick={() => onSessionStatus(session, "Completed")} className="h-7 rounded-md border border-input bg-background px-3 text-xs font-medium transition-all hover:bg-accent active:scale-95">Complete</button>}
              </div>
            </div>)}
            {!todaySessions.length && <p className="py-8 text-center text-sm text-muted-foreground">No sessions scheduled today.</p>}
          </div>
        </Panel>
      </div>

      <Panel className="overflow-hidden p-4 sm:p-5">
        <div className="mb-4 flex min-h-8 items-center justify-between gap-3">
          <div className="flex items-center gap-2"><ClipboardList className="size-4 text-muted-foreground sm:hidden" /><h2 className="text-base font-bold tracking-tight">Recent scans</h2></div>
          <div className="flex items-center gap-2">
            {scanSearchOpen && <input autoFocus value={scanSearch} onChange={(event) => setScanSearch(event.target.value)} placeholder="Filter scans" aria-label="Filter recent scans" className="h-8 w-32 rounded-md border border-input bg-background px-2.5 text-xs outline-none focus-visible:ring-2 focus-visible:ring-ring sm:w-44" />}
            <button type="button" onClick={() => { setScanSearchOpen((open) => !open); setScanSearch(""); }} aria-label={scanSearchOpen ? "Close scan search" : "Search scans"} className="inline-flex size-8 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-accent hover:text-foreground">{scanSearchOpen ? <X className="size-4" /> : <Search className="size-4" />}</button>
            <span className="hidden text-xs text-muted-foreground sm:inline">Live gate feed</span>
          </div>
        </div>
        <AttendanceTable rows={filteredAttendance.slice(0, 6)} emptyMessage="No scans match that search." />
      </Panel>
    </main>
  );
}

function AttendanceTable({ rows, emptyMessage = "No attendance records found." }: { rows: AttendanceRecord[]; emptyMessage?: string }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[650px] border-collapse text-left text-sm">
        <thead><tr className="border-b border-border text-xs text-muted-foreground"><th className="px-3 py-3 font-medium">Member</th><th className="px-3 py-3 font-medium">ID</th><th className="px-3 py-3 font-medium">In</th><th className="px-3 py-3 font-medium">Out</th><th className="px-3 py-3 font-medium">Result</th></tr></thead>
        <tbody>
          {rows.length ? rows.map((row) => <tr key={row.id} className="border-b border-border transition-colors last:border-0 hover:bg-muted/40"><td className="whitespace-nowrap px-3 py-3.5 font-medium">{row.memberName}</td><td className="whitespace-nowrap px-3 py-3.5 text-muted-foreground">{row.memberId}</td><td className="whitespace-nowrap px-3 py-3.5 tabular-nums">{row.checkIn}</td><td className="whitespace-nowrap px-3 py-3.5 text-muted-foreground">{row.checkOut === "On floor" ? "—" : row.checkOut}</td><td className="px-3 py-3.5"><StatusBadge label={row.result} /></td></tr>) : <tr><td colSpan={5} className="px-3 py-8 text-center text-sm text-muted-foreground">{emptyMessage}</td></tr>}
        </tbody>
      </table>
    </div>
  );
}

function MembersPage({
  members,
  today,
  onAdd,
  onRenew,
  onRemove,
}: {
  members: Member[];
  today: string;
  onAdd: (input: AddMemberInput) => Promise<boolean>;
  onRenew: (id: string, months: number) => Promise<boolean>;
  onRemove: (id: string) => Promise<boolean>;
}) {
  const blank = { name: "", plan: "monthly" as MemberPlan, expiresAt: plusMonths(today, 1) };
  const [form, setForm] = useState(blank);
  const [saving, setSaving] = useState(false);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<"All" | "Active" | "Expired">("All");
  const [qrMember, setQrMember] = useState<Member | null>(null);
  const [awaitingQr, setAwaitingQr] = useState(false);
  const knownIds = useRef<Set<string>>(new Set());
  const filtered = members.filter((member) => (filter === "All" || member.status === filter) && `${member.name} ${member.id}`.toLowerCase().includes(query.toLowerCase()));

  useEffect(() => {
    if (!awaitingQr) return;
    const created = members.find((member) => !knownIds.current.has(member.id));
    if (created) {
      setQrMember(created);
      setAwaitingQr(false);
    }
  }, [members, awaitingQr]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving) return;
    setSaving(true);
    knownIds.current = new Set(members.map((member) => member.id));
    const ok = await onAdd({ ...form, name: form.name.trim() });
    if (ok) {
      setForm(blank);
      setAwaitingQr(true);
    }
    setSaving(false);
  }

  return (
    <main className="mx-auto max-w-[1600px] space-y-5 p-4 sm:space-y-6 sm:p-6">
      <Panel className="p-4 sm:p-5"><div className="mb-4"><h2 className="text-base font-bold tracking-tight">Register member</h2><p className="mt-1 text-sm text-muted-foreground">A member ID like FF-2026-0001 is generated automatically, and a QR code is issued with it.</p></div>
        <form onSubmit={submit} className="grid grid-cols-1 items-end gap-4 md:grid-cols-4">
          <label className="grid gap-1.5 text-sm font-medium">Full name<input type="text" required value={form.name} onChange={(event) => setForm((c) => ({ ...c, name: event.target.value }))} placeholder="e.g. Elena Rostova" className={fieldClass} /></label>
          <label className="grid gap-1.5 text-sm font-medium">Plan<select value={form.plan} onChange={(event) => setForm((c) => ({ ...c, plan: event.target.value as MemberPlan }))} className={fieldClass}>{(Object.keys(PLAN_LABELS) as MemberPlan[]).map((plan) => <option key={plan} value={plan}>{PLAN_LABELS[plan]}</option>)}</select></label>
          <label className="grid gap-1.5 text-sm font-medium">Membership expires<input type="date" required min={today} value={form.expiresAt} onChange={(event) => setForm((c) => ({ ...c, expiresAt: event.target.value }))} className={fieldClass} /></label>
          <button type="submit" disabled={saving} className={primaryButton}>{saving ? "Registering..." : "Register member"}</button>
        </form>
      </Panel>

      <Panel className="p-4 sm:p-5">
        <header className="mb-4 flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <div><h2 className="text-base font-bold tracking-tight">All members</h2><p className="mt-1 text-sm text-muted-foreground">Showing {filtered.length} of {members.length}</p></div>
          <div className="flex flex-col gap-2 sm:flex-row">
            <label className="relative"><Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search name or ID" aria-label="Search members" className="h-9 w-full rounded-md border border-input bg-background pl-9 pr-3 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring sm:w-56" /></label>
            <select value={filter} onChange={(event) => setFilter(event.target.value as "All" | "Active" | "Expired")} aria-label="Filter status" className="h-9 rounded-md border border-input bg-background px-3 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"><option>All</option><option>Active</option><option>Expired</option></select>
          </div>
        </header>
        <div className="overflow-x-auto"><table className="w-full min-w-[860px] border-collapse text-left text-sm"><thead><tr className="border-b border-border text-xs text-muted-foreground"><th className="px-3 py-3 font-medium">Member</th><th className="px-3 py-3 font-medium">ID</th><th className="px-3 py-3 font-medium">Plan</th><th className="px-3 py-3 font-medium">Expires</th><th className="px-3 py-3 font-medium">Status</th><th className="px-3 py-3 text-right font-medium">Action</th></tr></thead><tbody>
          {filtered.length ? filtered.map((member) => <tr key={member.id} className="border-b border-border last:border-0 hover:bg-muted/30"><td className="whitespace-nowrap px-3 py-3.5 font-medium">{member.name}</td><td className="whitespace-nowrap px-3 py-3.5 text-muted-foreground">{member.id}</td><td className="whitespace-nowrap px-3 py-3.5">{PLAN_LABELS[member.plan]}</td><td className="whitespace-nowrap px-3 py-3.5 tabular-nums text-muted-foreground">{member.expiresAt}</td><td className="px-3 py-3.5"><StatusBadge label={member.status} /></td><td className="px-3 py-3.5 text-right"><div className="inline-flex items-center gap-2"><button type="button" onClick={() => setQrMember(member)} className={`${smallButton} inline-flex items-center gap-1`}><QrCode className="size-3.5" />QR</button><button type="button" onClick={() => onRenew(member.id, 1)} className={smallButton}>Renew +1 mo</button><button type="button" onClick={() => onRenew(member.id, 12)} className={smallButton}>+12 mo</button><button type="button" onClick={() => onRemove(member.id)} className="h-7 rounded-md border border-destructive/30 px-2.5 text-xs font-medium text-destructive transition-colors hover:bg-destructive/10">Remove</button></div></td></tr>) : <tr><td colSpan={6} className="px-3 py-10 text-center text-muted-foreground">{members.length ? "No members match those filters." : "No members yet. Register your first member above."}</td></tr>}
        </tbody></table></div>
      </Panel>
      {qrMember && <QrModal member={qrMember} onClose={() => setQrMember(null)} />}
    </main>
  );
}

function StaffPage({
  receptionists,
  instructors,
  onAddStaff,
  onToggleActive,
}: {
  receptionists: Receptionist[];
  instructors: Instructor[];
  onAddStaff: (input: AddStaffInput) => Promise<boolean>;
  onToggleActive: (id: string, isActive: boolean) => Promise<boolean>;
}) {
  const blank = { name: "", email: "", phone: "", password: "", role: "receptionist" as StaffRole, shift: "Morning" as ShiftLabel, specialization: "" };
  const [form, setForm] = useState(blank);
  const [saving, setSaving] = useState(false);
  const set = <K extends keyof typeof blank>(key: K, value: (typeof blank)[K]) => setForm((current) => ({ ...current, [key]: value }));

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving) return;
    setSaving(true);
    const ok = await onAddStaff({ ...form, name: form.name.trim(), specialization: form.specialization.trim() });
    if (ok) setForm(blank);
    setSaving(false);
  }

  return (
    <main className="mx-auto max-w-[1600px] space-y-5 p-4 sm:space-y-6 sm:p-6">
      <Panel className="p-4 sm:p-5"><div className="mb-4"><h2 className="text-base font-bold tracking-tight">Add staff</h2><p className="mt-1 text-sm text-muted-foreground">Create a receptionist or instructor account.</p></div>
        <form onSubmit={submit} className="grid grid-cols-1 items-end gap-4 md:grid-cols-3">
          <label className="grid gap-1.5 text-sm font-medium">Full name<input type="text" required value={form.name} onChange={(event) => set("name", event.target.value)} placeholder="e.g. Bianca Navarro" className={fieldClass} /></label>
          <label className="grid gap-1.5 text-sm font-medium">Email<input type="email" required value={form.email} onChange={(event) => set("email", event.target.value)} placeholder="bianca@forgefit.com" className={fieldClass} /></label>
          <label className="grid gap-1.5 text-sm font-medium">Phone<input type="tel" required value={form.phone} onChange={(event) => set("phone", event.target.value)} placeholder="09123456789" className={fieldClass} /></label>
          <label className="grid gap-1.5 text-sm font-medium">Temporary password<input type="password" required minLength={8} value={form.password} onChange={(event) => set("password", event.target.value)} placeholder="At least 8 characters" className={fieldClass} /></label>
          <label className="grid gap-1.5 text-sm font-medium">Role<select value={form.role} onChange={(event) => set("role", event.target.value as StaffRole)} className={fieldClass}><option value="receptionist">Receptionist</option><option value="instructor">Instructor</option></select></label>
          {form.role === "receptionist" ? (
            <label className="grid gap-1.5 text-sm font-medium">Shift<select value={form.shift} onChange={(event) => set("shift", event.target.value as ShiftLabel)} className={fieldClass}><option>Morning</option><option>Afternoon</option><option>Evening</option></select></label>
          ) : (
            <label className="grid gap-1.5 text-sm font-medium">Specialization<input type="text" required value={form.specialization} onChange={(event) => set("specialization", event.target.value)} placeholder="e.g. Yoga, Mobility" className={fieldClass} /></label>
          )}
          <div className="md:col-span-3"><button type="submit" disabled={saving} className={primaryButton}>{saving ? "Adding..." : `Add ${form.role}`}</button></div>
        </form>
      </Panel>

      <section className="grid items-stretch gap-4 xl:grid-cols-2">
        <Panel className="p-4 sm:p-5"><div className="mb-3 flex items-center justify-between"><h2 className="text-base font-bold tracking-tight">Receptionists</h2><span className="text-xs text-muted-foreground">{receptionists.length} staff</span></div><div className="overflow-x-auto"><table className="w-full min-w-[480px] text-left text-sm"><thead><tr className="border-b border-border text-xs text-muted-foreground"><th className="px-3 py-3 font-medium">Name</th><th className="px-3 py-3 font-medium">Shift</th><th className="px-3 py-3 font-medium">Status</th><th className="px-3 py-3 text-right font-medium">Action</th></tr></thead><tbody>{receptionists.map((rec) => <tr key={rec.id} className="border-b border-border last:border-0"><td className="px-3 py-3.5 font-medium">{rec.name}</td><td className="px-3 py-3.5 text-muted-foreground">{rec.shift}</td><td className="px-3 py-3.5"><StatusBadge label={rec.status} /></td><td className="px-3 py-3.5 text-right"><button type="button" onClick={() => onToggleActive(rec.id, rec.status !== "Active")} className={smallButton}>{rec.status === "Active" ? "Deactivate" : "Activate"}</button></td></tr>)}{!receptionists.length && <tr><td colSpan={4} className="px-3 py-8 text-center text-muted-foreground">No receptionists yet.</td></tr>}</tbody></table></div></Panel>
        <Panel className="p-4 sm:p-5"><div className="mb-3 flex items-center justify-between"><h2 className="text-base font-bold tracking-tight">Instructors</h2><span className="text-xs text-muted-foreground">{instructors.length} shown</span></div><div className="overflow-x-auto"><table className="w-full min-w-[580px] text-left text-sm"><thead><tr className="border-b border-border text-xs text-muted-foreground"><th className="px-3 py-3 font-medium">Instructor</th><th className="px-3 py-3 font-medium">Specialties</th><th className="px-3 py-3 font-medium">Status</th><th className="px-3 py-3 text-right font-medium">Action</th></tr></thead><tbody>{instructors.map((inst) => <tr key={inst.id} className="border-b border-border last:border-0"><td className="whitespace-nowrap px-3 py-3.5 font-medium">{inst.name}</td><td className="px-3 py-3.5 text-muted-foreground">{inst.specialties}</td><td className="px-3 py-3.5"><StatusBadge label={inst.isActive ? inst.status : "Inactive"} /></td><td className="px-3 py-3.5 text-right"><button type="button" onClick={() => onToggleActive(inst.id, !inst.isActive)} className={smallButton}>{inst.isActive ? "Deactivate" : "Activate"}</button></td></tr>)}{!instructors.length && <tr><td colSpan={4} className="px-3 py-8 text-center text-muted-foreground">No instructors yet.</td></tr>}</tbody></table></div></Panel>
      </section>
      <p className="text-sm text-muted-foreground">Members are customers. Receptionists register and manage them.</p>
    </main>
  );
}

function AssignPage({ instructors, members, sessions, today, onInstructorStatus, onAssign }: { instructors: Instructor[]; members: Member[]; sessions: SessionRecord[]; today: string; onInstructorStatus: (id: string, status: InstructorStatus) => void; onAssign: (assignment: AssignSessionInput) => void }) {
  const [memberId, setMemberId] = useState("");
  const [activity, setActivity] = useState("Yoga & Mobility");
  const [date, setDate] = useState(today);
  const [time, setTime] = useState("10:00 AM");
  const [instructorName, setInstructorName] = useState("");
  const [status, setStatus] = useState<"Confirmed" | "Pending">("Confirmed");
  const activeMemberId = members.some((member) => member.id === memberId) ? memberId : (members[0]?.id ?? "");
  const activeInstructorName = instructors.some((inst) => inst.name === instructorName) ? instructorName : (instructors[0]?.name ?? "");
  const available = (instructor: Instructor) => instructor.status !== "Unavailable" && instructor.status !== "Off Duty" && !sessions.some((session) => session.instructorName === instructor.name && session.date === date && session.time === time && session.status !== "Declined");
  const selectedInstructor = instructors.find((item) => item.name === activeInstructorName);
  const canSubmit = Boolean(activeMemberId && selectedInstructor && available(selectedInstructor));
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!canSubmit || !selectedInstructor) return;
    onAssign({ memberId: activeMemberId, activity, date, time, instructorId: selectedInstructor.id, status });
  }
  return (
    <main className="mx-auto max-w-[1600px] space-y-5 p-4 sm:space-y-6 sm:p-6">
      <section aria-label="Instructor roster" className="grid grid-cols-1 items-stretch gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {instructors.map((inst, index) => <Panel key={inst.id} delay={Math.min(index * 0.035, 0.24)} className="flex h-full flex-col gap-3 p-4"><header><h2 className="text-sm font-bold">{inst.name}</h2><p className="mt-1 text-xs text-muted-foreground">{inst.specialties}</p></header><label className="grid gap-1.5 text-xs font-medium">Status<select aria-label={`${inst.name} status`} value={inst.status} onChange={(event) => onInstructorStatus(inst.id, event.target.value as InstructorStatus)} className="h-9 rounded-md border border-input bg-background px-2 text-sm font-normal outline-none focus-visible:ring-2 focus-visible:ring-ring">{INSTRUCTOR_STATUSES.map((value) => <option key={value}>{value}</option>)}</select></label><div className="mt-auto border-t border-border pt-3 text-xs text-muted-foreground"><p className="font-medium text-foreground">{inst.assignedMembersCount} assigned members</p><p className="mt-1">Open today: {inst.openSlots.join(", ") || "No open slots"}</p></div></Panel>)}
        {!instructors.length && <p className="text-sm text-muted-foreground">No active instructors yet. Add one from the Staff tab.</p>}
      </section>
      <Panel className="p-4 sm:p-5"><h2 className="mb-1 text-base font-bold tracking-tight">Find and assign an available instructor</h2><p className="mb-5 text-sm text-muted-foreground">Only active members and active instructors are listed.</p>
        <form onSubmit={submit} className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          <label className="grid gap-1.5 text-sm font-medium">Member<select required value={activeMemberId} onChange={(event) => setMemberId(event.target.value)} className={fieldClass}>{members.map((member) => <option key={member.id} value={member.id}>{member.name} ({member.id})</option>)}</select></label>
          <label className="grid gap-1.5 text-sm font-medium">Activity<select value={activity} onChange={(event) => setActivity(event.target.value)} className={fieldClass}><option>Yoga & Mobility</option><option>Strength Training</option><option>Cardio HIIT</option><option>Zumba Rhythm</option></select></label>
          <label className="grid gap-1.5 text-sm font-medium">Date<input type="date" min={today} value={date} onChange={(event) => setDate(event.target.value)} className={fieldClass} /></label>
          <label className="grid gap-1.5 text-sm font-medium">Time<select value={time} onChange={(event) => setTime(event.target.value)} className={fieldClass}><option>8:00 AM</option><option>10:00 AM</option><option>4:00 PM</option><option>6:00 PM</option></select></label>
          <label className="grid gap-1.5 text-sm font-medium">Available instructor<select value={activeInstructorName} onChange={(event) => setInstructorName(event.target.value)} className={fieldClass}>{instructors.map((inst) => <option key={inst.id} value={inst.name} disabled={!available(inst)}>{inst.name} — {available(inst) ? "Available" : "Booked or unavailable"}</option>)}</select></label>
          <label className="grid gap-1.5 text-sm font-medium">Booking<select value={status} onChange={(event) => setStatus(event.target.value as "Confirmed" | "Pending")} className={fieldClass}><option value="Confirmed">Confirm now</option><option value="Pending">Hold as pending</option></select></label>
          <div className="md:col-span-2 xl:col-span-3"><button type="submit" disabled={!canSubmit} className={primaryButton}>{status === "Confirmed" ? "Assign instructor and confirm" : "Assign instructor and hold"}</button></div>
        </form>
      </Panel>
    </main>
  );
}

function SchedulePage({ sessions, instructors, onStatus }: { sessions: SessionRecord[]; instructors: Instructor[]; onStatus: (id: string, status: SessionStatus) => void }) {
  const [statusFilter, setStatusFilter] = useState<"All" | SessionStatus>("All");
  const [instructorFilter, setInstructorFilter] = useState("All");
  const filtered = sessions.filter((session) => (statusFilter === "All" || session.status === statusFilter) && (instructorFilter === "All" || session.instructorName === instructorFilter));
  return (
    <main className="mx-auto max-w-[1600px] p-4 sm:p-6"><Panel className="flex flex-col gap-4 p-4 sm:p-5">
      <header className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center"><div><h2 className="text-base font-bold tracking-tight">Session schedule</h2><p className="mt-1 text-sm text-muted-foreground">{filtered.length} sessions matching filters</p></div>
        <div className="flex flex-wrap items-center gap-2"><div className="inline-flex rounded-lg border border-border bg-muted p-1">{(["All", "Confirmed", "Pending", "Completed", "Declined"] as const).map((tab) => <button key={tab} type="button" onClick={() => setStatusFilter(tab)} className={`rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors ${statusFilter === tab ? "bg-background text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"}`}>{tab}</button>)}</div><select aria-label="Filter by instructor" value={instructorFilter} onChange={(event) => setInstructorFilter(event.target.value)} className="h-9 rounded-md border border-input bg-background px-3 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"><option value="All">All instructors</option>{instructors.map((instructor) => <option key={instructor.id}>{instructor.name}</option>)}</select></div>
      </header>
      <div className="overflow-x-auto"><table className="w-full min-w-[760px] border-collapse text-left text-sm"><thead><tr className="border-b border-border text-xs text-muted-foreground"><th className="px-3 py-3 font-medium">Activity</th><th className="px-3 py-3 font-medium">Member</th><th className="px-3 py-3 font-medium">Instructor</th><th className="px-3 py-3 font-medium">Date &amp; time</th><th className="px-3 py-3 font-medium">Status</th><th className="px-3 py-3 text-right font-medium">Action</th></tr></thead><tbody>
        {filtered.length ? filtered.map((session) => <tr key={session.id} className="border-b border-border last:border-0 hover:bg-muted/30"><td className="whitespace-nowrap px-3 py-3.5 font-semibold">{session.activity}</td><td className="whitespace-nowrap px-3 py-3.5">{session.memberName}</td><td className="whitespace-nowrap px-3 py-3.5 text-muted-foreground">{session.instructorName}</td><td className="whitespace-nowrap px-3 py-3.5 tabular-nums text-muted-foreground">{session.date} · {session.time}</td><td className="px-3 py-3.5"><StatusBadge label={session.status} /></td><td className="px-3 py-3.5 text-right"><div className="inline-flex items-center gap-2">{session.status === "Pending" && <><button type="button" onClick={() => onStatus(session.id, "Confirmed")} className="h-7 rounded-md bg-foreground px-2.5 text-xs font-medium text-background hover:bg-foreground/90">Accept</button><button type="button" onClick={() => onStatus(session.id, "Declined")} className="h-7 rounded-md border border-input px-2.5 text-xs font-medium hover:bg-accent">Decline</button></>}{session.status === "Confirmed" && <button type="button" onClick={() => onStatus(session.id, "Completed")} className="h-7 rounded-md border border-input px-2.5 text-xs font-medium hover:bg-accent">Complete</button>}</div></td></tr>) : <tr><td colSpan={6} className="px-3 py-10 text-center text-muted-foreground">No sessions match those filters.</td></tr>}
      </tbody></table></div>
    </Panel></main>
  );
}

function ScannerPage({ members, attendance, onScan }: { members: Member[]; attendance: AttendanceRecord[]; onScan: (value: string) => Promise<{ approved: boolean; message: string }> }) {
  const [identifier, setIdentifier] = useState("");
  const [busy, setBusy] = useState(false);
  const [showCamera, setShowCamera] = useState(false);
  const [last, setLast] = useState<{ approved: boolean; message: string } | null>(null);
  const busyRef = useRef(false);

  async function runScan(value: string) {
    const trimmed = value.trim();
    if (!trimmed || busyRef.current) return;
    busyRef.current = true;
    setBusy(true);
    setLast(await onScan(trimmed));
    setIdentifier("");
    busyRef.current = false;
    setBusy(false);
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    runScan(identifier);
  }

  return (
    <main className="mx-auto max-w-[1600px] space-y-5 p-4 sm:space-y-6 sm:p-6">
      <Panel className="mx-auto max-w-2xl p-5 sm:p-8"><div className="mx-auto flex size-16 items-center justify-center rounded-2xl bg-foreground/10 text-foreground"><QrCode className="size-8" /></div><div className="mt-4 text-center"><h2 className="text-xl font-bold tracking-tight">Member barcode scanner</h2><p className="mt-2 text-sm text-muted-foreground">Scan a member QR with the camera, or enter a member name or ID. Scanning again checks the member out.</p></div>
        <form onSubmit={submit} className="mt-6 grid gap-3 sm:grid-cols-[1fr_auto_auto]"><input autoFocus value={identifier} onChange={(event) => setIdentifier(event.target.value)} placeholder="Enter member ID or name" aria-label="Member ID or name" className="h-11 rounded-md border border-input bg-background px-3 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring" /><button type="submit" disabled={busy} className="inline-flex h-11 items-center justify-center gap-2 rounded-md bg-foreground px-5 text-sm font-semibold text-background transition hover:bg-foreground/90 active:scale-[.98] disabled:opacity-50"><QrCode className="size-4" />{busy ? "Scanning..." : "Scan member"}</button><button type="button" onClick={() => setShowCamera((open) => !open)} className="inline-flex h-11 items-center justify-center gap-2 rounded-md border border-input bg-background px-4 text-sm font-medium transition-colors hover:bg-accent">{showCamera ? <CameraOff className="size-4" /> : <Camera className="size-4" />}{showCamera ? "Stop camera" : "Use camera"}</button></form>
        {showCamera && <div className="mt-4"><CameraScanner onDetect={runScan} /><p className="mt-2 text-center text-xs text-muted-foreground">Hold a member QR inside the frame. The same code is ignored for a few seconds so it won&apos;t check out by accident.</p></div>}
        {last && <div role="status" className={`mt-4 flex items-center justify-center gap-2 rounded-lg px-4 py-3 text-sm font-semibold ${last.approved ? "bg-muted text-foreground" : "bg-destructive/10 text-destructive"}`}>{last.approved ? <Check className="size-4" /> : <ShieldX className="size-4" />}{last.message}</div>}
        <div className="mt-5 border-t border-border pt-4 text-xs text-muted-foreground">{members.length} registered members.</div>
      </Panel>
      <Panel className="p-4 sm:p-5"><div className="mb-4 flex items-center justify-between"><h2 className="text-base font-bold tracking-tight">Latest gate activity</h2><span className="text-xs text-muted-foreground">{attendance.length} records</span></div><AttendanceTable rows={attendance.slice(0, 6)} /></Panel>
    </main>
  );
}

function AttendanceLogsPage({ attendance }: { attendance: AttendanceRecord[] }) {
  const [query, setQuery] = useState("");
  const [resultFilter, setResultFilter] = useState<"All" | "Approved" | "Denied">("All");
  const filtered = attendance.filter((row) => (resultFilter === "All" || row.result === resultFilter) && `${row.memberName} ${row.memberId}`.toLowerCase().includes(query.toLowerCase()));
  return (
    <main className="mx-auto max-w-[1600px] p-4 sm:p-6"><Panel className="p-4 sm:p-5"><header className="mb-4 flex flex-col justify-between gap-3 sm:flex-row sm:items-center"><div><h2 className="text-base font-bold tracking-tight">Attendance logs</h2><p className="mt-1 text-sm text-muted-foreground">Review member entry results from the gate scanner.</p></div><div className="flex flex-col gap-2 sm:flex-row"><label className="relative"><Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search member or ID" aria-label="Search attendance logs" className="h-9 w-full rounded-md border border-input bg-background pl-9 pr-3 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring sm:w-56" /></label><select value={resultFilter} onChange={(event) => setResultFilter(event.target.value as "All" | "Approved" | "Denied")} aria-label="Filter result" className="h-9 rounded-md border border-input bg-background px-3 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"><option>All</option><option>Approved</option><option>Denied</option></select></div></header><p className="mb-3 text-xs text-muted-foreground">Showing {filtered.length} of {attendance.length} records</p><AttendanceTable rows={filtered} /></Panel></main>
  );
}

export default function DashboardPage() {
  const router = useRouter();
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const { resolvedTheme, setTheme } = useTheme();
  const [activeTab, setActiveTab] = useState("dashboard");
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [receptionists, setReceptionists] = useState<Receptionist[]>([]);
  const [instructors, setInstructors] = useState<Instructor[]>([]);
  const [members, setMembers] = useState<Member[]>([]);
  const [sessions, setSessions] = useState<SessionRecord[]>([]);
  const [attendance, setAttendance] = useState<AttendanceRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [toastMessage, setToastMessage] = useState("");
  const reduceMotion = useReducedMotion();

  const loadAll = useCallback(async () => {
    const [s, st, m, se, at] = await Promise.all([
      actions.getStats(),
      actions.getStaff(),
      actions.getMembers(),
      actions.getSessions(),
      actions.getAttendance(),
    ]);

    if (!s.success && s.message === "Unauthorized") {
      router.replace("/");
      return;
    }

    if (s.success) setStats(s.stats);
    if (st.success) {
      setReceptionists(st.receptionists);
      setInstructors(st.instructors);
    }
    if (m.success) setMembers(m.members);
    if (se.success) setSessions(se.sessions);
    if (at.success) setAttendance(at.attendance);

    const failed = [s, st, m, se, at].find((result) => !result.success);
    if (failed) setToastMessage(failed.message);
    setLoading(false);
  }, [router]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  // Live gate feed: refresh stats and scans every 20s while the tab is visible
  useEffect(() => {
    const interval = window.setInterval(async () => {
      if (document.hidden) return;
      const [s, at] = await Promise.all([actions.getStats(), actions.getAttendance()]);
      if (s.success) setStats(s.stats);
      if (at.success) setAttendance(at.attendance);
    }, 20000);
    return () => window.clearInterval(interval);
  }, []);

  useEffect(() => {
    if (!toastMessage) return;
    const timeout = window.setTimeout(() => setToastMessage(""), 2600);
    return () => window.clearTimeout(timeout);
  }, [toastMessage]);

  useEffect(() => {
    if (!mobileNavOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => { if (event.key === "Escape") setMobileNavOpen(false); };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [mobileNavOpen]);

  const pageTitle = navigation.find((item) => item.id === activeTab)?.label ?? "Dashboard";
  function navigateTo(id: string) { setActiveTab(id); setMobileNavOpen(false); }

  // Run an action, toast the server's message, then reload fresh data
  async function run(action: Promise<{ success: boolean; message: string }>) {
    const result = await action;
    setToastMessage(result.message);
    if (result.success) await loadAll();
    return result.success;
  }

  const updateSessionStatus = (id: string, status: SessionStatus) => run(actions.setSessionStatus(id, status));
  const addStaff = (input: AddStaffInput) => run(actions.addStaff(input));
  const toggleStaffActive = (id: string, isActive: boolean) => run(actions.setStaffActive(id, isActive));
  const updateInstructorStatus = (id: string, status: InstructorStatus) => run(actions.setInstructorStatus(id, status));
  const assignSession = (input: AssignSessionInput) => run(actions.assignSession(input));
  const addMember = (input: AddMemberInput) => run(actions.addMember(input));
  const renewMember = (id: string, months: number) => run(actions.renewMember(id, months));
  const removeMember = async (id: string) => {
    if (!window.confirm("Remove this member? Their attendance and session history is kept.")) return false;
    return run(actions.removeMember(id));
  };

  async function scanMember(value: string) {
    const result = await actions.scanMember(value);
    setToastMessage(result.message);
    if (!result.success) return { approved: false, message: result.message };
    await loadAll();
    return { approved: result.approved, message: result.message };
  }

  async function signOut() {
    await actions.logout();
    router.replace("/");
  }

  const body = loading || !stats ? (
    <main className="p-6 text-sm text-muted-foreground">{loading ? "Loading dashboard…" : "Couldn't load data. Please sign in again."}</main>
  ) : activeTab === "dashboard" ? (
    <DashboardOverview
      sessions={sessions}
      attendance={attendance}
      stats={stats}
      onSessionStatus={(session, status) => updateSessionStatus(session.id, status)}
    />
  ) : activeTab === "members" ? (
    <MembersPage members={members} today={stats.today} onAdd={addMember} onRenew={renewMember} onRemove={removeMember} />
  ) : activeTab === "staff" ? (
    <StaffPage receptionists={receptionists} instructors={instructors} onAddStaff={addStaff} onToggleActive={toggleStaffActive} />
  ) : activeTab === "assign" ? (
    <AssignPage
      instructors={instructors.filter((instructor) => instructor.isActive)}
      members={members.filter((member) => member.status === "Active")}
      sessions={sessions}
      today={stats.today}
      onInstructorStatus={updateInstructorStatus}
      onAssign={assignSession}
    />
  ) : activeTab === "schedule" ? (
    <SchedulePage sessions={sessions} instructors={instructors} onStatus={updateSessionStatus} />
  ) : activeTab === "scanner" ? (
    <ScannerPage members={members} attendance={attendance} onScan={scanMember} />
  ) : (
    <AttendanceLogsPage attendance={attendance} />
  );

  return (
    <div className={resolvedTheme === "dark" ? "dark" : ""}>
      <div className="min-h-screen bg-background text-foreground transition-colors duration-300">
        <div className="flex min-h-screen">
          <Sidebar activeTab={activeTab} mobileOpen={mobileNavOpen} adminName={stats?.adminName ?? "Admin"} onNavigate={navigateTo} onClose={() => setMobileNavOpen(false)} />
          <div className="min-w-0 flex-1">
            <header className="sticky top-0 z-20 border-b border-border bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/85">
              <div className="flex h-16 items-center justify-between gap-3 px-4 sm:px-6">
                <div className="flex min-w-0 items-center gap-3"><button type="button" onClick={() => setMobileNavOpen(true)} aria-label="Open navigation menu" aria-expanded={mobileNavOpen} aria-controls="app-sidebar" className="inline-flex size-9 shrink-0 items-center justify-center rounded-md border border-input bg-background text-foreground transition-colors hover:bg-accent lg:hidden"><Menu className="size-5" /></button><h1 className="truncate text-lg font-bold tracking-tight">{pageTitle}</h1></div>
                <div className="flex shrink-0 items-center gap-2 sm:gap-3"><button type="button" onClick={() => setTheme(resolvedTheme === "dark" ? "light" : "dark")} aria-label={resolvedTheme === "dark" ? "Switch to light theme" : "Switch to dark theme"} className="inline-flex size-9 items-center justify-center rounded-md border border-input bg-background transition-colors hover:bg-accent">{resolvedTheme === "dark" ? <Sun className="size-[18px]" /> : <Moon className="size-[18px]" />}</button><button type="button" onClick={signOut} className="h-9 whitespace-nowrap rounded-md border border-input bg-background px-3 text-sm font-medium transition-colors hover:bg-accent sm:px-4">Sign out</button></div>
              </div>
            </header>
            <AnimatePresence mode="wait" initial={false}>
              <motion.div
                key={activeTab}
                initial={reduceMotion ? false : { opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={reduceMotion ? undefined : { opacity: 0, y: -6 }}
                transition={{ duration: reduceMotion ? 0 : 0.22, ease: "easeOut" }}
              >
                {body}
              </motion.div>
            </AnimatePresence>
          </div>
        </div>
        <AnimatePresence>
          {toastMessage && (
            <motion.div
              key="toast"
              role="status"
              aria-live="polite"
              initial={reduceMotion ? false : { opacity: 0, y: 10, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={reduceMotion ? undefined : { opacity: 0, y: 8, scale: 0.98 }}
              transition={{ duration: reduceMotion ? 0 : 0.22, ease: "easeOut" }}
              className="fixed bottom-4 left-4 right-4 z-[70] mx-auto flex max-w-sm items-center gap-2.5 rounded-lg border border-border bg-foreground px-4 py-3 text-sm text-background shadow-xl dark:bg-background dark:text-foreground sm:bottom-5 sm:left-auto sm:right-5"
            >
              <Check className="size-4 shrink-0 text-background dark:text-foreground" />
              <span>{toastMessage}</span>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}