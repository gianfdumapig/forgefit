'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  Zap,
  Calendar,
  CalendarDays,
  Users,
  IdCard,
  Menu,
  Moon,
  Sun,
  CalendarCheck,
  ChevronLeft,
  ChevronRight,
  Clock,
  Radio,
  QrCode,
  type LucideIcon,
} from 'lucide-react';
import * as actions from '@/hook/actions';
import type {
  AssignedMember,
  InstructorProfile,
  InstructorSession,
  InstructorStatus,
  SessionStatus,
} from '@/hook/types';
import { INSTRUCTOR_STATUSES, PLAN_LABELS, TIME_SLOTS, todayStr } from '@/lib/gym';

type ActiveTab = 'sessions' | 'calendar' | 'members' | 'idcard';

const TAB_TITLES: Record<ActiveTab, string> = {
  sessions: 'My Sessions',
  calendar: 'Calendar & Tracker',
  members: 'Assigned Members',
  idcard: 'ID Card',
};

const NAV_ITEMS: { id: ActiveTab; label: string; icon: LucideIcon }[] = [
  { id: 'sessions', label: 'My Sessions', icon: Calendar },
  { id: 'calendar', label: 'Calendar & Tracker', icon: CalendarDays },
  { id: 'members', label: 'Assigned Members', icon: Users },
  { id: 'idcard', label: 'ID Card', icon: IdCard },
];

/* ---------- date + stats helpers (dates are "YYYY-MM-DD" strings, math is done in UTC) ---------- */
const SLOT_ORDER: readonly string[] = TIME_SLOTS;
const slotIndex = (time: string) => SLOT_ORDER.indexOf(time);
const byWhen = (a: { date: string; time: string }, b: { date: string; time: string }) =>
  a.date === b.date ? slotIndex(a.time) - slotIndex(b.time) : a.date < b.date ? -1 : 1;

const pad = (n: number) => String(n).padStart(2, '0');
const toYmd = (year: number, month: number, day: number) => `${year}-${pad(month + 1)}-${pad(day)}`; // month is 0-based
const fmtDay = (date: string, options: Intl.DateTimeFormatOptions) =>
  new Date(`${date}T00:00:00Z`).toLocaleDateString('en-US', { ...options, timeZone: 'UTC' });
const whenLabel = (date: string, time: string, today: string) =>
  date === today ? `Today, ${time}` : `${fmtDay(date, { month: 'short', day: 'numeric' })}, ${time}`;
const addDays = (date: string, days: number) =>
  new Date(Date.parse(`${date}T00:00:00Z`) + days * 86400000).toISOString().slice(0, 10);
const getInitials = (name: string) =>
  name.trim().split(/\s+/).slice(0, 2).map((part) => part[0]?.toUpperCase() ?? '').join('');

function summarize(sessions: InstructorSession[], today: string) {
  const completed = sessions.filter((s) => s.status === 'Completed');
  return {
    completed: completed.length,
    upcoming: sessions.filter((s) => s.status === 'Confirmed' && s.date >= today).length,
    trained: new Set(completed.map((s) => s.memberId)).size,
  };
}

function streaks(days: Set<string>, today: string) {
  // The current streak stays alive until a full day passes with no completed session
  let current = 0;
  let cursor = days.has(today) ? today : addDays(today, -1);
  while (days.has(cursor)) {
    current += 1;
    cursor = addDays(cursor, -1);
  }
  let best = 0;
  let run = 0;
  let previous = '';
  for (const day of [...days].sort()) {
    run = previous && addDays(previous, 1) === day ? run + 1 : 1;
    best = Math.max(best, run);
    previous = day;
  }
  return { current, best };
}

/* ---------- panels ---------- */
function StatCard({ label, value }: { label: string; value: string }) {
  return <article className="flex flex-col gap-1 rounded-md border border-light-border dark:border-dark-border bg-light-surface dark:bg-dark-surface p-4"><span className="text-[13px] leading-[18px] text-light-on-surface-variant dark:text-dark-on-surface-variant">{label}</span><p className="font-headline text-[28px] lg:text-[34px] font-bold tabular-nums">{value}</p></article>;
}

