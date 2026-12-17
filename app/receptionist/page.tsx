"use client";

import { useEffect, useMemo, useRef, useState, type FormEvent, type ReactNode, type RefObject } from "react";
import { ArrowLeftRight, Camera, CameraOff, Check, ClipboardList, CreditCard, Download, IdCard, QrCode, Search, ShieldX, UserRound, Users, X } from "lucide-react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { useRouter } from "next/navigation";
import QRCode from "qrcode";
import jsQR from "jsqr";
import {
  checkInMember,
  checkOutMember,
  getReceptionAttendance,
  getReceptionMembers,
  logout,
  registerMember as registerMemberAction,
} from "@/hook/actions";
import type { GateAttendance, GateMember } from "@/hook/types";
import { MEMBER_PLANS, PLAN_LABELS } from "@/lib/gym";
import { calcExpiry } from "@/lib/receptionist";

type MemberStatus = "Active" | "Expired";
type AttendanceResult = "Approved" | "Denied";
type PageView = "scanner" | "logs" | "members";
type BadgeVariant = "success" | "error" | "neutral";

// UI shapes (display-ready strings). API data is mapped into these below.
type Member = { id: string; name: string; plan: string; expiryDate: string; status: MemberStatus; photoUrl?: string };
type AttendanceRecord = {
  id: string;
  memberName: string;
  memberId: string;
  date: string;
  checkIn: string;
  checkOut: string;
  result: AttendanceResult;
};
type NewMember = { name: string; plan: string };

const PAGE_TABS: { id: PageView; label: string; icon: typeof QrCode }[] = [
  { id: "scanner", label: "Scanner & register", icon: QrCode },
  { id: "logs", label: "Attendance logs", icon: ClipboardList },
  { id: "members", label: "Members directory", icon: Users },
];

/* ---------- formatting + API -> UI mapping ---------- */
const fmtDate = (d: string | Date) =>
  new Date(d).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
const fmtTime = (d: string | Date) =>
  new Date(d).toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit" });

const toMember = (m: GateMember): Member => ({
  id: m.id,
  name: m.name,
  plan: PLAN_LABELS[m.plan],
  expiryDate: fmtDate(m.expiresAt),
  status: m.status,
});

const toRecord = (a: GateAttendance): AttendanceRecord => ({
  id: a.id,
  memberName: a.memberName,
  memberId: a.memberId,
  date: fmtDate(a.checkIn),
  checkIn: fmtTime(a.checkIn),
  checkOut: a.result === "Denied" ? "—" : a.checkOut ? fmtTime(a.checkOut) : "On floor",
  result: a.result,
});

/* ---------- presentational pieces ---------- */
function Panel({ children, className = "" }: { children: ReactNode; className?: string }) {
  const reduceMotion = useReducedMotion();
  return (
    <motion.section
      initial={reduceMotion ? false : { opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: reduceMotion ? 0 : 0.28, ease: "easeOut" }}
      className={`rounded-xl border border-border bg-card text-card-foreground shadow-sm ${className}`}
    >
      {children}
    </motion.section>
  );
}

function getInitials(name: string) {
  return name.trim().split(/\s+/).slice(0, 2).map((p) => p[0]?.toUpperCase() ?? "").join("");
}

function MemberAvatar({ name, photoUrl }: { name: string; photoUrl?: string }) {
  return (
    <div className="flex size-14 shrink-0 items-center justify-center overflow-hidden rounded-full border border-border bg-muted text-sm font-semibold text-muted-foreground">
      {photoUrl ? <img src={photoUrl} alt="" className="size-full object-cover" /> : getInitials(name)}
    </div>
  );
}

function StatusBadge({ label, variant = "neutral" }: { label: string; variant?: BadgeVariant }) {
  const tone =
    variant === "success"
      ? "bg-secondary text-secondary-foreground"
      : variant === "error"
        ? "bg-destructive/10 text-destructive"
        : "bg-muted text-muted-foreground";
  return (
    <span className={`inline-flex items-center whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-medium ${tone}`}>{label}</span>
  );
}

