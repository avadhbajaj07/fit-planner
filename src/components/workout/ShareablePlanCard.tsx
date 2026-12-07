"use client";

import React, { useState } from "react";
import {
  Share2,
  Copy,
  Check,
  Dumbbell,
  Calendar,
  Clock,
  Sparkles,
  Award
} from "lucide-react";
import { GeneratedPlan } from "@/lib/engine/types";

interface ShareablePlanCardProps {
  plan: GeneratedPlan;
}

export const ShareablePlanCard: React.FC<ShareablePlanCardProps> = ({ plan }) => {
  const [copied, setCopied] = useState(false);

  const handleShare = async () => {
    const summaryText = `🔥 My ShapeRadar · Team Garradas Blueprint:\n• Split: ${plan.split.replace(/_/g, " ").toUpperCase()}\n• Schedule: ${plan.daysPerWeek} Days / Week\n• Environment: Commercial Gym\n\nBuilt on ShapeRadar — Team Garradas Methodology.`;

    if (typeof navigator !== "undefined" && navigator.clipboard) {
      await navigator.clipboard.writeText(summaryText);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    }
  };

  const splitFormatted =
    plan.split === "ab"
      ? "AB Split (2 Days)"
      : plan.split === "abc"
      ? "ABC Split (3 Days)"
      : plan.split === "abcd"
      ? "ABCD Split (4 Days)"
      : plan.split === "abcde"
      ? "ABCDE Split (5 Days)"
      : plan.split === "full_body"
      ? "Full Body Strength"
      : plan.split === "upper_lower"
      ? "Upper / Lower Split"
      : "Push / Pull / Legs";

  return (
    <div className="w-full max-w-md mx-auto">
      {/* High-Resolution Branded Athlete Card (No Private Health Data) */}
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-sr-panel via-sr-raised to-sr-canvas border-2 border-sr-accent/50 p-6 shadow-2xl">
        {/* Glow ambient */}
        <div className="absolute -top-12 -right-12 w-40 h-40 bg-sr-accent/15 rounded-full blur-2xl pointer-events-none" />

        {/* Brand Header */}
        <div className="flex items-center justify-between pb-4 border-b border-sr-line/60">
          <div className="flex items-center gap-2">
            <div className="w-7 h-7 rounded-lg bg-sr-canvas border border-sr-accent flex items-center justify-center text-sr-accent font-bold text-xs">
              FP
            </div>
            <div>
              <div className="text-xs font-bold text-sr-ink tracking-tight">
                FIT PLANNER
              </div>
              <div className="text-[9px] font-mono text-sr-accent tracking-widest uppercase">
                Athlete OS
              </div>
            </div>
          </div>

          <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-sr-panel text-sr-muted border border-sr-line">
            Verified Blueprint
          </span>
        </div>

        {/* Plan Core Title */}
        <div className="my-5">
          <div className="text-[10px] uppercase font-mono tracking-widest text-sr-accent">
            Training Structure
          </div>
          <h3 className="text-2xl font-extrabold text-sr-ink tracking-tight mt-0.5">
            {splitFormatted}
          </h3>
          <p className="text-xs text-sr-muted mt-1 capitalize font-medium">
            Goal: {plan.goal.replace(/_/g, " ")} · {plan.fitnessLevel.replace(/_/g, " ")}
          </p>
        </div>

        {/* Metrics Grid */}
        <div className="grid grid-cols-2 gap-3 my-4">
          <div className="bg-sr-canvas/80 p-3 rounded-2xl border border-sr-line/50">
            <div className="flex items-center gap-1.5 text-[10px] text-sr-muted">
              <Calendar size={12} className="text-sr-accent" /> Cadence
            </div>
            <div className="text-xl font-bold num-mono text-sr-ink mt-1">
              {plan.daysPerWeek} <span className="text-xs text-sr-muted">days/wk</span>
            </div>
          </div>

          <div className="bg-sr-canvas/80 p-3 rounded-2xl border border-sr-line/50">
            <div className="flex items-center gap-1.5 text-[10px] text-sr-muted">
              <Clock size={12} className="text-sr-accent" /> Session
            </div>
            <div className="text-xl font-bold num-mono text-sr-accent mt-1">
              {plan.durationMinutes} <span className="text-xs text-sr-muted">min</span>
            </div>
          </div>
        </div>

        {/* 7-Day Dots Strip */}
        <div className="p-3 bg-sr-canvas/60 rounded-2xl border border-sr-line/40 flex items-center justify-between">
          <span className="text-[10px] text-sr-muted font-mono">Week Layout:</span>
          <div className="flex items-center gap-1.5">
            {plan.weeklySessions.map((s, idx) => (
              <span
                key={idx}
                className={`w-5 h-5 rounded-md flex items-center justify-center text-[10px] font-mono font-bold ${
                  s.isRestDay
                    ? "bg-sr-panel text-sr-muted/40"
                    : "bg-sr-brand text-white"
                }`}
              >
                {s.dayName.slice(0, 1)}
              </span>
            ))}
          </div>
        </div>

        {/* Footer Tagline */}
        <div className="mt-4 pt-3 border-t border-sr-line/40 flex items-center justify-between text-[10px] text-sr-muted font-mono">
          <span>Your Goals. Your Body. Your Plan.</span>
          <span className="text-sr-accent">fitplanner.app</span>
        </div>
      </div>

      {/* Share / Copy Button */}
      <div className="mt-3 flex justify-center">
        <button
          type="button"
          onClick={handleShare}
          className="w-full h-11 rounded-xl bg-sr-panel border border-sr-line hover:border-sr-accent text-xs font-semibold text-sr-ink flex items-center justify-center gap-2 active:scale-95 transition-all"
        >
          {copied ? (
            <>
              <Check size={14} className="text-[#28DA8B]" />
              <span className="text-[#28DA8B]">Summary Copied to Clipboard!</span>
            </>
          ) : (
            <>
              <Share2 size={14} className="text-sr-accent" />
              <span>Share Plan Card Summary</span>
            </>
          )}
        </button>
      </div>
    </div>
  );
};