function CalendarTrackerPanel({
  sessions,
  members,
  today,
  coachName,
}: {
  sessions: InstructorSession[];
  members: AssignedMember[];
  today: string;
  coachName: string;
}) {
  const todayYear = Number(today.slice(0, 4));
  const todayMonth = Number(today.slice(5, 7)) - 1;
  const [view, setView] = useState({ year: todayYear, month: todayMonth });
  const [selectedDate, setSelectedDate] = useState(today);
  const [roleView, setRoleView] = useState<'member' | 'instructor'>('instructor');
  const [memberId, setMemberId] = useState('');
  const [year, setYear] = useState(todayYear);

  const byDate = useMemo(() => {
    const map = new Map<string, InstructorSession[]>();
    sessions.forEach((session) => {
      if (session.status === 'Declined') return;
      map.set(session.date, [...(map.get(session.date) ?? []), session]);
    });
    return map;
  }, [sessions]);
  const trainingDays = useMemo(
    () => new Set(sessions.filter((s) => s.status === 'Completed').map((s) => s.date)),
    [sessions],
  );

  const { current, best } = streaks(trainingDays, today);
  const yearDays = [...trainingDays].filter((d) => d.startsWith(`${todayYear}-`)).length;
  const monthDays = [...trainingDays].filter((d) => d.startsWith(today.slice(0, 7))).length;
  const summary = summarize(sessions, today);

  const monthLabel = fmtDay(toYmd(view.year, view.month, 1), { month: 'short' });
  const firstWeekday = new Date(Date.UTC(view.year, view.month, 1)).getUTCDay();
  const daysInMonth = new Date(Date.UTC(view.year, view.month + 1, 0)).getUTCDate();
  const cells: (number | null)[] = [
    ...Array.from({ length: firstWeekday }, () => null),
    ...Array.from({ length: daysInMonth }, (_, index) => index + 1),
  ];

  const shiftMonth = (delta: number) => {
    const next = new Date(Date.UTC(view.year, view.month + delta, 1));
    const nextView = { year: next.getUTCFullYear(), month: next.getUTCMonth() };
    setView(nextView);
    setSelectedDate(
      nextView.year === todayYear && nextView.month === todayMonth ? today : toYmd(nextView.year, nextView.month, 1),
    );
  };

  const selectedSessions = [...(byDate.get(selectedDate) ?? [])].sort(byWhen);
  const statusColor: Record<SessionStatus, string> = {
    Completed: 'text-info',
    Confirmed: 'text-accent',
    Pending: 'text-warning',
    Declined: 'text-light-on-surface-variant',
  };

  const activeMemberId = members.some((m) => m.id === memberId) ? memberId : (members[0]?.id ?? '');
  const selectedMember = members.find((m) => m.id === activeMemberId);
  const progress = selectedMember?.sessionsTotal
    ? Math.round((selectedMember.sessionsCompleted / selectedMember.sessionsTotal) * 100)
    : 0;

  // Yearly grid: 53 week-columns starting on the Sunday on or before Jan 1
  const yearStart = Date.UTC(year, 0, 1);
  const gridStart = yearStart - new Date(yearStart).getUTCDay() * 86400000;
  const yearlyCells = Array.from({ length: 53 * 7 }, (_, index) => {
    const date = new Date(gridStart + index * 86400000).toISOString().slice(0, 10);
    return { date, inYear: date.startsWith(`${year}-`) };
  });

  return (
    <>
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
        <article className="lg:col-span-7 bg-light-surface/90 dark:bg-dark-surface/90 border border-light-border dark:border-dark-border rounded-md p-4 flex flex-col gap-4 h-full">
          <header className="flex items-center justify-between">
            <div className="flex items-baseline gap-2"><h2 className="font-headline text-[28px] lg:text-[36px] leading-[34px] lg:leading-[40px] font-bold text-light-on-surface dark:text-dark-on-surface">{monthLabel}</h2><span className="font-body text-[14px] leading-[20px] text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">{view.year}</span></div>
            <div className="flex items-center gap-2"><button type="button" onClick={() => shiftMonth(-1)} aria-label="Previous month" className="flex h-8 w-8 items-center justify-center rounded-full border border-light-border dark:border-dark-border bg-light-surface dark:bg-dark-surface"><ChevronLeft className="h-[18px] w-[18px]" /></button><button type="button" onClick={() => shiftMonth(1)} aria-label="Next month" className="flex h-8 w-8 items-center justify-center rounded-full border border-light-border dark:border-dark-border bg-light-surface dark:bg-dark-surface"><ChevronRight className="h-[18px] w-[18px]" /></button></div>
          </header>
          <div className="grid grid-cols-7 text-center">{['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'].map((day) => <span key={day} className="py-1 font-label text-[11px] leading-[16px] font-semibold text-light-on-surface-variant dark:text-dark-on-surface-variant">{day}</span>)}</div>
          <div className="grid grid-cols-7 gap-y-1 text-center">
            {cells.map((day, index) => {
              if (day === null) return <div key={`blank-${index}`} />;
              const date = toYmd(view.year, view.month, day);
              const list = byDate.get(date) ?? [];
              const isSelected = selectedDate === date;
              const isToday = date === today;
              return (
                <button key={date} type="button" onClick={() => setSelectedDate(date)} className="flex flex-col items-center justify-start gap-1 py-1">
                  <span className={`flex h-8 w-8 items-center justify-center rounded-full tabular-nums ${isSelected ? 'bg-teal text-on-teal font-semibold' : isToday ? 'ring-1 ring-accent text-light-on-surface dark:text-dark-on-surface' : 'text-light-on-surface dark:text-dark-on-surface hover:bg-light-surface-variant dark:hover:bg-dark-surface-variant'}`}>{day}</span>
                  <span className="flex h-1.5 items-center gap-0.5">
                    {list.some((s) => s.status === 'Completed') && <span className="h-1.5 w-1.5 rounded-full bg-info" />}
                    {list.some((s) => s.status === 'Confirmed') && <span className="h-1.5 w-1.5 rounded-full bg-accent" />}
                    {list.some((s) => s.status === 'Pending') && <span className="h-1.5 w-1.5 rounded-full bg-warning" />}
                  </span>
                </button>
              );
            })}
          </div>
          <div className="flex flex-col gap-2 border-t border-light-border dark:border-dark-border pt-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-label text-[13px] leading-[18px] font-medium">{fmtDay(selectedDate, { month: 'short', day: 'numeric', year: 'numeric' })}</span>
              <div className="flex flex-wrap items-center gap-3"><span className="inline-flex items-center gap-1 text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant"><span className="h-2 w-2 rounded-full bg-info" />Completed</span><span className="inline-flex items-center gap-1 text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant"><span className="h-2 w-2 rounded-full bg-accent" />Scheduled</span><span className="inline-flex items-center gap-1 text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant"><span className="h-2 w-2 rounded-full bg-warning" />Pending</span></div>
            </div>
            {selectedSessions.length ? selectedSessions.map((session) => (
              <div key={session.id} className="flex items-center justify-between gap-3 rounded bg-light-surface-variant dark:bg-dark-surface-variant px-3 py-2">
                <span className="text-sm font-semibold">{session.activity} • {session.memberName} <span className="font-normal text-light-on-surface-variant dark:text-dark-on-surface-variant">({session.status})</span></span>
                <span className={`text-xs tabular-nums ${statusColor[session.status]}`}>{session.time}</span>
              </div>
            )) : <div className="rounded bg-light-surface-variant dark:bg-dark-surface-variant px-3 py-2 text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant">No sessions scheduled on this day.</div>}
          </div>
        </article>

        <article className="lg:col-span-5 bg-light-surface dark:bg-dark-surface border border-light-border dark:border-dark-border rounded-md p-4 flex flex-col gap-4 h-full">
          <header className="flex items-center justify-between gap-2"><h2 className="font-headline text-[20px] leading-[26px] font-bold">{roleView === 'member' ? 'My program' : 'Training load'}</h2><div className="inline-flex rounded border border-light-border dark:border-dark-border bg-light-surface-variant dark:bg-dark-surface-variant p-0.5"><button type="button" onClick={() => setRoleView('member')} className={`rounded px-2.5 py-1 text-xs font-semibold ${roleView === 'member' ? 'bg-light-surface dark:bg-dark-surface text-primary dark:text-accent' : 'text-light-on-surface-variant dark:text-dark-on-surface-variant'}`}>Member</button><button type="button" onClick={() => setRoleView('instructor')} className={`rounded px-2.5 py-1 text-xs font-semibold ${roleView === 'instructor' ? 'bg-light-surface dark:bg-dark-surface text-primary dark:text-accent' : 'text-light-on-surface-variant dark:text-dark-on-surface-variant'}`}>Instructor</button></div></header>
          {roleView === 'member' ? (
            selectedMember ? (
              <div className="flex flex-1 flex-col gap-4">
                <select aria-label="Select member" value={activeMemberId} onChange={(e) => setMemberId(e.target.value)} className="w-full rounded border border-light-border dark:border-dark-border bg-light-surface dark:bg-dark-surface text-light-on-surface dark:text-dark-on-surface font-label text-[13px] leading-[18px] font-medium px-2.5 py-2 focus:border-accent focus:ring-1 focus:ring-accent">
                  {members.map((member) => <option key={member.id} value={member.id}>{member.name}</option>)}
                </select>
                <div className="grid grid-cols-2 gap-3">{[['Package', PLAN_LABELS[selectedMember.plan]], ['Coach', coachName], ['Expiry date', fmtDay(selectedMember.expiresAt.slice(0, 10), { month: 'short', day: 'numeric', year: 'numeric' })], ['Membership', selectedMember.status]].map(([label, value]) => <div key={label} className="flex flex-col"><span className="text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant">{label}</span><span className="text-sm font-semibold">{value}</span></div>)}</div>
                <div className="mt-auto flex flex-col gap-2 border-t border-light-border dark:border-dark-border pt-3"><div className="flex items-center justify-between text-sm font-semibold"><span>Sessions with me</span><span>{selectedMember.sessionsCompleted} / {selectedMember.sessionsTotal} completed</span></div><div className="h-2.5 w-full overflow-hidden rounded-full bg-light-surface-variant dark:bg-dark-surface-variant"><div className="h-full rounded-full bg-accent" style={{ width: `${progress}%` }} /></div></div>
              </div>
            ) : <p className="font-body text-[14px] text-light-on-surface-variant dark:text-dark-on-surface-variant">No assigned members yet.</p>
          ) : (
            <div className="grid grid-cols-1 gap-3">{[['Sessions completed', summary.completed], ['Upcoming confirmed', summary.upcoming], ['Members trained', summary.trained]].map(([label, value]) => <div key={label} className="flex items-center justify-between rounded bg-light-surface-variant dark:bg-dark-surface-variant p-3"><span className="text-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">{label}</span><span className="font-headline text-xl font-bold tabular-nums">{value}</span></div>)}</div>
          )}
        </article>
      </section>

      <section aria-label="Consistency stats" className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard label="Training days this year" value={String(yearDays)} />
        <StatCard label="Current streak" value={`${current} day${current === 1 ? '' : 's'}`} />
        <StatCard label="Best streak" value={`${best} day${best === 1 ? '' : 's'}`} />
        <StatCard label="This month" value={`${monthDays} day${monthDays === 1 ? '' : 's'}`} />
      </section>

      <section className="flex flex-col gap-4 rounded-md border border-light-border dark:border-dark-border bg-light-surface dark:bg-dark-surface p-4">
        <header className="flex flex-wrap items-center justify-between gap-3"><h2 className="font-headline text-[20px] leading-[26px] font-bold">Yearly consistency</h2><div className="flex flex-wrap items-center gap-4"><div className="flex items-center gap-3 text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant"><span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full bg-info" />Training day</span><span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full bg-light-border dark:bg-dark-surface-variant" />Rest day</span></div><div className="inline-flex rounded border border-light-border dark:border-dark-border bg-light-surface-variant dark:bg-dark-surface-variant p-0.5">{[todayYear - 1, todayYear].map((option) => <button key={option} type="button" onClick={() => setYear(option)} className={`rounded px-2.5 py-1 text-xs font-semibold ${year === option ? 'bg-light-surface dark:bg-dark-surface text-primary dark:text-accent' : 'text-light-on-surface-variant dark:text-dark-on-surface-variant'}`}>{option}</button>)}</div></div></header>
        <div className="overflow-x-auto pb-1"><div className="flex min-w-[760px] flex-col gap-1.5"><div className="grid grid-cols-12 px-1 text-left">{['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'].map((month) => <span key={month} className="text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant">{month}</span>)}</div><div className="grid grid-flow-col grid-rows-7 gap-1.5">{yearlyCells.map(({ date, inYear }) => inYear ? <span key={date} title={date} className={`h-2.5 w-2.5 rounded-full ${trainingDays.has(date) ? 'bg-info' : 'bg-light-border dark:bg-dark-surface-variant'}`} /> : <span key={date} className="h-2.5 w-2.5" />)}</div></div></div>
      </section>
    </>
  );
}