function ForgeFitPassCard({ member, compact = false }: { member: Member; compact?: boolean }) {
  return (
    <article className={`relative overflow-hidden rounded-2xl border border-border bg-foreground text-background shadow-sm ${compact ? "p-4" : "p-5 sm:p-6"}`}>
      <div className="pointer-events-none absolute -right-8 -top-8 size-32 rounded-full border border-background/10" />
      <div className="pointer-events-none absolute -bottom-12 right-20 size-36 rounded-full border border-background/10" />
      <header className="relative flex items-center justify-between gap-3">
        <div className="flex items-center gap-2 font-semibold tracking-wide">
          <CreditCard className="size-4" /> ForgeFit Pass
        </div>
        <QrCode className="size-5 opacity-80" aria-hidden="true" />
      </header>
      <div className="relative mt-6 flex items-end justify-between gap-4">
        <div className="min-w-0">
          <p className="truncate text-lg font-semibold">{member.name}</p>
          <p className="mt-1 font-mono text-xs opacity-75">{member.id}</p>
          <p className="mt-4 text-xs opacity-75">{member.plan}</p>
          <p className="mt-1 text-sm font-medium">Valid through {member.expiryDate}</p>
        </div>
        <StatusBadge label={member.status} variant={member.status === "Active" ? "success" : "error"} />
      </div>
    </article>
  );
}

const attendanceVariant = (r: AttendanceResult): BadgeVariant => (r === "Approved" ? "success" : "error");

