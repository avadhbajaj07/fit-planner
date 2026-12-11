"use client";

import { useLanguage } from "@/lib/i18n/LanguageContext";
import React, { useState, useEffect } from "react";
import Link from "next/link";
import {
  Bell,
  Dumbbell,
  Apple,
  ArrowRight,
  Sparkles,
  BookOpen,
  Play,
  CheckCircle2,
  Clock,
  Lock,
  Target,
  Activity,
  ChevronRight,
  X
} from "lucide-react";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid
} from "recharts";
import { UserProfileMenu } from "@/components/navigation/UserProfileMenu";
import { MemberAvatar, getMemberFirstName } from "@/components/navigation/MemberAvatar";
import { getExerciseById } from "@/lib/data/exerciseLibrary";
import { useAuth } from "@/lib/auth/authContext";
import { loadAssessmentProgress } from "@/lib/assessment/storage";
import { AssessmentAnswers } from "@/lib/engine/types";
import {
  getWeekCompletionSummary,
  loadOrCreateMemberProgram,
  MemberProgramState
} from "@/lib/member/progressionService";
import { buildProgressTimeSeries } from "@/lib/member/analyticsService";
import { dbClient as supabase } from "@/lib/db/browserClient";

function getTimeGreeting(): string {
  const hr = new Date().getHours();
  if (hr < 12) return "Good morning";
  if (hr < 18) return "Good afternoon";
  return "Good evening";
}