function AssignedMembersPanel({ members, today }: { members: AssignedMember[]; today: string }) {
  const [query, setQuery] = useState('');
  const filtered = members.filter((member) => `${member.name} ${member.id}`.toLowerCase().includes(query.trim().toLowerCase()));

  return (
    <article className="bg-light-surface dark:bg-dark-surface border border-light-border dark:border-dark-border rounded-md p-4 flex flex-col gap-4">
      <header className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h2 className="font-headline text-[20px] leading-[26px] tracking-[-0.15px] font-bold text-light-on-surface dark:text-dark-on-surface">Assigned members</h2>
          <p className="font-body text-[13px] leading-[18px] text-light-on-surface-variant dark:text-dark-on-surface-variant">{filtered.length} of {members.length} members</p>
        </div>
        <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search name or ID..." aria-label="Search assigned members" className="w-full sm:w-64 rounded border border-light-border dark:border-dark-border bg-light-surface dark:bg-dark-surface text-light-on-surface dark:text-dark-on-surface font-label text-[13px] leading-[18px] px-3 py-2 focus:border-accent focus:ring-1 focus:ring-accent" />
      </header>
      <div className="w-full overflow-x-auto">
        <table className="w-full min-w-[680px] border-collapse text-left">
          <thead>
            <tr className="border-b border-light-border dark:border-dark-border font-label text-[12px] text-light-on-surface-variant dark:text-dark-on-surface-variant">
              <th className="px-3 py-2.5 font-medium">Member</th>
              <th className="px-3 py-2.5 font-medium">Plan</th>
              <th className="px-3 py-2.5 font-medium">Membership</th>
              <th className="px-3 py-2.5 font-medium">Sessions</th>
              <th className="px-3 py-2.5 font-medium">Next session</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-light-border dark:divide-dark-border">
            {filtered.length ? filtered.map((member) => (
              <tr key={member.id}>
                <td className="whitespace-nowrap px-3 py-3"><p className="font-label text-[14px] leading-[20px] font-semibold text-light-on-surface dark:text-dark-on-surface">{member.name}</p><p className="font-body text-[12px] leading-[18px] text-light-on-surface-variant dark:text-dark-on-surface-variant">{member.id}</p></td>
                <td className="whitespace-nowrap px-3 py-3 font-body text-[14px] text-light-on-surface-variant dark:text-dark-on-surface-variant">{PLAN_LABELS[member.plan]}</td>
                <td className="px-3 py-3"><span className={`inline-flex rounded-full px-2.5 py-1 font-label text-[11px] font-semibold ${member.status === 'Active' ? 'bg-light-surface-variant dark:bg-dark-surface-variant text-light-on-surface dark:text-dark-on-surface' : 'bg-destructive/10 text-destructive'}`}>{member.status}</span></td>
                <td className="whitespace-nowrap px-3 py-3 font-body text-[14px] tabular-nums text-light-on-surface dark:text-dark-on-surface">{member.sessionsCompleted} / {member.sessionsTotal} done</td>
                <td className="whitespace-nowrap px-3 py-3 font-body text-[14px] tabular-nums text-light-on-surface-variant dark:text-dark-on-surface-variant">{member.nextSession ? whenLabel(member.nextSession.date, member.nextSession.time, today) : '—'}</td>
              </tr>
            )) : (
              <tr><td colSpan={5} className="px-3 py-8 text-center font-body text-[14px] text-light-on-surface-variant dark:text-dark-on-surface-variant">{members.length ? 'No members match that search.' : 'No members assigned yet. Bookings from admin will show up here.'}</td></tr>
            )}
          </tbody>
        </table>
      </div>
    </article>
  );
}