function AttendanceTable({
  rows,
  includeDate = false,
  emptyMessage = "No attendance records found.",
}: {
  rows: AttendanceRecord[];
  includeDate?: boolean;
  emptyMessage?: string;
}) {
  return (
    <div className="w-full overflow-x-auto">
      <table className="w-full min-w-[620px] border-collapse text-left text-sm">
        <thead>
          <tr className="border-b border-border text-xs text-muted-foreground">
            <th className="px-3 py-3 font-medium">Member</th>
            <th className="px-3 py-3 font-medium">ID</th>
            {includeDate && <th className="px-3 py-3 font-medium">Date</th>}
            <th className="px-3 py-3 font-medium">Check-in</th>
            <th className="px-3 py-3 font-medium">Check-out</th>
            <th className="px-3 py-3 font-medium">Result</th>
          </tr>
        </thead>
        <tbody>
          {rows.length ? (
            rows.map((row) => (
              <tr key={row.id} className="border-b border-border last:border-0 hover:bg-muted/40">
                <td className="whitespace-nowrap px-3 py-3 font-medium">{row.memberName}</td>
                <td className="whitespace-nowrap px-3 py-3 font-mono text-xs text-muted-foreground">{row.memberId}</td>
                {includeDate && <td className="whitespace-nowrap px-3 py-3 text-muted-foreground">{row.date}</td>}
                <td className="whitespace-nowrap px-3 py-3 tabular-nums">{row.checkIn}</td>
                <td className="whitespace-nowrap px-3 py-3 text-muted-foreground">{row.checkOut === "On floor" ? "—" : row.checkOut}</td>
                <td className="px-3 py-3"><StatusBadge label={row.result} variant={attendanceVariant(row.result)} /></td>
              </tr>
            ))
          ) : (
            <tr>
              <td colSpan={includeDate ? 6 : 5} className="px-3 py-8 text-center text-muted-foreground">{emptyMessage}</td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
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

function QrModal({ member, onClose }: { member: Member; onClose: () => void }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label={`QR code for ${member.name}`}
        onClick={(e) => e.stopPropagation()}
        className="flex w-full max-w-sm flex-col items-center gap-4 rounded-xl border border-border bg-card p-6 text-card-foreground shadow-xl"
      >
        <div className="text-center">
          <h2 className="text-base font-semibold tracking-tight">{member.name}</h2>
          <p className="mt-1 font-mono text-xs text-muted-foreground">{member.id}</p>
        </div>
        <QrCanvas value={member.id} canvasRef={canvasRef} />
        <p className="text-center text-xs text-muted-foreground">This QR only contains the member ID. Scan it at the gate.</p>
        <div className="flex w-full gap-2">
          <button type="button" onClick={() => downloadQr(canvasRef.current, member.id)} className="inline-flex h-10 flex-1 items-center justify-center gap-2 rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90">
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

/* ---------- camera scanner (jsQR on video frames) ---------- */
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
        if (code?.data) {
          stopped = true;
          onDetectRef.current(code.data.trim());
          return;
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
    <div className="relative overflow-hidden rounded-lg border border-border bg-black">
      <video ref={videoRef} playsInline muted className="aspect-video w-full object-cover" />
      <div className="pointer-events-none absolute inset-0 m-auto size-40 rounded-lg border-2 border-white/70" />
    </div>
  );
}

/* ---------- views ---------- */
function ScannerAndMembersView({
  members,
  attendance,
  lastIssuedMemberId,
  onRegister,
  onCheckIn,
  onCheckOut,
  onDeniedScan,
  showToast,
}: {
  members: Member[];
  attendance: AttendanceRecord[];
  lastIssuedMemberId: string;
  onRegister: (input: NewMember) => Promise<Member | null>;
  onCheckIn: (member: Member) => void;
  onCheckOut: (member: Member) => void;
  onDeniedScan: (member: Member) => void;
  showToast: (message: string, tone?: "success" | "error") => void;
}) {
  const [scanInput, setScanInput] = useState("");
  const [scannedMemberId, setScannedMemberId] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [fullName, setFullName] = useState("");
  const [plan, setPlan] = useState<string>(MEMBER_PLANS[0]);
  const [submitting, setSubmitting] = useState(false);
  const [showCamera, setShowCamera] = useState(false);
  const [issuedMember, setIssuedMember] = useState<Member | null>(null);

  const calculatedExpiry = useMemo(() => fmtDate(calcExpiry(plan)), [plan]);

  const verifiedMember = useMemo(
    () => members.find((m) => m.id.toLowerCase() === scannedMemberId.toLowerCase()),
    [members, scannedMemberId],
  );
  const previewMember = useMemo(
    () => members.find((m) => m.id === lastIssuedMemberId) ?? members[0],
    [members, lastIssuedMemberId],
  );
  const filteredAttendance = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return attendance;
    return attendance.filter((r) => r.memberName.toLowerCase().includes(q) || r.memberId.toLowerCase().includes(q));
  }, [attendance, searchQuery]);

  const handleScan = (rawValue: string) => {
    const q = rawValue.trim().toLowerCase();
    if (!q) return;
    const found = members.find((m) => m.id.toLowerCase() === q || m.name.toLowerCase().includes(q));
    if (!found) {
      showToast(`No member found for “${rawValue.trim()}”`, "error");
      return;
    }
    setScannedMemberId(found.id);
    setScanInput(found.id);
    if (found.status === "Expired") onDeniedScan(found);
    else showToast(`Verified ${found.name} (${found.id})`);
  };

  const handleRegister = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!fullName.trim() || submitting) return;
    setSubmitting(true);
    const created = await onRegister({ name: fullName.trim(), plan });
    setSubmitting(false);
    if (!created) return;
    setFullName("");
    setScanInput(created.id);
    setScannedMemberId(created.id);
    setIssuedMember(created);
  };

  const isExpired = verifiedMember?.status === "Expired";

  return (
    <div className="space-y-5 sm:space-y-6">
      <section className="grid grid-cols-1 items-stretch gap-4 xl:grid-cols-2">
        <Panel className="flex h-full flex-col gap-4 p-4 sm:p-5">
          <header>
            <h2 className="text-base font-semibold tracking-tight">Barcode and ID lookup</h2>
            <p className="mt-1 text-sm text-muted-foreground">Scan a member QR with the camera or search by name or ID.</p>
          </header>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleScan(scanInput);
            }}
            className="flex flex-col items-stretch gap-3 sm:flex-row sm:items-end"
          >
            <label className="flex min-w-0 flex-1 flex-col gap-1.5 text-sm font-medium">
              Member ID or barcode
              <span className="relative flex items-center">
                <QrCode className="pointer-events-none absolute left-3 size-4 text-muted-foreground" aria-hidden="true" />
                <input
                  id="scan-input"
                  type="text"
                  autoFocus
                  value={scanInput}
                  onChange={(e) => setScanInput(e.target.value)}
                  placeholder="FF-2026-0000"
                  className="h-10 w-full rounded-md border border-input bg-background pl-9 pr-3 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
                />
              </span>
            </label>
            <button type="submit" className="inline-flex h-10 items-center justify-center gap-2 rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90">
              <QrCode className="size-4" /> Scan
            </button>
            <button
              type="button"
              onClick={() => setShowCamera((s) => !s)}
              className="inline-flex h-10 items-center justify-center gap-2 rounded-md border border-input bg-background px-4 text-sm font-medium transition-colors hover:bg-accent"
            >
              {showCamera ? <CameraOff className="size-4" /> : <Camera className="size-4" />}
              {showCamera ? "Stop camera" : "Use camera"}
            </button>
          </form>
          {showCamera && (
            <CameraScanner
              onDetect={(text) => {
                setShowCamera(false); // unmounting the scanner releases the camera
                handleScan(text);
              }}
            />
          )}
        </Panel>

        <Panel className="flex h-full flex-col gap-4 p-4 sm:p-5">
          <header className="flex min-w-0 items-start justify-between gap-4">
            <div className="flex min-w-0 items-center gap-3">
              {verifiedMember ? <MemberAvatar name={verifiedMember.name} photoUrl={verifiedMember.photoUrl} /> : <div className="size-14 rounded-full bg-muted" />}
              <div className="min-w-0">
                <h2 className="truncate text-base font-semibold tracking-tight">{verifiedMember?.name ?? "No member selected"}</h2>
                {verifiedMember && <p className="mt-0.5 font-mono text-xs text-muted-foreground">{verifiedMember.id}</p>}
                {verifiedMember && <p className="mt-1 truncate text-xs text-muted-foreground">{verifiedMember.plan} · {isExpired ? "Expired" : "Expires"} {verifiedMember.expiryDate}</p>}
              </div>
            </div>
            {verifiedMember && <StatusBadge label={isExpired ? "Denied" : "Approved"} variant={isExpired ? "error" : "success"} />}
          </header>
          <div className="mt-auto flex flex-wrap items-center gap-2 border-t border-border pt-4">
            <button
              type="button"
              disabled={!verifiedMember}
              onClick={() => verifiedMember && onCheckOut(verifiedMember)}
              className="inline-flex h-10 items-center justify-center gap-2 rounded-md border border-input bg-background px-4 text-sm font-medium transition-colors hover:bg-accent disabled:cursor-not-allowed disabled:opacity-50"
            >
              <ArrowLeftRight className="size-4" /> Record check-out
            </button>
            <button
              type="button"
              disabled={!verifiedMember || isExpired}
              onClick={() => verifiedMember && onCheckIn(verifiedMember)}
              className="inline-flex h-10 items-center justify-center gap-2 rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Check className="size-4" /> Record check-in
            </button>
          </div>
        </Panel>
      </section>

      <Panel className="flex flex-col gap-4 p-4 sm:p-5">
        <header className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <div>
            <h2 className="text-base font-semibold tracking-tight">Daily attendance</h2>
            <p className="mt-1 text-sm text-muted-foreground">Search recent gate activity by member or ID.</p>
          </div>
          <label className="relative w-full sm:w-64">
            <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search member or ID..."
              aria-label="Search daily attendance"
              className="h-10 w-full rounded-md border border-input bg-background pl-9 pr-3 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
            />
          </label>
        </header>
        <AttendanceTable rows={filteredAttendance} emptyMessage={searchQuery ? `No attendance logs match “${searchQuery}”.` : "No attendance records yet."} />
      </Panel>

      <section className="grid grid-cols-1 items-stretch gap-4 xl:grid-cols-2">
        <Panel className="p-4 sm:p-5">
          <header className="mb-4">
            <h2 className="text-base font-semibold tracking-tight">Register new member</h2>
            <p className="mt-1 text-sm text-muted-foreground">Create a profile and issue a digital ForgeFit pass with a QR code.</p>
          </header>
          <form onSubmit={handleRegister} className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <label className="flex flex-col gap-1.5 text-sm font-medium sm:col-span-2">
              Full name
              <input
                type="text"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="e.g. Mateo Alvarez"
                required
                className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm font-normal outline-none focus-visible:ring-2 focus-visible:ring-ring"
              />
            </label>
            <label className="flex flex-col gap-1.5 text-sm font-medium sm:col-span-2">
              Plan
              <select value={plan} onChange={(e) => setPlan(e.target.value)} className="h-10 rounded-md border border-input bg-background px-3 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring">
                {MEMBER_PLANS.map((p) => <option key={p} value={p}>{PLAN_LABELS[p]}</option>)}
              </select>
            </label>
            <div className="flex items-center justify-between gap-3 rounded-lg border border-border bg-muted/50 px-3 py-2.5 text-sm sm:col-span-2">
              <span className="text-muted-foreground">Calculated expiry</span>
              <span className="font-medium tabular-nums">{calculatedExpiry}</span>
            </div>
            <div className="sm:col-span-2">
              <button type="submit" disabled={submitting} className="inline-flex h-10 items-center justify-center gap-2 rounded-md bg-primary px-5 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90 disabled:cursor-not-allowed disabled:opacity-50">
                <UserRound className="size-4" /> {submitting ? "Registering…" : "Register member & issue pass"}
              </button>
            </div>
          </form>
        </Panel>
        <Panel className="flex flex-col gap-4 p-4 sm:p-5">
          <h2 className="text-base font-semibold tracking-tight">Membership card preview</h2>
          {previewMember ? (
            <>
              <ForgeFitPassCard member={previewMember} compact />
              <button
                type="button"
                onClick={() => setIssuedMember(previewMember)}
                className="inline-flex h-10 items-center justify-center gap-2 rounded-md border border-input bg-background px-4 text-sm font-medium transition-colors hover:bg-accent"
              >
                <QrCode className="size-4" /> Show QR code
              </button>
            </>
          ) : (
            <p className="text-sm text-muted-foreground">Register a member to preview their pass.</p>
          )}
        </Panel>
      </section>

      {issuedMember && <QrModal member={issuedMember} onClose={() => setIssuedMember(null)} />}
    </div>
  );
}

