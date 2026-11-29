"use client";

import React, { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  User,
  Shield,
  ShieldCheck,
  CreditCard,
  Download,
  Trash2,
  LogOut,
  ChevronRight,
  CheckCircle2,
  FileText,
  Sliders,
  Camera,
  Edit3,
  Clock,
  Gift,
  Bell,
  X,
  AlertTriangle
} from "lucide-react";
import { IosNavBar } from "@/components/layout/IosNavBar";
import { useAuth } from "@/lib/auth/authContext";
import { MemberAvatar } from "@/components/navigation/MemberAvatar";
import {
  loadAssessmentProgress,
  saveAssessmentProgress,
  clearAssessmentProgress
} from "@/lib/assessment/storage";
import { AssessmentAnswers, Goal, EquipmentOption, RestrictionType } from "@/lib/engine/types";
import {
  ASSESSMENT_CATEGORIES,
  analyzeAssessmentChangeImpact
} from "@/lib/member/assessmentLabels";
import {
  loadOrCreateMemberProgram,
  MemberProgramState
} from "@/lib/member/progressionService";
import { BodyMeasurementsAndPhotos } from "@/components/profile/BodyMeasurementsAndPhotos";
import { supabase } from "@/lib/supabase/client";

export default function ProfilePage() {
  const router = useRouter();
  const { user, logout, updateProfileFields } = useAuth();

  const [answers, setAnswers] = useState<AssessmentAnswers>({});
  const [program, setProgram] = useState<MemberProgramState | null>(null);
  const [editingName, setEditingName] = useState(false);
  const [nameInput, setNameInput] = useState("");
  const [uploadingAvatar, setUploadingAvatar] = useState(false);

  // Edit 22 Preferences Modal
  const [showPrefEditor, setShowPrefEditor] = useState(false);
  const [draftAnswers, setDraftAnswers] = useState<AssessmentAnswers>({});
  const [savingPrefs, setSavingPrefs] = useState(false);
  const [prefFeedback, setPrefFeedback] = useState<string | null>(null);

  // Security / Compliance states
  const [dataExported, setDataExported] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [deletingAccount, setDeletingAccount] = useState(false);
  const [subDetails, setSubDetails] = useState<any>(null);
  const [daysRemaining, setDaysRemaining] = useState<number | null>(null);

  useEffect(() => {
    if (user) {
      setNameInput(user.fullName || "");
    }
    const loaded = loadAssessmentProgress();
    setAnswers(loaded);
    setDraftAnswers(loaded);
  }, [user]);

  useEffect(() => {
    let active = true;
    async function loadProfileExtended() {
      if (!user) return;
      const prog = await loadOrCreateMemberProgram(user.id, user.isDemoAccount, loadAssessmentProgress());
      if (active) setProgram(prog);

      if (supabase && !user.isDemoAccount) {
        const [{ data: assessRow }, { data: subRow }] = await Promise.all([
          supabase.from("member_assessments").select("raw_answers_json").eq("user_id", user.id).maybeSingle(),
          supabase.from("subscriptions").select("*").eq("user_id", user.id).maybeSingle()
        ]);
        if (assessRow?.raw_answers_json && active) {
          setAnswers(assessRow.raw_answers_json);
          setDraftAnswers(assessRow.raw_answers_json);
        }
        if (subRow && active) {
          setSubDetails(subRow);
          if (subRow.current_period_end) {
            setDaysRemaining(
              Math.max(0, Math.ceil((new Date(subRow.current_period_end).getTime() - Date.now()) / (1000 * 60 * 60 * 24)))
            );
          }
        }
      }
    }
    loadProfileExtended();
    return () => {
      active = false;
    };
  }, [user]);

  const handleSaveName = async () => {
    if (!nameInput.trim()) return;
    await updateProfileFields({ fullName: nameInput.trim() });
    setEditingName(false);
  };

  const handleAvatarUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !user) return;
    setUploadingAvatar(true);

    try {
      if (supabase && !user.isDemoAccount) {
        const ext = file.name.split(".").pop() || "jpg";
        const path = `${user.id}/avatar_${Date.now()}.${ext}`;
        const { error } = await supabase.storage.from("avatars").upload(path, file, { upsert: true });
        if (!error) {
          const { data } = supabase.storage.from("avatars").getPublicUrl(path);
          await updateProfileFields({ avatarUrl: data.publicUrl });
        }
      } else {
        const reader = new FileReader();
        reader.onload = async () => {
          await updateProfileFields({ avatarUrl: String(reader.result) });
        };
        reader.readAsDataURL(file);
      }
    } finally {
      setUploadingAvatar(false);
      e.target.value = "";
    }
  };

  const handleRemoveAvatar = async () => {
    await updateProfileFields({ avatarUrl: null });
  };

  const handleSavePreferences = async () => {
    setSavingPrefs(true);
    setPrefFeedback(null);
    const impact = analyzeAssessmentChangeImpact(answers, draftAnswers);
    saveAssessmentProgress(draftAnswers);
    setAnswers(draftAnswers);

    try {
      if (supabase && user && !user.isDemoAccount) {
        const { data: sessionData } = await supabase.auth.getSession();
        const token = sessionData?.session?.access_token;
        if (token) {
          await fetch("/api/member/preferences", {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              Authorization: `Bearer ${token}`
            },
            body: JSON.stringify({ prevAnswers: answers, nextAnswers: draftAnswers })
          });
        }
      }
      setPrefFeedback(impact.summary);
      setShowPrefEditor(false);
      if (user) {
        const refreshed = await loadOrCreateMemberProgram(user.id, user.isDemoAccount, draftAnswers);
        setProgram(refreshed);
      }
    } catch (e: any) {
      setPrefFeedback("Saved locally, server sync note: " + e.message);
    } finally {
      setSavingPrefs(false);
    }
  };

  const handleExportData = async () => {
    let payload: any = {
      userProfile: user,
      assessmentBlueprint: answers,
      exportedAt: new Date().toISOString()
    };

    if (supabase && user && !user.isDemoAccount) {
      try {
        const { data } = await supabase.auth.getSession();
        if (data?.session?.access_token) {
          const res = await fetch("/api/member/account", {
            headers: { Authorization: `Bearer ${data.session.access_token}` }
          });
          if (res.ok) payload = await res.json();
        }
      } catch {}
    }

    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `shaperadar_data_export_${Date.now()}.json`;
    a.click();
    setDataExported(true);
    setTimeout(() => setDataExported(false), 3000);
  };

  const handleDeleteAccount = async () => {
    setDeletingAccount(true);
    try {
      if (supabase && user && !user.isDemoAccount) {
        const { data } = await supabase.auth.getSession();
        if (data?.session?.access_token) {
          await fetch("/api/member/account", {
            method: "DELETE",
            headers: { Authorization: `Bearer ${data.session.access_token}` }
          });
        }
      }
      clearAssessmentProgress();
      await logout();
      router.push("/");
    } finally {
      setDeletingAccount(false);
    }
  };

  // Build real timeline milestones from persisted history
  const timelineEvents = [
    answers.goal && {
      label: "Assessment Completed",
      detail: `Primary goal: ${String(answers.goal).replace(/_/g, " ")}`,
      date: user?.createdAt ? new Date(user.createdAt).toLocaleDateString("en-GB") : "Saved"
    },
    ...(program?.logs && program.logs.length > 0
      ? [
          {
            label: "First Workout Logged",
            detail: program.logs[program.logs.length - 1].sessionTitle,
            date: new Date(program.logs[program.logs.length - 1].completedAt).toLocaleDateString("en-GB")
          }
        ]
      : []),
    ...(program?.weeks
      .filter((w) => w.status === "completed")
      .map((w) => ({
        label: `Week ${w.weekNumber} Completed`,
        detail: `${program.plan.split.replace(/_/g, " ")} cycle`,
        date: w.completedAt ? new Date(w.completedAt).toLocaleDateString("en-GB") : "Completed"
      })) || []),
    ...(program?.completedAt
      ? [
          {
            label: "Program Completed",
            detail: `${program.totalWeeks}-week block finished`,
            date: new Date(program.completedAt).toLocaleDateString("en-GB")
          }
        ]
      : [])
  ].filter(Boolean) as { label: string; detail: string; date: string }[];

  return (
    <div className="flex-1 max-w-4xl w-full mx-auto p-4 md:p-6 space-y-6 pb-32 sm:pb-16">
      <IosNavBar
        title="Member Profile"
        subtitle={user ? `${user.fullName} · ${user.email}` : "Loading member profile..."}
      />

      {prefFeedback && (
        <div className="p-3.5 rounded-2xl bg-[#28DACC]/15 border border-[#28DACC]/40 text-xs text-[#28DACC] flex items-center justify-between">
          <span>{prefFeedback}</span>
          <button type="button" onClick={() => setPrefFeedback(null)}>
            <X size={14} />
          </button>
        </div>
      )}

      {/* SECTION A: PROFILE IDENTITY */}
      <div className="ios-glass-card rounded-3xl p-5 md:p-6 border border-[#28525B] space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="relative">
              <MemberAvatar
                fullName={user?.fullName}
                email={user?.email}
                avatarUrl={user?.avatarUrl}
                sizeClass="w-16 h-16"
                textClass="text-xl"
              />
              <label
                className="absolute -bottom-1 -right-1 w-7 h-7 rounded-full bg-[#28DACC] text-[#07151D] flex items-center justify-center cursor-pointer shadow-md"
                title="Upload profile photo"
              >
                <Camera size={13} />
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleAvatarUpload}
                  disabled={uploadingAvatar}
                  className="hidden"
                />
              </label>
            </div>

            <div className="space-y-1">
              {editingName ? (
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={nameInput}
                    onChange={(e) => setNameInput(e.target.value)}
                    className="h-8 px-2.5 rounded-lg bg-[#07151D] border border-[#28DACC] text-sm text-[#F4F9FA] focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={handleSaveName}
                    className="px-3 py-1 rounded-lg bg-[#28DACC] text-[#07151D] text-xs font-bold"
                  >
                    Save
                  </button>
                </div>
              ) : (
                <div className="flex items-center gap-2">
                  <h2 className="text-lg font-bold text-[#F4F9FA]">
                    {user?.fullName || "Loading..."}
                  </h2>
                  <button
                    type="button"
                    onClick={() => setEditingName(true)}
                    className="text-[#A8C5CA] hover:text-[#28DACC]"
                    aria-label="Edit display name"
                  >
                    <Edit3 size={14} />
                  </button>
                </div>
              )}
              <p className="text-xs text-[#A8C5CA]">{user?.email}</p>
              <div className="flex flex-wrap items-center gap-2 pt-0.5 text-[11px] font-mono">
                <span className="px-2 py-0.5 rounded-full bg-[#28DACC]/15 text-[#28DACC] border border-[#28DACC]/30">
                  {user?.membershipStatus === "active" ? "Active Membership" : user?.membershipStatus === "expired" ? "Membership Expired" : "Free Member"}
                </span>
                {answers.goal && (
                  <span className="px-2 py-0.5 rounded-full bg-[#102831] text-[#F4F9FA] border border-[#28525B] capitalize">
                    Goal: {String(answers.goal).replace(/_/g, " ")}
                  </span>
                )}
                {answers.fitnessLevel && (
                  <span className="px-2 py-0.5 rounded-full bg-[#102831] text-[#A8C5CA] border border-[#28525B] capitalize">
                    Level: {String(answers.fitnessLevel).replace(/_/g, " ")}
                  </span>
                )}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {user?.avatarUrl && (
              <button
                type="button"
                onClick={handleRemoveAvatar}
                className="px-3 py-2 rounded-xl bg-[#102831] border border-[#28525B] text-xs text-[#A8C5CA] hover:text-white"
              >
                Remove Photo
              </button>
            )}
            <button
              type="button"
              onClick={() => setShowPrefEditor(true)}
              className="px-3.5 py-2 rounded-xl bg-[#28DACC] text-[#07151D] text-xs font-bold flex items-center gap-1.5"
            >
              <Sliders size={14} />
              <span>Edit My Preferences</span>
            </button>
          </div>
        </div>

        {/* Subscription summary strip */}
        {subDetails && (
          <div className="p-3 rounded-2xl bg-[#07151D]/70 border border-[#28525B]/60 flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-2 text-[#A8C5CA]">
              <CreditCard size={14} className="text-[#28DACC]" />
              <span>
                Plan: <strong className="text-[#F4F9FA]">{subDetails.tier_months}-Month</strong> ({subDetails.is_sandbox ? "TEST / Preview" : subDetails.provider})
                {daysRemaining !== null && <> · <strong className="text-[#28DACC]">{daysRemaining} days left</strong></>}
              </span>
            </div>
            <Link href="/membership" className="text-[#28DACC] font-semibold hover:underline">
              Manage / Renew &rarr;
            </Link>
          </div>
        )}
      </div>

      {/* SECTION B: ALL 22 ASSESSMENT ANSWERS */}
      <div className="space-y-3">
        <div className="flex items-center justify-between px-1">
          <div>
            <div className="text-[11px] font-mono uppercase tracking-wider text-[#A8C5CA]">
              Initial Onboarding Blueprint
            </div>
            <h3 className="text-base font-bold text-[#F4F9FA]">My 22 Assessment Answers</h3>
          </div>
          <button
            type="button"
            onClick={() => setShowPrefEditor(true)}
            className="text-xs font-semibold text-[#28DACC] hover:underline"
          >
            Update Answers
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {ASSESSMENT_CATEGORIES.map((group) => (
            <div key={group.id} className="ios-glass-card rounded-3xl p-4 border border-[#28525B] space-y-2.5">
              <div>
                <div className="text-xs font-bold text-[#28DACC] uppercase font-mono">{group.title}</div>
                <div className="text-[11px] text-[#A8C5CA]">{group.description}</div>
              </div>
              <div className="divide-y divide-[#28525B]/40">
                {group.fields.map((field) => (
                  <div key={String(field.key)} className="py-2 flex items-center justify-between gap-3 text-xs">
                    <span className="text-[#A8C5CA]">{field.label}</span>
                    <span className="font-semibold text-[#F4F9FA] text-right capitalize">
                      {field.format(answers[field.key], answers)}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* SECTION D & E: BODY MEASUREMENTS & PROGRESS PHOTOS */}
      <BodyMeasurementsAndPhotos user={user} currentWeek={program?.currentWeek || 1} />

      {/* SECTION F: FITNESS JOURNEY TIMELINE */}
      <div className="ios-glass-card rounded-3xl p-5 md:p-6 border border-[#28525B] space-y-3">
        <div className="text-[11px] font-mono uppercase tracking-wider text-[#28DACC] flex items-center gap-1.5">
          <Clock size={14} /> Fitness Journey Timeline
        </div>
        {timelineEvents.length > 0 ? (
          <div className="space-y-3 pt-1">
            {timelineEvents.map((ev, i) => (
              <div key={i} className="flex items-start justify-between gap-3 p-3 rounded-2xl bg-[#07151D]/60 border border-[#28525B]/40">
                <div className="flex items-start gap-2.5">
                  <CheckCircle2 size={16} className="text-[#28DA8B] shrink-0 mt-0.5" />
                  <div>
                    <div className="text-xs font-bold text-[#F4F9FA]">{ev.label}</div>
                    <div className="text-[11px] text-[#A8C5CA] capitalize">{ev.detail}</div>
                  </div>
                </div>
                <span className="text-[10px] font-mono text-[#A8C5CA] shrink-0">{ev.date}</span>
              </div>
            ))}
          </div>
        ) : (
          <p className="text-xs text-[#A8C5CA]">Complete your assessment and first workout to build your journey timeline.</p>
        )}
      </div>

      {/* SECTION G: ACCOUNT, REFERRALS, SECURITY & PRIVACY */}
      <div id="account-security" className="space-y-4">
        <div className="text-[11px] font-mono uppercase tracking-wider text-[#A8C5CA] px-3">
          Account, Security &amp; Privacy
        </div>
        <div className="ios-inset-group">
          <Link href="/membership" className="ios-inset-row hover:bg-[#102831]/50">
            <div className="flex items-center gap-3">
              <CreditCard size={18} className="text-[#28DACC]" />
              <div>
                <div className="text-sm font-semibold text-[#F4F9FA]">Membership &amp; Billing</div>
                <div className="text-xs text-[#A8C5CA]">Manage plan tier, expiry and renewal</div>
              </div>
            </div>
            <ChevronRight size={16} className="text-[#A8C5CA]" />
          </Link>

          <Link href="/app/referrals" className="ios-inset-row hover:bg-[#102831]/50">
            <div className="flex items-center gap-3">
              <Gift size={18} className="text-[#28DACC]" />
              <div>
                <div className="text-sm font-semibold text-[#F4F9FA]">Invite Friends &amp; Referral Rewards</div>
                <div className="text-xs text-[#A8C5CA]">Code: {user?.referralCode || "Generated automatically"}</div>
              </div>
            </div>
            <ChevronRight size={16} className="text-[#A8C5CA]" />
          </Link>

          <Link href="/app/notifications" className="ios-inset-row hover:bg-[#102831]/50">
            <div className="flex items-center gap-3">
              <Bell size={18} className="text-[#28DACC]" />
              <div>
                <div className="text-sm font-semibold text-[#F4F9FA]">Notification Preferences</div>
                <div className="text-xs text-[#A8C5CA]">Workout reminders, expiry alerts and referral updates</div>
              </div>
            </div>
            <ChevronRight size={16} className="text-[#A8C5CA]" />
          </Link>

          <div className="ios-inset-row">
            <div className="flex items-center gap-3">
              <Shield size={18} className="text-[#28DACC]" />
              <div>
                <div className="text-sm font-semibold text-[#F4F9FA]">Connected Authentication</div>
                <div className="text-xs text-[#A8C5CA] capitalize">
                  Active providers: {(user?.providers || ["email"]).join(", ")}
                </div>
              </div>
            </div>
            <Link href="/auth/forgot-password" className="text-xs font-semibold text-[#28DACC] hover:underline">
              Reset Password
            </Link>
          </div>

          <div className="ios-inset-row">
            <div className="flex items-center gap-3">
              <Download size={18} className="text-[#28DACC]" />
              <div>
                <div className="text-sm font-semibold text-[#F4F9FA]">Export Personal Data (GDPR)</div>
                <div className="text-xs text-[#A8C5CA]">Download JSON copy of assessments, logs and measurements</div>
              </div>
            </div>
            <button
              type="button"
              onClick={handleExportData}
              className="px-3 py-1.5 rounded-xl bg-[#102831] border border-[#28525B] text-xs font-semibold text-[#28DACC]"
            >
              {dataExported ? "✓ Downloaded" : "Export"}
            </button>
          </div>

          <div className="ios-inset-row">
            <div className="flex items-center gap-3">
              <Trash2 size={18} className="text-[#FF5C5C]" />
              <div>
                <div className="text-sm font-semibold text-[#FF5C5C]">Delete Account &amp; Data</div>
                <div className="text-xs text-[#A8C5CA]">Irreversibly erase all stored records and private photos</div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setShowDeleteConfirm(true)}
              className="px-3 py-1.5 rounded-xl bg-[#FF5C5C]/15 border border-[#FF5C5C]/40 text-xs font-semibold text-[#FF5C5C]"
            >
              Delete
            </button>
          </div>

          <div className="ios-inset-row">
            <button
              type="button"
              aria-label="Log Out"
              onClick={async () => {
                await logout();
                router.push("/auth/login");
              }}
              className="w-full flex items-center justify-center gap-2 py-1 text-xs font-bold text-[#FF5C5C]"
            >
              <LogOut size={15} />
              <span>Log Out</span>
            </button>
          </div>
        </div>

        <div className="ios-inset-group">
          {[
            { label: "Privacy Policy (GDPR / Swiss FADP)", href: "/privacy" },
            { label: "Terms and Conditions & Refund Policy", href: "/terms" },
            { label: "Medical & Exercise Disclaimer", href: "/disclaimer" }
          ].map((item) => (
            <Link key={item.href} href={item.href} className="ios-inset-row hover:bg-[#102831]/50">
              <div className="flex items-center gap-3">
                <FileText size={18} className="text-[#A8C5CA]" />
                <span className="text-sm text-[#F4F9FA]">{item.label}</span>
              </div>
              <ChevronRight size={16} className="text-[#A8C5CA]" />
            </Link>
          ))}
        </div>
      </div>

      {/* SECTION C: EDIT MY PREFERENCES MODAL */}
      {showPrefEditor && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
          <div className="w-full max-w-lg max-h-[85vh] overflow-y-auto bg-[#0E242C] border border-[#28525B] rounded-3xl p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-[#F4F9FA]">Edit My Fitness Preferences</h3>
              <button type="button" onClick={() => setShowPrefEditor(false)} className="text-[#A8C5CA]">
                <X size={18} />
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <label className="block text-[#A8C5CA] mb-1">Primary Goal</label>
                <select
                  value={draftAnswers.goal || "build_muscle"}
                  onChange={(e) => setDraftAnswers({ ...draftAnswers, goal: e.target.value as Goal })}
                  className="w-full h-10 px-3 rounded-xl bg-[#07151D] border border-[#28525B] text-[#F4F9FA]"
                >
                  <option value="build_muscle">Build Muscle</option>
                  <option value="lose_weight">Lose Weight</option>
                  <option value="improve_fitness">Improve Fitness / Longevity</option>
                  <option value="maintain">Maintain</option>
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[#A8C5CA] mb-1">Location</label>
                  <select
                    value={draftAnswers.location || "home"}
                    onChange={(e) => setDraftAnswers({ ...draftAnswers, location: e.target.value as any })}
                    className="w-full h-10 px-3 rounded-xl bg-[#07151D] border border-[#28525B] text-[#F4F9FA]"
                  >
                    <option value="home">Home</option>
                    <option value="gym">Commercial Gym</option>
                    <option value="both">Both</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[#A8C5CA] mb-1">Days / Week</label>
                  <select
                    value={draftAnswers.daysPerWeek || 4}
                    onChange={(e) => setDraftAnswers({ ...draftAnswers, daysPerWeek: Number(e.target.value) })}
                    className="w-full h-10 px-3 rounded-xl bg-[#07151D] border border-[#28525B] text-[#F4F9FA]"
                  >
                    {[2, 3, 4, 5, 6].map((d) => (
                      <option key={d} value={d}>{d} days / week</option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-[#A8C5CA] mb-1">Available Equipment</label>
                <div className="flex flex-wrap gap-1.5">
                  {(["bodyweight", "dumbbells", "resistance_bands", "basic_home_gym", "fully_equipped_gym"] as EquipmentOption[]).map((eq) => {
                    const active = (draftAnswers.equipment || []).includes(eq);
                    return (
                      <button
                        key={eq}
                        type="button"
                        onClick={() => {
                          const cur = draftAnswers.equipment || [];
                          const next = active ? cur.filter((x) => x !== eq) : [...cur, eq];
                          setDraftAnswers({ ...draftAnswers, equipment: next.length ? next : ["bodyweight"] });
                        }}
                        className={`px-2.5 py-1 rounded-lg capitalize border ${
                          active ? "bg-[#28DACC] text-[#07151D] border-[#28DACC] font-bold" : "bg-[#07151D] text-[#A8C5CA] border-[#28525B]"
                        }`}
                      >
                        {eq.replace(/_/g, " ")}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <label className="block text-[#A8C5CA] mb-1">Physical Limitations / Injuries</label>
                <div className="flex flex-wrap gap-1.5">
                  {(["none", "back", "knee", "shoulder", "other"] as RestrictionType[]).map((r) => {
                    const active = (draftAnswers.restrictions || ["none"]).includes(r);
                    return (
                      <button
                        key={r}
                        type="button"
                        onClick={() => {
                          if (r === "none") {
                            setDraftAnswers({ ...draftAnswers, restrictions: ["none"] });
                          } else {
                            const cur = (draftAnswers.restrictions || []).filter((x) => x !== "none");
                            const next = active ? cur.filter((x) => x !== r) : [...cur, r];
                            setDraftAnswers({ ...draftAnswers, restrictions: next.length ? next : ["none"] });
                          }
                        }}
                        className={`px-2.5 py-1 rounded-lg capitalize border ${
                          active ? "bg-[#FFB020] text-[#07151D] border-[#FFB020] font-bold" : "bg-[#07151D] text-[#A8C5CA] border-[#28525B]"
                        }`}
                      >
                        {r}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Impact preview */}
              <div className="p-3 rounded-xl bg-[#07151D] border border-[#28525B] text-[11px] text-[#A8C5CA] space-y-1">
                <div className="font-bold text-[#28DACC] flex items-center gap-1">
                  <AlertTriangle size={12} /> Plan Impact Preview
                </div>
                <p>{analyzeAssessmentChangeImpact(answers, draftAnswers).summary}</p>
                <p className="text-[#28DA8B]">Your completed workout logs will always be preserved.</p>
              </div>
            </div>

            <div className="flex gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowPrefEditor(false)}
                className="flex-1 py-2.5 rounded-xl bg-[#07151D] border border-[#28525B] text-xs text-[#A8C5CA]"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleSavePreferences}
                disabled={savingPrefs}
                className="flex-1 py-2.5 rounded-xl bg-[#28DACC] text-[#07151D] text-xs font-bold"
              >
                {savingPrefs ? "Saving Version..." : "Save & Update"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* DELETE CONFIRMATION MODAL */}
      {showDeleteConfirm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
          <div className="w-full max-w-sm bg-[#102831] border border-[#FF5C5C]/50 rounded-3xl p-6 shadow-2xl">
            <div className="w-10 h-10 rounded-2xl bg-[#FF5C5C]/20 text-[#FF5C5C] flex items-center justify-center mx-auto mb-3">
              <Trash2 size={20} />
            </div>
            <h3 className="text-base font-bold text-center text-[#F4F9FA]">Delete All Account Data?</h3>
            <p className="text-xs text-center text-[#A8C5CA] mt-2 leading-relaxed">
              This irreversible action permanently removes your assessments, workout logs, measurements, and private progress photos.
            </p>
            <div className="mt-5 flex gap-2">
              <button
                type="button"
                onClick={() => setShowDeleteConfirm(false)}
                className="flex-1 py-2.5 rounded-xl bg-[#07151D] border border-[#28525B] text-xs text-[#A8C5CA]"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleDeleteAccount}
                disabled={deletingAccount}
                className="flex-1 py-2.5 rounded-xl bg-[#FF5C5C] text-white text-xs font-bold"
              >
                {deletingAccount ? "Deleting..." : "Confirm Delete"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