function IdCardPanel({ profile, stats }: { profile: InstructorProfile; stats: { completed: number; upcoming: number; trained: number } }) {
  return (
    <section className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-stretch">
      <article className="relative overflow-hidden rounded-md border border-sidebar-border bg-sidebar text-on-sidebar p-5 flex flex-col gap-6 h-full">
        <header className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 font-headline text-[15px] font-bold"><Zap className="w-4 h-4 text-accent fill-accent" /> ForgeFit Instructor</div>
          <QrCode className="w-5 h-5 opacity-80" aria-hidden="true" />
        </header>
        <div className="flex items-center gap-4">
          <div className="w-16 h-16 shrink-0 rounded-full bg-sidebar-active border border-sidebar-border flex items-center justify-center font-headline text-[20px] font-bold text-accent">{getInitials(profile.name)}</div>
          <div className="min-w-0">
            <p className="font-headline text-[20px] leading-[26px] font-bold truncate">Coach {profile.name}</p>
            <p className="font-body text-[13px] text-on-sidebar-muted truncate">{profile.specialization || 'Instructor'}</p>
          </div>
        </div>
        <div className="mt-auto grid grid-cols-2 gap-3 border-t border-sidebar-border pt-4">
          <div className="flex flex-col"><span className="font-body text-[12px] text-on-sidebar-muted">Staff ID</span><span className="font-label text-[14px] font-semibold tabular-nums">{profile.staffId}</span></div>
          <div className="flex flex-col"><span className="font-body text-[12px] text-on-sidebar-muted">Status</span><span className="font-label text-[14px] font-semibold">{profile.status}</span></div>
        </div>
      </article>

      <article className="bg-light-surface dark:bg-dark-surface border border-light-border dark:border-dark-border rounded-md p-4 flex flex-col gap-4 h-full">
        <h2 className="font-headline text-[20px] leading-[26px] tracking-[-0.15px] font-bold text-light-on-surface dark:text-dark-on-surface">Instructor overview</h2>
        <div className="grid grid-cols-1 gap-3">
          {[['Sessions completed', String(stats.completed)], ['Upcoming confirmed', String(stats.upcoming)], ['Members trained', String(stats.trained)], ['Email', profile.email], ['Phone', profile.phone]].map(([label, value]) => (
            <div key={label} className="flex items-center justify-between gap-4 rounded bg-light-surface-variant dark:bg-dark-surface-variant p-3">
              <span className="text-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">{label}</span>
              <span className="text-sm font-semibold tabular-nums text-right break-all">{value}</span>
            </div>
          ))}
        </div>
        {profile.bio && <p className="font-body text-[14px] leading-[20px] text-light-on-surface-variant dark:text-dark-on-surface-variant">{profile.bio}</p>}
      </article>
    </section>
  );
}