function AttendanceLogsView({ attendance }: { attendance: AttendanceRecord[] }) {
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<"All" | AttendanceResult | "On floor">("All");
  const filtered = useMemo(() => {
    const n = query.trim().toLowerCase();
    return attendance.filter((r) => {
      const matchesQuery = !n || `${r.memberName} ${r.memberId}`.toLowerCase().includes(n);
      const matchesFilter = filter === "All" || (filter === "On floor" ? r.checkOut === "On floor" : r.result === filter);
      return matchesQuery && matchesFilter;
    });
  }, [attendance, filter, query]);
  const filters: ("All" | AttendanceResult | "On floor")[] = ["All", "Approved", "Denied", "On floor"];

  return (
    <Panel className="flex flex-col gap-4 p-4 sm:p-5">
      <header className="flex flex-col justify-between gap-3 md:flex-row md:items-center">
        <div>
          <h2 className="text-base font-semibold tracking-tight">Attendance logs</h2>
          <p className="mt-1 text-sm text-muted-foreground">{filtered.length} gate entries match your filters.</p>
        </div>
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          <div className="inline-flex w-fit flex-wrap gap-1 rounded-lg border border-border bg-muted p-1" role="group" aria-label="Filter attendance results">
            {filters.map((tab) => (
              <button key={tab} type="button" onClick={() => setFilter(tab)} className={`rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors ${filter === tab ? "bg-background text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"}`}>
                {tab}
              </button>
            ))}
          </div>
          <label className="relative w-full sm:w-56">
            <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
            <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search member or ID..." aria-label="Search attendance logs" className="h-9 w-full rounded-md border border-input bg-background pl-9 pr-3 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring" />
          </label>
        </div>
      </header>
      <AttendanceTable rows={filtered} includeDate emptyMessage={query ? `No attendance logs match “${query}”.` : "No attendance records yet."} />
    </Panel>
  );
}