export default function DashboardPage() {
  const { t } = useLanguage();
  const { user, updateProfileFields } = useAuth();

  const [isProfileOpen, setIsProfileOpen] = useState(false);
  const [answers, setAnswers] = useState<AssessmentAnswers>({});
  const [program, setProgram] = useState<MemberProgramState | null>(null);
  const [chartRange, setChartRange] = useState<"7d" | "30d" | "12w">("7d");
  const [notifications, setNotifications] = useState<any[]>([]);
  const [daysRemaining, setDaysRemaining] = useState<number | null>(null);

  useEffect(() => {
    let active = true;
    async function loadDashboard() {
      const loadedAnswers = loadAssessmentProgress();
      if (active) setAnswers(loadedAnswers);

      const prog = await loadOrCreateMemberProgram(
        user?.id,
        Boolean(user?.isDemoAccount),
        loadedAnswers
      );
      if (active) setProgram(prog);

      if (supabase && user && !user.isDemoAccount) {
        const [{ data: notifRows }, { data: subRow }, { data: assessRow }] = await Promise.all([
          supabase
            .from("member_notifications")
            .select("*")
            .eq("user_id", user.id)
            .eq("is_read", false)
            .order("created_at", { ascending: false })
            .limit(4),
          supabase.from("subscriptions").select("*").eq("user_id", user.id).maybeSingle(),
          supabase.from("member_assessments").select("raw_answers_json").eq("user_id", user.id).maybeSingle()
        ]);

        if (active && notifRows) setNotifications(notifRows);
        if (active && subRow?.current_period_end) {
          setDaysRemaining(
            Math.max(0, Math.ceil((new Date(subRow.current_period_end).getTime() - Date.now()) / (1000 * 60 * 60 * 24)))
          );
        }
        if (active && assessRow?.raw_answers_json) setAnswers(assessRow.raw_answers_json);
      }
    }
    loadDashboard();
    return () => {
      active = false;
    };
  }, [user]);

  const firstName = user ? getMemberFirstName(user.fullName, user.email) : "";
  const greeting = getTimeGreeting();

  const weekSummary = program
    ? getWeekCompletionSummary(program, program.currentWeek)
    : { scheduled: 0, completed: 0, skipped: 0, inProgress: 0, remaining: 0, blockedReviewCount: 0, completionPct: 0, eligibleForNextWeek: false };

  // Find today's active workout (first uncompleted workout in current week, or first workout / recovery)
  const currentWeekSessions =
    program?.weeks.find((w) => w.weekNumber === program.currentWeek)?.sessions ||
    program?.plan.weeklySessions ||
    [];

  const todaysSession =
    currentWeekSessions.find((s) => {
      if (s.isRestDay) return false;
      const st = program?.sessionStates[`${program.currentWeek}:${s.id}`];
      return !st || st.status === "not_started" || st.status === "in_progress" || st.status === "rescheduled" || st.status === "pending_review";
    }) ||
    currentWeekSessions.find((s) => !s.isRestDay) ||
    currentWeekSessions[0];

  const featuredExerciseId = todaysSession?.exercises[0]?.exerciseId;
  const featuredExercise = featuredExerciseId ? getExerciseById(featuredExerciseId) : undefined;
  const workoutPreview = featuredExercise?.startImage || featuredExercise?.mainImage || featuredExercise?.peakImage;

  const todaysState =
    program && todaysSession
      ? program.sessionStates[`${program.currentWeek}:${todaysSession.id}`]
      : undefined;

  const todaysStatusLabel = (todaysState?.status || (todaysSession?.isRestDay ? "recovery" : "not_started")).replace(/_/g, " ");
  const completedExercisesCount = todaysState?.completedExercises || 0;
  const totalExercisesCount = todaysSession?.exercises?.length || 0;
  const remainingExercisesCount = Math.max(0, totalExercisesCount - completedExercisesCount);

  const showOnboardingCard = Boolean(
    user && !user.onboardingDismissedAt && program && program.logs.length === 0
  );

  const chartSeries = program ? buildProgressTimeSeries(program.logs, chartRange) : [];
  const activeWorkoutDays = program
    ? new Set(program.logs.map((l) => new Date(l.completedAt).toISOString().slice(0, 10))).size
    : 0;

  const handleDismissOnboarding = async () => {
    await updateProfileFields({ onboardingDismissedAt: new Date().toISOString() });
  };

  return (
    <div
      className="min-h-screen flex flex-col justify-between selection:bg-sr-brand selection:text-sr-ink pb-5"
      style={{ backgroundColor: "var(--bg)", color: "var(--tx)" }}
    >
      {/* 1. STICKY HEADER */}
      <header
        className="sticky top-0 z-40 px-4 py-3 shadow-sm select-none"
        style={{ background: "var(--color-sr-panel)" }}
      >
        <div className="max-w-[760px] mx-auto flex items-center justify-between">
          <div className="flex items-center gap-2 min-w-0">
            <span className="px-3 py-1 rounded-full text-sr-ink font-bold text-xs bg-sr-raised truncate">
              {program ? t("Week {0} of {1}", program.currentWeek, program.totalWeeks) : t("Shape Radar")}
            </span>
          </div>

          <div className="flex items-center gap-2">
            <Link
              href="/app/notifications"
              className="w-9 h-9 rounded-full flex items-center justify-center text-sr-ink relative shadow-sm transition-transform active:scale-95 bg-sr-raised"
              aria-label={t("Notifications")}
            >
              <Bell size={16} />
              {notifications.length > 0 && (
                <span className="absolute -top-0.5 -right-0.5 w-4 h-4 rounded-full text-white text-[9px] font-bold flex items-center justify-center bg-[#D63163]">
                  {notifications.length}
                </span>
              )}
            </Link>

            <button
              type="button"
              onClick={() => setIsProfileOpen(!isProfileOpen)}
              className="flex items-center gap-2 pl-1 pr-2.5 py-1 rounded-full bg-sr-raised text-white text-xs font-semibold ring-1 ring-white/25 transition-transform active:scale-95"
              aria-label={t("My Account")}
            >
              <MemberAvatar
                fullName={user?.fullName}
                email={user?.email}
                avatarUrl={user?.avatarUrl}
                sizeClass="w-7 h-7"
                textClass="text-[10px]"
              />
              <span className="hidden sm:inline max-w-[110px] truncate">{firstName || t("Account")}</span>
            </button>
          </div>
        </div>
      </header>

      {/* 2. CONTENT SHEET */}
      <main className="w-full max-w-[760px] mx-auto px-4 pt-3 relative z-20 space-y-6">
        <div
          className="rounded-t-[28px] p-5 sm:p-6 shadow-sm space-y-6 border-t border-sr-line"
          style={{ backgroundColor: "var(--bg)" }}
        >
          {/* SECTION A: PERSONALIZED WELCOME */}
          <div className="pt-1 space-y-1">
            <div className="text-[11px] font-mono uppercase tracking-widest text-sr-accent font-bold">
              {program ? t("{0} Journey · {1}", program.plan.goal.replace(/_/g, " "), program.programStatus) : t("Member Command Center")}
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight" style={{ color: "var(--tx)" }}>
              {firstName ? `${greeting}, ${firstName}` : greeting}
            </h1>
            {program && (
              <p className="text-xs sm:text-sm" style={{ color: "var(--mu)" }}>
                {program.plan.split.replace(/_/g, " ").toUpperCase()} {" " + t("· Week") + " "} {program.currentWeek} {" " + t("of") + " "} {program.totalWeeks} — {weekSummary.scheduled} {" " + t("workouts scheduled this week") + " "}
              </p>
            )}
          </div>

          <Link
            href="/app/progress"
            className="flex min-h-12 items-center gap-3 rounded-2xl border border-sr-line bg-sr-panel px-4 py-3 text-sm font-semibold text-sr-ink hover:border-sr-accent"
          >
            <Activity size={18} className="shrink-0 text-sr-accent" aria-hidden="true" />
            <span className="flex-1">{t("Progress & Analytics")}</span>
            <ChevronRight size={16} className="shrink-0 text-sr-muted" aria-hidden="true" />
          </Link>

          {/* SECTION B: FIRST-TIME MEMBER ONBOARDING SUMMARY */}
          {showOnboardingCard && program && (
            <div className="rounded-[24px] p-5 border border-sr-accent/40 bg-sr-panel space-y-4">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <span className="text-[10px] font-mono uppercase tracking-widest text-sr-accent">
                    {t("Welcome to Shape Radar")}
                  </span>
                  <h2 className="text-base font-bold text-sr-ink mt-0.5">
                    {t("Your Personalized Training Blueprint")}
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={handleDismissOnboarding}
                  className="text-sr-muted hover:text-white p-1"
                  aria-label={t("Dismiss onboarding summary")}
                >
                  <X size={16} />
                </button>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 text-xs">
                <div className="p-2.5 rounded-xl bg-sr-canvas border border-sr-line/50">
                  <div className="text-[10px] text-sr-muted">{t("Goal")}</div>
                  <div className="font-semibold text-sr-ink capitalize mt-0.5">{String(answers.goal || program.plan.goal).replace(/_/g, " ")}</div>
                </div>
                <div className="p-2.5 rounded-xl bg-sr-canvas border border-sr-line/50">
                  <div className="text-[10px] text-sr-muted">{t("Location & Equipment")}</div>
                  <div className="font-semibold text-sr-ink capitalize mt-0.5 truncate">
                    {answers.location || t("Home")} · {(answers.equipment || ["bodyweight"]).join(", ").replace(/_/g, " ")}
                  </div>
                </div>
                <div className="p-2.5 rounded-xl bg-sr-canvas border border-sr-line/50">
                  <div className="text-[10px] text-sr-muted">{t("Cadence & Duration")}</div>
                  <div className="font-semibold text-sr-ink mt-0.5">
                    {program.plan.daysPerWeek} {" " + t("days/wk ·") + " "} {program.plan.durationMinutes} {" " + t("min") + " "}
                  </div>
                </div>
              </div>

              <p className="text-xs text-sr-muted leading-relaxed">
                {t("Complete Week 1 workouts to unlock Week 2. Progress is measured strictly by recorded sets, weights, and session completion. You can update preferences anytime in") + " "} <Link href="/app/profile" className="text-sr-accent underline">{t("Profile")}</Link>.
              </p>

              <div className="flex flex-col sm:flex-row gap-2.5">
                {todaysSession && (
                  <Link
                    href={`/app/workout/${todaysSession.id}`}
                    onClick={handleDismissOnboarding}
                    className="flex-1 py-3 px-4 rounded-xl bg-sr-brand text-white font-bold text-xs flex items-center justify-center gap-2"
                  >
                    <Play size={14} fill="currentColor" />
                    <span>{t("Start My First Workout")}</span>
                  </Link>
                )}
                <Link
                  href="/app/plan"
                  className="flex-1 py-3 px-4 rounded-xl bg-sr-panel border border-sr-line text-sr-ink font-semibold text-xs flex items-center justify-center gap-2"
                >
                  <span>{t("Explore My") + " "} {program.totalWeeks}{t("-Week Journey")}</span>
                  <ArrowRight size={14} />
                </Link>
              </div>
            </div>
          )}

          {/* SECTION C: TODAY'S SCHEDULED WORKOUT */}
          {todaysSession && (
            <div
              className="rounded-[24px] p-5 border shadow-sm space-y-4"
              style={{ backgroundColor: "var(--card)", borderColor: "var(--bd)" }}
            >
              {workoutPreview && (
                <div className="h-36 overflow-hidden rounded-2xl bg-[#D8F1FD] sm:h-48">
                  <img src={workoutPreview} alt={featuredExercise?.name ?? ""} className="h-full w-full object-contain" />
                </div>
              )}
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3.5">
                  <div className="w-12 h-12 rounded-2xl flex items-center justify-center text-white shrink-0 bg-sr-brand">
                    <Dumbbell size={22} />
                  </div>
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-[10px] font-mono uppercase text-sr-accent font-bold">
                        {t("Today's Workout · Week") + " "} {program?.currentWeek}
                      </span>
                      <span className="text-[10px] px-2 py-0.5 rounded-full bg-sr-panel text-sr-ink border border-sr-line capitalize">
                        {todaysStatusLabel}
                      </span>
                    </div>
                    <h2 className="font-bold text-base mt-0.5" style={{ color: "var(--tx)" }}>
                      {t(todaysSession.title)}
                    </h2>
                    <p className="text-xs mt-0.5" style={{ color: "var(--mu)" }}>
                      {totalExercisesCount} {" " + t("exercises · ~")}{todaysSession.estimatedDuration || 45} {" " + t("min ·")}{" "}
                      {completedExercisesCount} {" " + t("done /") + " "} {remainingExercisesCount} {" " + t("remaining") + " "}
                    </p>
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap gap-2.5">
                <Link
                  href={`/app/workout/${todaysSession.id}`}
                  className="flex-1 py-2.5 px-4 rounded-xl bg-sr-brand text-white font-bold text-xs flex items-center justify-center gap-1.5"
                >
                  <Play size={14} fill="currentColor" />
                  <span>
                    {todaysState?.status === "in_progress"
                      ? t("Resume Workout")
                      : todaysState?.status === "completed"
                      ? t("Review Logged Workout")
                      : t("Start Workout")}
                  </span>
                </Link>
                <Link
                  href="/app/plan"
                  className="py-2.5 px-4 rounded-xl bg-sr-panel border border-sr-line text-sr-ink font-semibold text-xs flex items-center justify-center gap-1"
                >
                  <span>{t("View Full Workout")}</span>
                  <ChevronRight size={14} />
                </Link>
              </div>
            </div>
          )}

          {/* SECTION D: WEEKLY WORKOUT PROGRESS */}
          {program && (
            <div
              className="rounded-[24px] p-5 border space-y-3"
              style={{ backgroundColor: "var(--card)", borderColor: "var(--bd)" }}
            >
              <div className="flex items-center justify-between">
                <div>
                  <div className="text-[11px] font-mono uppercase text-sr-accent">
                    {t("Week") + " "} {program.currentWeek} {" " + t("Completion") + " "}
                  </div>
                  <div className="text-sm font-bold mt-0.5" style={{ color: "var(--tx)" }}>
                    {weekSummary.completed} {" " + t("of") + " "} {weekSummary.scheduled} {" " + t("Workouts Completed (")}{weekSummary.completionPct}%)
                  </div>
                </div>
                <div className="text-xs font-mono text-sr-muted">
                  {t("Active days:") + " "} {activeWorkoutDays}
                </div>
              </div>

              <div className="w-full h-3 rounded-full bg-sr-canvas overflow-hidden border border-sr-line/50">
                <div
                  className="h-full bg-gradient-to-r from-sr-accent to-[#28DA8B] transition-all duration-700"
                  style={{ width: `${weekSummary.completionPct}%` }}
                />
              </div>

              <div className="grid grid-cols-4 gap-2 pt-1 text-center text-xs">
                <div className="p-2 rounded-xl bg-sr-canvas/60">
                  <div className="text-[10px] text-sr-muted">{t("Scheduled")}</div>
                  <div className="font-bold num-mono text-sr-ink">{weekSummary.scheduled}</div>
                </div>
                <div className="p-2 rounded-xl bg-sr-canvas/60">
                  <div className="text-[10px] text-sr-muted">{t("Completed")}</div>
                  <div className="font-bold num-mono text-[var(--ok)]">{weekSummary.completed}</div>
                </div>
                <div className="p-2 rounded-xl bg-sr-canvas/60">
                  <div className="text-[10px] text-sr-muted">{t("Remaining")}</div>
                  <div className="font-bold num-mono text-sr-accent">{weekSummary.remaining}</div>
                </div>
                <div className="p-2 rounded-xl bg-sr-canvas/60">
                  <div className="text-[10px] text-sr-muted">{t("Week")}</div>
                  <div className="font-bold num-mono text-sr-ink">{program.currentWeek}/{program.totalWeeks}</div>
                </div>
              </div>
            </div>
          )}

          {/* SECTION E: WEEKLY PROGRESS CHART (REAL DATA ONLY) */}
          <div
            className="rounded-[24px] p-5 border space-y-4"
            style={{ backgroundColor: "var(--card)", borderColor: "var(--bd)" }}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <div className="text-[11px] font-mono uppercase text-sr-accent flex items-center gap-1.5">
                  <Activity size={13} /> {" " + t("Training Consistency Chart") + " "}
                </div>
                <div className="text-sm font-bold mt-0.5" style={{ color: "var(--tx)" }}>
                  {t("Recorded Sessions & Sets")}
                </div>
              </div>
              <div className="flex gap-1 bg-sr-canvas p-1 rounded-xl border border-sr-line/50">
                {(["7d", "30d", "12w"] as const).map((r) => (
                  <button
                    key={r}
                    type="button"
                    onClick={() => setChartRange(r)}
                    className={`px-2.5 py-1 rounded-lg text-[10px] font-mono font-semibold ${
                      chartRange === r ? "bg-sr-brand text-white" : "text-sr-muted"
                    }`}
                  >
                    {r === "7d" ? t("7 Days") : r === "30d" ? t("30 Days") : t("12 Weeks")}
                  </button>
                ))}
              </div>
            </div>

            {chartSeries.length > 0 ? (
              <div className="h-44 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={chartSeries}>
                    <CartesianGrid strokeDasharray="3 3" stroke="var(--color-sr-line)" />
                    <XAxis dataKey="label" stroke="var(--color-sr-muted)" fontSize={11} />
                    <YAxis stroke="var(--color-sr-muted)" fontSize={11} />
                    <Tooltip
                      contentStyle={{ backgroundColor: "var(--color-sr-panel)", borderColor: "var(--color-sr-line)", color: "var(--color-sr-ink)", fontSize: 12 }}
                    />
                    <Bar dataKey="totalSets" name="Sets Logged" fill="var(--color-sr-accent)" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            ) : (
              <div className="p-6 rounded-2xl bg-sr-canvas/70 border border-sr-line/40 text-center space-y-2">
                <p className="text-xs font-medium text-sr-muted">
                  {t("Complete your first workout to start tracking progress.")}
                </p>
                {todaysSession && (
                  <Link href={`/app/workout/${todaysSession.id}`} className="inline-flex text-xs font-bold text-sr-accent hover:underline">
                    {t("Log") + " "} {t(todaysSession.title)} {" " + t("&rarr;") + " "}
                  </Link>
                )}
              </div>
            )}
          </div>

          {/* SECTION F: UPCOMING MILESTONE & MEMBERSHIP ACCESS */}
          {program && (
            <div
              className="rounded-[24px] p-5 border space-y-2"
              style={{ backgroundColor: "var(--card)", borderColor: "var(--bd)" }}
            >
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-mono uppercase text-sr-accent flex items-center gap-1.5">
                  <Target size={13} /> {" " + t("Upcoming Milestone") + " "}
                </span>
                <span className="text-[11px] font-mono text-sr-muted">
                  {user?.membershipStatus === "active"
                    ? daysRemaining !== null
                      ? t("Membership active ({0}d left)", daysRemaining)
                      : t("Membership active")
                    : t("Membership inactive")}
                </span>
              </div>
              <p className="text-xs leading-relaxed" style={{ color: "var(--tx)" }}>
                {weekSummary.blockedReviewCount > 0
                  ? t("Plan modification review pending coach clearance before unlocking future weeks.")
                  : weekSummary.eligibleForNextWeek
                  ? t("Week {0} completed! Unlock Week {1} inside your Plan.", program.currentWeek, Math.min(program.totalWeeks, program.currentWeek + 1))
                  : weekSummary.remaining === 1
                  ? t("Complete your final scheduled workout to finish Week {0}. Week {1} will unlock after Week {2} is completed.", program.currentWeek, Math.min(program.totalWeeks, program.currentWeek + 1), program.currentWeek)
                  : t("Complete {0} more scheduled workout(s) in Week {1} to unlock Week {2}.", weekSummary.remaining, program.currentWeek, Math.min(program.totalWeeks, program.currentWeek + 1))}
              </p>
            </div>
          )}

          {/* SECTION G: IMPORTANT NOTIFICATIONS */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between px-1">
              <h2 className="text-sm font-bold" style={{ color: "var(--tx)" }}>{t("Important Notifications")}</h2>
              <Link href="/app/notifications" className="text-xs text-sr-accent hover:underline">{t("View all")}</Link>
            </div>
            {notifications.length > 0 ? (
              <div className="space-y-2">
                {notifications.map((n) => (
                  <Link
                    key={n.id}
                    href={n.action_url || "/app/notifications"}
                    className="block p-3.5 rounded-2xl bg-sr-panel border border-sr-line/60 hover:border-sr-accent/50 transition-colors"
                  >
                    <div className="text-xs font-bold text-sr-ink">{t(n.title)}</div>
                    <div className="text-[11px] text-sr-muted mt-0.5">{n.body}</div>
                  </Link>
                ))}
              </div>
            ) : (
              <div className="p-3.5 rounded-2xl bg-sr-canvas/50 border border-sr-line/40 text-xs text-sr-muted">
                {t("No pending alerts. Your training schedule is up to date.")}
              </div>
            )}
          </div>

          {/* QUICK NAVIGATION TO LIBRARY & NUTRITION */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Link
              href="/app/nutrition"
              className="p-4 rounded-[22px] border flex items-center justify-between hover:border-sr-accent/50 transition-colors"
              style={{ backgroundColor: "var(--card)", borderColor: "var(--bd)" }}
            >
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-[#008361] text-white flex items-center justify-center">
                  <Apple size={18} />
                </div>
                <div>
                  <div className="text-xs font-bold">{t("Nutrition & Food Library")}</div>
                  <div className="text-[11px] text-sr-muted">{t("Manage exclusions & preferences")}</div>
                </div>
              </div>
              <ChevronRight size={16} className="text-sr-muted" />
            </Link>

            <Link
              href="/app/exercises"
              className="p-4 rounded-[22px] border flex items-center justify-between hover:border-sr-accent/50 transition-colors"
              style={{ backgroundColor: "var(--card)", borderColor: "var(--bd)" }}
            >
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-sr-brand text-white flex items-center justify-center">
                  <BookOpen size={18} />
                </div>
                <div>
                  <div className="text-xs font-bold">{t("Exercise Library")}</div>
                  <div className="text-[11px] text-sr-muted">{t("708 verified movements")}</div>
                </div>
              </div>
              <ChevronRight size={16} className="text-sr-muted" />
            </Link>
          </div>
        </div>
      </main>

      <UserProfileMenu isOpen={isProfileOpen} onClose={() => setIsProfileOpen(false)} />
    </div>
  );
}