/* ---------- page ---------- */
export default function InstructorDashboardPage() {
  const router = useRouter();
  const [darkMode, setDarkMode] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<ActiveTab>('sessions');
  const [profile, setProfile] = useState<InstructorProfile | null>(null);
  const [sessions, setSessions] = useState<InstructorSession[]>([]);
  const [members, setMembers] = useState<AssignedMember[]>([]);
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState('');

  const loadAll = useCallback(
    async (silent = false) => {
      const [p, s, m] = await Promise.all([
        actions.getInstructorProfile(),
        actions.getMySessions(),
        actions.getMyMembers(),
      ]);

      if (!p.success && p.message === 'Unauthorized') {
        router.replace('/');
        return;
      }

      if (p.success) setProfile(p.profile);
      if (s.success) setSessions(s.sessions);
      if (m.success) setMembers(m.members);

      const failed = [p, s, m].find((result) => !result.success);
      if (failed && !silent) setToast(failed.message);
      setLoading(false);
    },
    [router],
  );

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  // New booking requests from admin show up without a manual refresh
  useEffect(() => {
    const interval = window.setInterval(() => {
      if (!document.hidden) loadAll(true);
    }, 30000);
    return () => window.clearInterval(interval);
  }, [loadAll]);

  useEffect(() => {
    if (!toast) return;
    const timeout = window.setTimeout(() => setToast(''), 2800);
    return () => window.clearTimeout(timeout);
  }, [toast]);

  const toggleTheme = () => {
    const next = !darkMode;
    setDarkMode(next);
    document.documentElement.classList.toggle('dark', next);
  };

  const selectTab = (tab: ActiveTab) => {
    setActiveTab(tab);
    setMobileNavOpen(false);
  };

  // Run an action, toast the server's message, then reload fresh data
  const run = async (action: Promise<{ success: boolean; message: string }>) => {
    const result = await action;
    setToast(result.message);
    if (result.success) await loadAll(true);
    return result.success;
  };

  const handleAccept = (id: string) => run(actions.setMySessionStatus(id, 'Confirmed'));
  const handleDecline = (id: string) => run(actions.setMySessionStatus(id, 'Declined'));
  const handleComplete = (id: string) => run(actions.setMySessionStatus(id, 'Completed'));

  const changeStatus = async (value: InstructorStatus) => {
    if (!profile) return;
    const previous = profile.status;
    setProfile({ ...profile, status: value });
    const result = await actions.setMyStatus(value);
    if (!result.success) {
      setProfile((current) => (current ? { ...current, status: previous } : current));
      setToast(result.message);
    }
  };

  const signOut = async () => {
    await actions.logout();
    router.replace('/');
  };

  const today = todayStr();
  const requests = sessions.filter((s) => s.status === 'Pending').sort(byWhen);
  const activeSessions = sessions.filter((s) => s.status === 'Confirmed').sort(byWhen);
  const todayCount = sessions.filter((s) => s.date === today && (s.status === 'Confirmed' || s.status === 'Completed')).length;
  const summary = summarize(sessions, today);
  const displayName = profile ? `Coach ${profile.name}` : 'Instructor';

  const loadingBody = <p className="font-body text-[14px] text-light-on-surface-variant dark:text-dark-on-surface-variant">Loading…</p>;

  return (
    <div className="min-h-screen flex flex-col lg:flex-row">
      {/* Persistent Dark Charcoal Left Sidebar */}
      <aside
        id="app-sidebar"
        className={`${
          mobileNavOpen ? 'fixed inset-y-0 left-0 z-30 flex flex-col w-[240px]' : 'hidden'
        } lg:flex lg:flex-col lg:w-[240px] lg:shrink-0 min-h-screen bg-sidebar border-r border-sidebar-border text-on-sidebar`}
      >
        <div className="p-4 flex items-center gap-3 border-b border-sidebar-border">
          <div className="w-9 h-9 rounded bg-sidebar-active border border-sidebar-border flex items-center justify-center shrink-0">
            <Zap className="w-5 h-5 text-accent fill-accent" />
          </div>
          <div className="flex flex-col">
            <span className="font-headline text-[17px] leading-[22px] font-bold text-on-sidebar">
              ForgeFit
            </span>
            <span className="font-body text-[12px] leading-[18px] text-on-sidebar-muted">
              Instructor Portal
            </span>
          </div>
        </div>

        <nav aria-label="Instructor navigation" className="flex-1 p-3 flex flex-col gap-1">
          {NAV_ITEMS.map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              type="button"
              onClick={() => selectTab(id)}
              className={`flex items-center gap-3 px-3 py-2.5 rounded border text-left transition-colors duration-150 ease-out ${
                activeTab === id
                  ? 'bg-sidebar-active text-accent border-sidebar-border'
                  : 'text-on-sidebar-muted hover:text-on-sidebar hover:bg-sidebar-active border-transparent'
              }`}
            >
              <Icon className="w-5 h-5" />
              <span className="font-label text-[13px] leading-[18px] font-medium">{label}</span>
            </button>
          ))}
        </nav>

        <div className="p-4 border-t border-sidebar-border flex items-center gap-3">
          <div className="w-8 h-8 rounded-full bg-sidebar-active border border-sidebar-border flex items-center justify-center shrink-0">
            <span className="font-label text-[11px] leading-[16px] font-semibold text-accent">
              {profile ? getInitials(profile.name) : '—'}
            </span>
          </div>
          <div className="flex flex-col min-w-0">
            <span className="font-label text-[13px] leading-[18px] font-medium text-on-sidebar truncate">
              {displayName}
            </span>
            <span className="font-body text-[12px] leading-[18px] text-on-sidebar-muted">
              Instructor
            </span>
          </div>
        </div>
      </aside>

      {/* Main Area */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="sticky top-0 z-20 h-16 bg-light-surface dark:bg-dark-surface border-b border-light-border dark:border-dark-border px-4 lg:px-6 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileNavOpen((prev) => !prev)}
              aria-label="Open menu"
              className="lg:hidden inline-flex items-center justify-center w-9 h-9 rounded border border-light-border dark:border-dark-border text-light-on-surface dark:text-dark-on-surface"
            >
              <Menu className="w-5 h-5" />
            </button>
            <h1 className="font-headline text-[26px] leading-[32px] tracking-[-0.25px] font-bold text-light-on-surface dark:text-dark-on-surface">
              {TAB_TITLES[activeTab]}
            </h1>
          </div>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={toggleTheme}
              aria-label="Toggle theme"
              className="inline-flex items-center justify-center w-9 h-9 rounded border border-light-border dark:border-dark-border bg-light-surface dark:bg-dark-surface text-light-on-surface dark:text-dark-on-surface hover:bg-light-surface-variant dark:hover:bg-dark-surface-variant transition-colors duration-150 ease-out"
            >
              {darkMode ? <Sun className="w-5 h-5" /> : <Moon className="w-5 h-5" />}
            </button>
            <button
              type="button"
              onClick={signOut}
              className="inline-flex items-center justify-center gap-2 h-9 shrink-0 whitespace-nowrap bg-light-surface dark:bg-dark-surface text-light-on-surface dark:text-dark-on-surface border border-light-border dark:border-dark-border px-3 rounded hover:bg-light-surface-variant dark:hover:bg-dark-surface-variant transition-colors duration-150 ease-out"
            >
              <span className="font-label text-[13px] leading-[18px] font-medium">Sign out</span>
            </button>
          </div>
        </header>

        <main className="flex-1 p-4 lg:p-6 flex flex-col gap-6">
          {loading || !profile ? (
            loadingBody
          ) : activeTab === 'sessions' ? (
            <>
          {/* 4 KPI Cards */}
          <section
            aria-label="Instructor summary"
            className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4"
          >
            <article className="bg-light-surface dark:bg-dark-surface border border-light-border dark:border-dark-border rounded-md p-4 flex flex-col gap-2">
              <header className="flex items-center justify-between gap-2">
                <h2 className="font-label text-[13px] leading-[18px] font-medium text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  Today&apos;s sessions
                </h2>
                <CalendarCheck className="w-5 h-5 text-accent" />
              </header>
              <p className="font-metric text-[28px] lg:text-[34px] leading-[32px] lg:leading-[38px] tracking-[-0.5px] font-bold text-light-on-surface dark:text-dark-on-surface tabular-nums">
                {todayCount}
              </p>
            </article>

            <article className="bg-light-surface dark:bg-dark-surface border border-light-border dark:border-dark-border rounded-md p-4 flex flex-col gap-2">
              <header className="flex items-center justify-between gap-2">
                <h2 className="font-label text-[13px] leading-[18px] font-medium text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  Assigned members
                </h2>
                <Users className="w-5 h-5 text-accent" />
              </header>
              <p className="font-metric text-[28px] lg:text-[34px] leading-[32px] lg:leading-[38px] tracking-[-0.5px] font-bold text-light-on-surface dark:text-dark-on-surface tabular-nums">
                {members.length}
              </p>
            </article>

            <article className="bg-light-surface dark:bg-dark-surface border border-light-border dark:border-dark-border rounded-md p-4 flex flex-col gap-2">
              <header className="flex items-center justify-between gap-2">
                <h2 className="font-label text-[13px] leading-[18px] font-medium text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  Pending requests
                </h2>
                <Clock className="w-5 h-5 text-warning" />
              </header>
              <p className="font-metric text-[28px] lg:text-[34px] leading-[32px] lg:leading-[38px] tracking-[-0.5px] font-bold text-light-on-surface dark:text-dark-on-surface tabular-nums">
                {requests.length}
              </p>
            </article>

            <article className="bg-light-surface dark:bg-dark-surface border border-light-border dark:border-dark-border rounded-md p-4 flex flex-col gap-2">
              <header className="flex items-center justify-between gap-2">
                <h2 className="font-label text-[13px] leading-[18px] font-medium text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  My status
                </h2>
                <Radio className="w-5 h-5 text-success" />
              </header>
              <select
                aria-label="My status"
                value={profile.status}
                onChange={(e) => changeStatus(e.target.value as InstructorStatus)}
                className="w-full rounded border border-light-border dark:border-dark-border bg-light-surface dark:bg-dark-surface text-light-on-surface dark:text-dark-on-surface font-label text-[13px] leading-[18px] font-medium px-2.5 py-2 focus:border-accent focus:ring-1 focus:ring-accent"
              >
                {INSTRUCTOR_STATUSES.map((value) => (
                  <option key={value} value={value}>{value}</option>
                ))}
              </select>
            </article>
          </section>

          {/* Booking Requests & My Sessions */}
          <section className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-stretch">
            <article className="bg-light-surface dark:bg-dark-surface border border-light-border dark:border-dark-border rounded-md p-4 flex flex-col gap-4 h-full">
              <h2 className="font-headline text-[20px] leading-[26px] tracking-[-0.15px] font-bold text-light-on-surface dark:text-dark-on-surface">
                Booking requests
              </h2>
              <div className="divide-y divide-light-border dark:divide-dark-border">
                {requests.length === 0 ? (
                  <p className="font-body text-[14px] text-light-on-surface-variant dark:text-dark-on-surface-variant py-2">
                    No pending booking requests.
                  </p>
                ) : (
                  requests.map((req) => (
                    <div
                      key={req.id}
                      className="py-3 first:pt-0 last:pb-0 flex items-center justify-between gap-3"
                    >
                      <div className="flex flex-col">
                        <span className="font-label text-[14px] leading-[20px] font-semibold text-light-on-surface dark:text-dark-on-surface">
                          {req.memberName} — {req.activity}
                        </span>
                        <span className="font-body text-[12px] leading-[18px] text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                          {whenLabel(req.date, req.time, today)}
                        </span>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => handleAccept(req.id)}
                          className="px-3 py-1.5 rounded bg-primary text-on-primary font-label text-[11px] leading-[16px] tracking-[0.25px] font-semibold hover:opacity-90"
                        >
                          Accept
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDecline(req.id)}
                          className="px-3 py-1.5 rounded border border-light-border dark:border-dark-border text-light-on-surface dark:text-dark-on-surface font-label text-[11px] leading-[16px] tracking-[0.25px] font-semibold hover:bg-light-surface-variant dark:hover:bg-dark-surface-variant"
                        >
                          Decline
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </article>

            <article className="bg-light-surface dark:bg-dark-surface border border-light-border dark:border-dark-border rounded-md p-4 flex flex-col gap-4 h-full">
              <h2 className="font-headline text-[20px] leading-[26px] tracking-[-0.15px] font-bold text-light-on-surface dark:text-dark-on-surface">
                My sessions
              </h2>
              <div className="divide-y divide-light-border dark:divide-dark-border">
                {activeSessions.length === 0 ? (
                  <p className="font-body text-[14px] text-light-on-surface-variant dark:text-dark-on-surface-variant py-2">
                    No active sessions remaining.
                  </p>
                ) : (
                  activeSessions.map((session) => (
                    <div
                      key={session.id}
                      className="py-3 first:pt-0 last:pb-0 flex items-center justify-between gap-3"
                    >
                      <div className="flex flex-col">
                        <span className="font-label text-[14px] leading-[20px] font-semibold text-light-on-surface dark:text-dark-on-surface">
                          {session.activity} — {session.memberName}
                        </span>
                        <span className="font-body text-[12px] leading-[18px] text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                          {whenLabel(session.date, session.time, today)}
                        </span>
                      </div>
                      <button
                        type="button"
                        disabled={session.date > today}
                        title={session.date > today ? 'Available on the session day' : undefined}
                        onClick={() => handleComplete(session.id)}
                        className="px-3 py-1.5 rounded border border-light-border dark:border-dark-border bg-light-surface dark:bg-dark-surface text-light-on-surface dark:text-dark-on-surface font-label text-[11px] leading-[16px] tracking-[0.25px] font-semibold hover:bg-light-surface-variant dark:hover:bg-dark-surface-variant shrink-0 disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        Complete
                      </button>
                    </div>
                  ))
                )}
              </div>
            </article>
          </section>
            </>
          ) : activeTab === 'calendar' ? (
            <CalendarTrackerPanel sessions={sessions} members={members} today={today} coachName={displayName} />
          ) : activeTab === 'members' ? (
            <AssignedMembersPanel members={members} today={today} />
          ) : (
            <IdCardPanel profile={profile} stats={summary} />
          )}
        </main>
      </div>

      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-4 left-4 right-4 z-40 mx-auto max-w-sm rounded border border-sidebar-border bg-sidebar px-4 py-3 font-label text-[13px] leading-[18px] font-medium text-on-sidebar shadow-xl sm:left-auto sm:right-5"
        >
          {toast}
        </div>
      )}
    </div>
  );
}