function MembersDirectoryView({
  members,
  onCheckIn,
  onOpenScanner,
}: {
  members: Member[];
  onCheckIn: (member: Member) => void;
  onOpenScanner: () => void;
}) {
  const [query, setQuery] = useState("");
  const [selectedPassMember, setSelectedPassMember] = useState<Member | null>(null);
  const [qrMember, setQrMember] = useState<Member | null>(null);
  const filtered = useMemo(() => {
    const n = query.trim().toLowerCase();
    return members.filter((m) => !n || `${m.name} ${m.id}`.toLowerCase().includes(n));
  }, [members, query]);
  const passMember = selectedPassMember ?? members[0];

  return (
    <div className="grid grid-cols-1 items-start gap-4 xl:grid-cols-12">
      <Panel className="flex flex-col gap-4 p-4 sm:p-5 xl:col-span-8">
        <header className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <div>
            <h2 className="text-base font-semibold tracking-tight">Registered members</h2>
            <p className="mt-1 text-sm text-muted-foreground">{filtered.length} members in this directory.</p>
          </div>
          <label className="relative w-full sm:w-64">
            <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
            <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search member or ID..." aria-label="Search registered members" className="h-10 w-full rounded-md border border-input bg-background pl-9 pr-3 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring" />
          </label>
        </header>
        <div className="w-full overflow-x-auto">
          <table className="w-full min-w-[650px] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-border text-xs text-muted-foreground">
                <th className="px-3 py-3 font-medium">Member</th>
                <th className="px-3 py-3 font-medium">Plan</th>
                <th className="px-3 py-3 font-medium">Expires</th>
                <th className="px-3 py-3 font-medium">Status</th>
                <th className="px-3 py-3 text-right font-medium">Actions</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((member) => (
                <tr key={member.id} className="border-b border-border last:border-0 hover:bg-muted/40">
                  <td className="whitespace-nowrap px-3 py-3">
                    <div className="flex items-center gap-3">
                      <MemberAvatar name={member.name} photoUrl={member.photoUrl} />
                      <div>
                        <p className="font-medium">{member.name}</p>
                        <p className="mt-0.5 font-mono text-xs text-muted-foreground">{member.id}</p>
                      </div>
                    </div>
                  </td>
                  <td className="whitespace-nowrap px-3 py-3 text-muted-foreground">{member.plan}</td>
                  <td className="whitespace-nowrap px-3 py-3 tabular-nums text-muted-foreground">{member.expiryDate}</td>
                  <td className="px-3 py-3"><StatusBadge label={member.status} variant={member.status === "Active" ? "success" : "error"} /></td>
                  <td className="whitespace-nowrap px-3 py-3 text-right">
                    <div className="inline-flex items-center gap-2">
                      <button type="button" onClick={() => setSelectedPassMember(member)} className="h-8 rounded-md border border-input bg-background px-2.5 text-xs font-medium transition-colors hover:bg-accent">Pass</button>
                      <button type="button" onClick={() => setQrMember(member)} className="h-8 rounded-md border border-input bg-background px-2.5 text-xs font-medium transition-colors hover:bg-accent">QR</button>
                      <button type="button" disabled={member.status === "Expired"} onClick={() => onCheckIn(member)} className="h-8 rounded-md bg-primary px-2.5 text-xs font-medium text-primary-foreground transition-colors hover:bg-primary/90 disabled:cursor-not-allowed disabled:opacity-50">Check in</button>
                    </div>
                  </td>
                </tr>
              ))}
              {!filtered.length && <tr><td colSpan={5} className="px-3 py-8 text-center text-sm text-muted-foreground">No members match that search.</td></tr>}
            </tbody>
          </table>
        </div>
      </Panel>
      <aside className="flex flex-col gap-4 xl:col-span-4">
        {passMember ? <ForgeFitPassCard member={passMember} compact /> : <Panel className="p-4 text-sm text-muted-foreground">No member pass to preview.</Panel>}
        <button type="button" onClick={onOpenScanner} className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-md border border-input bg-background px-4 text-sm font-medium transition-colors hover:bg-accent">
          <QrCode className="size-4" /> Open Barcode Scanner
        </button>
      </aside>
      {qrMember && <QrModal member={qrMember} onClose={() => setQrMember(null)} />}
    </div>
  );
}

/* ---------- page ---------- */
export default function ReceptionistPage() {
  const router = useRouter();
  const [view, setView] = useState<PageView>("scanner");
  const [members, setMembers] = useState<Member[]>([]);
  const [attendance, setAttendance] = useState<AttendanceRecord[]>([]);
  const [lastIssuedMemberId, setLastIssuedMemberId] = useState("");
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState<{ message: string; tone: "success" | "error" } | null>(null);
  const reduceMotion = useReducedMotion();

  const showToast = (message: string, tone: "success" | "error" = "success") => setToast({ message, tone });

  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(null), 2800);
    return () => window.clearTimeout(t);
  }, [toast]);

  useEffect(() => {
    (async () => {
      const [m, a] = await Promise.all([getReceptionMembers(), getReceptionAttendance()]);
      if (!m.success && m.message === "Unauthorized") {
        router.replace("/");
        return;
      }
      if (m.success) setMembers(m.members.map(toMember));
      else setToast({ message: m.message, tone: "error" });
      if (a.success) setAttendance(a.attendance.map(toRecord));
      else setToast({ message: a.message, tone: "error" });
      setLoading(false);
    })();
  }, [router]);

  // Keep the gate feed fresh when other staff scan members: refresh every 20s while the tab is visible
  useEffect(() => {
    const interval = window.setInterval(async () => {
      if (document.hidden) return;
      const [m, a] = await Promise.all([getReceptionMembers(), getReceptionAttendance()]);
      if (m.success) setMembers(m.members.map(toMember));
      if (a.success) setAttendance(a.attendance.map(toRecord));
    }, 20000);
    return () => window.clearInterval(interval);
  }, []);

  const registerMember = async (input: NewMember) => {
    const res = await registerMemberAction(input);
    if (!res.success) {
      showToast(res.message, "error");
      return null;
    }
    const created = toMember(res.member);
    setMembers((prev) => [created, ...prev]);
    setLastIssuedMemberId(created.id);
    showToast(`${created.name} registered and pass issued`);
    return created;
  };

  // The server decides Approved/Denied, so one handler covers check-ins and denied scans.
  const recordCheckIn = async (member: Member) => {
    const res = await checkInMember(member.id);
    if (!res.success) {
      showToast(res.message, "error");
      return;
    }
    setAttendance((prev) => [toRecord(res.record), ...prev]);
    if (res.approved) showToast(`Check-in recorded for ${member.name}`);
    else showToast(`${member.name} has an expired membership — access denied`, "error");
  };

  const recordCheckOut = async (member: Member) => {
    const res = await checkOutMember(member.id);
    if (!res.success) {
      showToast(res.message, "error");
      return;
    }
    const updated = toRecord(res.record);
    setAttendance((prev) => prev.map((r) => (r.id === updated.id ? updated : r)));
    showToast(`Check-out recorded for ${member.name}`);
  };

  const signOut = async () => {
    await logout();
    router.replace("/");
  };

  const body =
    view === "scanner" ? (
      <ScannerAndMembersView
        members={members}
        attendance={attendance}
        lastIssuedMemberId={lastIssuedMemberId}
        onRegister={registerMember}
        onCheckIn={recordCheckIn}
        onCheckOut={recordCheckOut}
        onDeniedScan={recordCheckIn}
        showToast={showToast}
      />
    ) : view === "logs" ? (
      <AttendanceLogsView attendance={attendance} />
    ) : (
      <MembersDirectoryView members={members} onCheckIn={recordCheckIn} onOpenScanner={() => setView("scanner")} />
    );

  return (
    <main className="min-h-screen bg-background text-foreground">
      <div className="mx-auto max-w-[1600px] space-y-5 p-4 sm:space-y-6 sm:p-6">
        <header className="space-y-4 border-b border-border pb-4 sm:flex sm:items-end sm:justify-between sm:gap-6 sm:space-y-0">
          <div>
            <div className="flex items-center gap-2 text-sm font-medium text-muted-foreground"><IdCard className="size-4" /> ForgeFit Reception</div>
            <h1 className="mt-1 text-2xl font-bold tracking-tight">Member operations</h1>
            <p className="mt-1 text-sm text-muted-foreground">Scan members, review attendance, and manage issued passes.</p>
          </div>
          <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row sm:items-center">
            <nav aria-label="Member operations" className="flex w-full gap-1 overflow-x-auto rounded-lg border border-border bg-muted p-1 sm:w-auto">
              {PAGE_TABS.map(({ id, label, icon: Icon }) => (
                <button key={id} type="button" aria-current={view === id ? "page" : undefined} onClick={() => setView(id)} className={`inline-flex min-h-10 shrink-0 items-center justify-center gap-2 rounded-md px-3 text-xs font-medium transition-colors sm:text-sm ${view === id ? "bg-background text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"}`}>
                  <Icon className="size-4" /> {label}
                </button>
              ))}
            </nav>
            <button type="button" onClick={signOut} className="h-10 whitespace-nowrap rounded-md border border-input bg-background px-4 text-sm font-medium transition-colors hover:bg-accent">
              Sign out
            </button>
          </div>
        </header>

        {loading ? (
          <p className="py-10 text-center text-sm text-muted-foreground">Loading…</p>
        ) : (
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={view}
              initial={reduceMotion ? false : { opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={reduceMotion ? undefined : { opacity: 0, y: -6 }}
              transition={{ duration: reduceMotion ? 0 : 0.2, ease: "easeOut" }}
            >
              {body}
            </motion.div>
          </AnimatePresence>
        )}

        <AnimatePresence>
          {toast && (
            <motion.div
              key="toast"
              role="status"
              aria-live="polite"
              initial={reduceMotion ? false : { opacity: 0, y: 10, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={reduceMotion ? undefined : { opacity: 0, y: 8, scale: 0.98 }}
              transition={{ duration: reduceMotion ? 0 : 0.2, ease: "easeOut" }}
              className={`fixed bottom-4 left-4 right-4 z-[60] mx-auto flex max-w-sm items-center gap-3 rounded-lg border border-border px-4 py-3 text-sm shadow-xl sm:bottom-5 sm:left-auto sm:right-5 ${toast.tone === "error" ? "bg-destructive text-destructive-foreground" : "bg-foreground text-background"}`}
            >
              {toast.tone === "error" ? <ShieldX className="size-4 shrink-0" /> : <Check className="size-4 shrink-0" />}
              <span>{toast.message}</span>
              <button type="button" onClick={() => setToast(null)} aria-label="Dismiss notification" className="ml-auto rounded p-1 opacity-80 transition-opacity hover:opacity-100"><X className="size-4" /></button>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </main>
  );
}