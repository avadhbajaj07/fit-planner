"use client";

import { useLanguage } from "@/lib/i18n/LanguageContext";
import { LanguageDropdown } from "@/components/navigation/LanguageDropdown";
import { BrandMark } from "@/components/brand/BrandMark";
import { BUSINESS_ADDRESS, BUSINESS_CONTACT_EMAIL, BUSINESS_NAME, BUSINESS_TAX_ID } from "@/lib/legal/business";
import React, { useState, useEffect, useRef } from "react";
import Link from "next/link";
import Image from "next/image";
import dynamic from "next/dynamic";
import { StrengthChartSkeleton } from "@/components/charts/StrengthProgressChart";
import {
  DEMO_PRIMARY_SERIES,
  DEMO_COMPARISON_SERIES,
  DEMO_METRICS,
  DEMO_CHART_CONFIG
} from "@/lib/chart/demoData";
import { MemberAvatar } from "@/components/navigation/MemberAvatar";
import { UserProfileMenu } from "@/components/navigation/UserProfileMenu";
import { useAuth } from "@/lib/auth/authContext";
import {
  ArrowRight,
  Dumbbell,
  Check,
  ChevronDown,
  ChevronRight,
  ChevronLeft,
  Apple,
  TrendingUp,
  Heart,
  Zap
} from "lucide-react";

const DynamicStrengthChart = dynamic(
  () =>
    import("@/components/charts/StrengthProgressChart").then((mod) => mod.StrengthProgressChart),
  {
    ssr: false,
    loading: () => <StrengthChartSkeleton />
  }
);

const footerSectionLinks = [
  { href: "#workout-plan", label: "Workouts" },
  { href: "#progressive-overload", label: "Progressive Overload" },
  { href: "#nutrition", label: "Nutrition" },
  { href: "#methodology", label: "Training Methodology" },
  { href: "#faq", label: "FAQ" },
];

export default function LandingPage() {
  const { t } = useLanguage();
  const [openFaq, setOpenFaq] = useState<number | null>(null);
  const [isProfileMenuOpen, setIsProfileMenuOpen] = useState(false);
  const [activeHomeSlide, setActiveHomeSlide] = useState(0);
  const { user, isLoading } = useAuth();

  useEffect(() => {
    if (isLoading || !user) return;

    const url = new URL(window.location.href);
    if (url.searchParams.get("account") !== "open") return;

    setIsProfileMenuOpen(true);
    url.searchParams.delete("account");
    window.history.replaceState(null, "", url);
  }, [isLoading, user]);

  const touchStartX = useRef<number | null>(null);
  const touchEndX = useRef<number | null>(null);

  const handleTouchStart = (e: React.TouchEvent) => {
    touchStartX.current = e.targetTouches[0].clientX;
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    touchEndX.current = e.targetTouches[0].clientX;
  };

  const handleTouchEnd = () => {
    if (touchStartX.current === null || touchEndX.current === null) return;
    const diff = touchStartX.current - touchEndX.current;
    if (diff > 50) {
      handleNextHomeSlide();
    } else if (diff < -50) {
      handlePrevHomeSlide();
    }
    touchStartX.current = null;
    touchEndX.current = null;
  };

  const homeSlides = [
    {
      id: 1,
      tag: "SMART TRACKING",
      shortTitle: "Smart Tracking",
      title: "Log Every Lift & Set With Zero Friction",
      description: "Live Focus Mode timers, rest interval alerts, and inline weight tracking for every gym set.",
      stat: "90–120s compounds · 45–60s isolations",
      image: "/images/home/showcase-workout.png",
      imageAlt: "Workout logging preview showing sets, reps, and Focus Mode rest timers"
    },
    {
      id: 2,
      tag: "TEAM GARRADAS SPLITS",
      shortTitle: "Split Architecture",
      title: "Structured Commercial Gym Split Architecture",
      description: "Programmed from AB, Full Body, ABC, ABCD, and ABCDE templates matched to your experience and schedule.",
      stat: "700+ RepDB exercises integrated cleanly",
      image: "/images/home/showcase-training.png",
      imageAlt: "Concept preview showing a weekly training dashboard and a gym strength session"
    },
    {
      id: 3,
      tag: "RECOVERY & SAFETY",
      shortTitle: "Joint Safety",
      title: "Warm-Up Protocol & Contraindication Protection",
      description: "Every workout includes 5–10 min cardio, band mobility, progressive ramp sets, and safe alternatives for sensitive joints.",
      stat: "40–50% · 60–70% · 80% progressive warm-up",
      image: "/images/home/showcase-recovery.png",
      imageAlt: "Concept preview showing anatomical movement guides and warm-up protocol"
    },
    {
      id: 4,
      tag: "MIFFLIN-ST JEOR NUTRITION",
      shortTitle: "Macro Nutrition",
      title: "Mifflin-St Jeor Calorie & Macro Targets Daily",
      description: "Automatic BMR and TDEE calibration with 2.0 g/kg protein, 0.8 g/kg fat, and allergen-filtered meal options.",
      stat: "±300 kcal structured goal adjustments",
      image: "/images/home/showcase-nutrition.png",
      imageAlt: "Concept preview showing a nutrition log and macro meal plan screen"
    },
    {
      id: 5,
      tag: "PERSONAL RECORDS",
      shortTitle: "PR Milestones",
      title: "Track Weight Progress & Adherence Over Time",
      description: "Chronological lift history, weigh-ins, body measurements, progress photos, and structured diet adherence.",
      stat: "Real recorded user data only",
      image: "/images/home/showcase-records.png",
      imageAlt: "Concept preview showing strength records, charts, and workout totals"
    }
  ];

  const objectives = [
    {
      id: "lose_weight",
      badge: "TDEE − 300 kcal",
      title: "Weight Loss",
      desc: "Controlled 300 kcal deficit paired with structured gym strength work to preserve lean muscle tissue.",
      metric: "2.0 g/kg P · 0.8 g/kg F",
      image: "/images/home/imgi_201_workoutgen-onboarding-objective-card-for-weight-loss_2a3ed471.png"
    },
    {
      id: "maintain",
      badge: "Exact TDEE",
      title: "Weight Maintenance",
      desc: "Balanced maintenance intake alongside progressive commercial gym training for long-term performance and recovery.",
      metric: "TDEE Balance · Steady Strength",
      image: "/images/home/imgi_198_workoutgen-onboarding-objective-card-for-general-fitness_589e88c2.png"
    },
    {
      id: "build_muscle",
      badge: "TDEE + 300 kcal",
      title: "Muscle Gain",
      desc: "Structured 300 kcal lean surplus aligned with Team Garradas AB, Full Body, ABC, ABCD, or ABCDE gym splits.",
      metric: "Progressive Load · Hypertrophy",
      image: "/images/home/imgi_195_workoutgen-onboarding-objective-card-for-muscle-gain_dabfd862.png"
    }
  ];

  useEffect(() => {
    const timer = setInterval(() => {
      setActiveHomeSlide((prev) => (prev + 1) % homeSlides.length);
    }, 5500);
    return () => clearInterval(timer);
  }, [homeSlides.length]);

  const handlePrevHomeSlide = () => {
    setActiveHomeSlide((prev) => (prev - 1 + homeSlides.length) % homeSlides.length);
  };

  const handleNextHomeSlide = () => {
    setActiveHomeSlide((prev) => (prev + 1) % homeSlides.length);
  };

  const currentHomeSlide = homeSlides[activeHomeSlide];

  const faqs = [
    {
      q: "How does Shape Radar work?",
      a: "Shape Radar pairs Ruben Garradas's Team Garradas commercial gym programs (AB, Full Body, ABC, ABCD, ABCDE) with deterministic Mifflin-St Jeor nutrition calculations, hard allergen filtering, and Focus Mode rest timers."
    },
    {
      q: "How is my workout plan selected?",
      a: "Based on your experience level, gender, weekly gym frequency (2–5 days), and any physical limitations, Shape Radar assigns the matching Team Garradas training split with Start-to-Peak RepDB exercise visuals."
    },
    {
      q: "What happens if I have an injury or joint issue?",
      a: "Any reported lower back, knee, or shoulder limitation triggers safe machine or supported exercise substitutions and flags complex cases for coach review."
    },
    {
      q: "Is Shape Radar designed for home workouts or commercial gyms?",
      a: "Shape Radar is built exclusively around structured commercial gym training (free weights, cables, machines, and guided warm-ups) for reliable progression."
    },
    {
      q: "Is nutrition guidance medically certified?",
      a: "No. Shape Radar provides general athletic nutrition targets using the Mifflin-St Jeor equation and is not clinical dietetic therapy. Consult a licensed professional if you have medical conditions."
    },
    {
      q: "How do free fitness calculators and billing work?",
      a: "Our BMR, TDEE, Calorie, Weight Loss, Muscle Gain, and Macro calculators on /tools are completely free with no account required. Full training & progress plans use our 1-, 3-, and 6-month memberships."
    }
  ];

  return (
    <div className="min-h-screen bg-sr-canvas text-sr-ink flex flex-col justify-between selection:bg-sr-brand selection:text-white relative">
      <header className="sticky top-0 z-40 border-b border-sr-line bg-sr-canvas/95 px-4 py-3 backdrop-blur-xl md:px-8">
        <div className="mx-auto flex min-h-11 max-w-6xl items-center justify-between gap-4">
          <Link href="/" className="inline-flex items-center gap-2.5 font-extrabold tracking-tight text-sr-ink">
            <BrandMark decorative />
            <span className="text-lg md:text-xl">{t("Shape Radar")}</span>
          </Link>

          <div className="flex shrink-0 items-center gap-2 sm:gap-3">
            <Link
              href="/tools"
              className="hidden sm:inline-flex items-center px-3 py-1.5 rounded-full border border-sr-line bg-sr-panel text-xs font-semibold text-sr-ink hover:border-sr-accent transition-colors"
            >
              {t("Tools & Calculators")}
            </Link>
            <LanguageDropdown />
            {!isLoading && (user ? (
              <button
                type="button"
                onClick={() => setIsProfileMenuOpen((open) => !open)}
                className="grid size-11 shrink-0 place-items-center rounded-full hover:ring-2 hover:ring-sr-brand/60"
                aria-label={t("Account menu")}
                aria-expanded={isProfileMenuOpen}
              >
                <MemberAvatar fullName={user.fullName} email={user.email} avatarUrl={user.avatarUrl} />
              </button>
            ) : (
              <Link
                href={{ pathname: "/auth/login", query: { next: "/?account=open" } }}
                className="inline-flex min-h-11 shrink-0 items-center rounded-xl bg-sr-brand px-4 text-sm font-bold text-white hover:bg-sr-brand-hover"
              >
                {t("Log in")}
              </Link>
            ))}
          </div>
        </div>
      </header>

      {!isLoading && user && (
        <UserProfileMenu
            isOpen={isProfileMenuOpen}
            onClose={() => setIsProfileMenuOpen(false)}
            showDashboardLink
          />
      )}

      <section className="relative overflow-hidden bg-sr-canvas px-5 pb-10 pt-9 text-left sm:px-8 sm:pb-16 sm:pt-16 sm:text-center">
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_50%_100%,var(--sr-hero-glow)_0%,transparent_66%)]" aria-hidden="true" />
        <div className="relative z-10 mx-auto max-w-4xl space-y-5">
          <h1 className="hero-headline max-w-3xl text-balance text-sr-ink sm:mx-auto">
            {t("Train with a plan") + " "} <span className="text-sr-radar">{t("built for you.")}</span>
          </h1>
          <p className="max-w-xl text-pretty text-sm leading-relaxed text-sr-muted sm:mx-auto sm:text-lg">
            {t("Follow Ruben Garradas gym programs matched to your experience, log every set, and hit daily Mifflin-St Jeor calorie and macro targets.")}
          </p>
          <div className="flex flex-col items-stretch gap-3 pt-1 sm:flex-row sm:justify-center">
            <Link
              href="/assessment?mode=express"
              className="flex min-h-12 items-center justify-center gap-2 rounded-xl bg-sr-brand px-6 py-3 text-sm font-bold text-white hover:bg-sr-brand-hover"
            >
              <Zap size={17} aria-hidden="true" /> {" " + t("Quick plan · 1 min") + " "}
            </Link>
            <Link
              href="/assessment?mode=full"
              className="flex min-h-12 items-center justify-center rounded-xl border border-sr-line bg-sr-panel px-6 py-3 text-sm font-bold text-sr-ink hover:border-sr-accent"
            >
              {t("Full assessment")}
            </Link>
          </div>

          <figure className="mx-auto mt-5 max-w-3xl sm:mt-8">
            <Image
              src="/images/home/showcase-strength.png"
              alt={t("An athlete holding a barbell beside an example strength chart")}
              width={1536}
              height={1024}
              sizes="(max-width: 640px) calc(100vw - 40px), 768px"
              fetchPriority="high"
              className="h-auto w-full rounded-2xl border border-sr-line"
            />
            <figcaption className="mt-2 text-xs text-sr-muted">{t("Illustrative strength preview")}</figcaption>
          </figure>
        </div>
      </section>

      {/* 4. THREE FEATURE CARDS (dark #222222, 1px #464646 border, 16px radius) */}
      <section className="py-8 px-4 md:px-8 max-w-6xl mx-auto w-full -mt-8 relative z-20">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {/* Card 1: Plan every workout */}
          <div
            className="p-6 rounded-[16px] border space-y-2 transition-transform hover:-translate-y-1"
            style={{
              backgroundColor: "var(--color-sr-panel)",
              borderColor: "var(--color-sr-line)"
            }}
          >
            <div
              className="w-10 h-10 rounded-xl flex items-center justify-center text-white mb-3"
              style={{ backgroundColor: "var(--color-sr-brand)" }}
            >
              <Dumbbell size={20} />
            </div>
            <h3 className="text-lg font-bold text-sr-ink">{t("Plan every workout")}</h3>
            <p className="text-xs text-sr-muted leading-relaxed">
              {t("Deterministic Team Garradas gym splits (AB, Full Body, ABC, ABCD, ABCDE) calibrated to your weekly schedule and experience level.")}
            </p>
          </div>

          {/* Card 2: Track every lift */}
          <div
            className="p-6 rounded-[16px] border space-y-2 transition-transform hover:-translate-y-1"
            style={{
              backgroundColor: "var(--color-sr-panel)",
              borderColor: "var(--color-sr-line)"
            }}
          >
            <div
              className="w-10 h-10 rounded-xl flex items-center justify-center text-white mb-3"
              style={{ backgroundColor: "var(--color-sr-brand)" }}
            >
              <TrendingUp size={20} />
            </div>
            <h3 className="text-lg font-bold text-sr-ink">{t("Track every lift")}</h3>
            <p className="text-xs text-sr-muted leading-relaxed">
              {t("RPE, target reps, and scientific Epley 1RM curve logging that feeds next week's weights with zero guessing.")}
            </p>
          </div>

          {/* Card 3: Eat to your macros */}
          <div
            className="p-6 rounded-[16px] border space-y-2 transition-transform hover:-translate-y-1"
            style={{
              backgroundColor: "var(--color-sr-panel)",
              borderColor: "var(--color-sr-line)"
            }}
          >
            <div
              className="w-10 h-10 rounded-xl flex items-center justify-center text-white mb-3"
              style={{ backgroundColor: "var(--color-sr-brand)" }}
            >
              <Apple size={20} />
            </div>
            <h3 className="text-lg font-bold text-sr-ink">{t("Eat to your macros")}</h3>
            <p className="text-xs text-sr-muted leading-relaxed">
              {t("Filter through our 300+ recipe database with automated protein targets tailored directly to your goal and dietary preferences.")}
            </p>
          </div>
        </div>
      </section>

      {/* 4.5. INTERACTIVE FEATURE SLIDESHOW CAROUSEL */}
      <section id="workout-plan" className="scroll-mt-20 py-16 md:py-24 px-4 md:px-8 border-t border-white/5 relative overflow-hidden" style={{ backgroundColor: "var(--color-sr-canvas)" }}>
        <div className="max-w-6xl mx-auto space-y-8">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
            <div className="space-y-2">
              <span
                className="chip-purple text-xs"
                style={{ backgroundColor: "#48121a", color: "#ff858a" }}
              >
                {t("Intelligent Training System")}
              </span>
              <h2 className="text-3xl sm:text-4xl font-extrabold text-sr-ink tracking-tight">
                {t("ENGINEERED FOR SERIOUS RESULTS")}
              </h2>
              <p className="text-xs sm:text-sm text-sr-muted max-w-xl">
                {t("Explore the five pillars that turn chaotic gym sessions into automated, repeatable strength milestones.")}
              </p>
            </div>

            {/* Slider Controls (Prev, Next, Counter) */}
            <div className="flex items-center gap-3">
              <div
                className="px-3 py-1.5 rounded-full font-mono text-xs font-bold border"
                style={{ backgroundColor: "var(--color-sr-panel)", borderColor: "var(--color-sr-line)", color: "#ff858a" }}
              >
                {String(activeHomeSlide + 1).padStart(2, "0")} / {String(homeSlides.length).padStart(2, "0")}
              </div>
              <button
                type="button"
                onClick={handlePrevHomeSlide}
                className="w-10 h-10 rounded-full border flex items-center justify-center text-white hover:bg-white/10 transition-colors active:scale-95 cursor-pointer"
                style={{ backgroundColor: "var(--color-sr-panel)", borderColor: "var(--color-sr-line)" }}
                aria-label={t("Previous slide")}
              >
                <ChevronLeft size={18} />
              </button>
              <button
                type="button"
                onClick={handleNextHomeSlide}
                className="w-10 h-10 rounded-full border flex items-center justify-center text-white hover:bg-white/10 transition-colors active:scale-95 cursor-pointer"
                style={{ backgroundColor: "var(--color-sr-panel)", borderColor: "var(--color-sr-line)" }}
                aria-label={t("Next slide")}
              >
                <ChevronRight size={18} />
              </button>
            </div>
          </div>

          {/* Active Slide Card with Touch Swiping */}
          <div
            onTouchStart={handleTouchStart}
            onTouchMove={handleTouchMove}
            onTouchEnd={handleTouchEnd}
            className="rounded-[28px] border overflow-hidden grid grid-cols-1 lg:grid-cols-12 shadow-2xl transition-all duration-500 select-none"
            style={{
              backgroundColor: "var(--color-sr-panel)",
              borderColor: "var(--color-sr-line)"
            }}
          >
            {/* Left: Text & Key Specs */}
            <div className="lg:col-span-5 p-8 md:p-12 flex flex-col justify-between space-y-6">
              <div className="space-y-4">
                <span
                  className="px-3 py-1 rounded-full text-[11px] font-mono font-bold tracking-wider uppercase inline-block"
                  style={{
                    backgroundColor: "#48121a",
                    color: "#ff858a"
                  }}
                >
                  {t(currentHomeSlide.tag)}
                </span>
                <h3 className="text-2xl sm:text-3xl font-extrabold text-sr-ink tracking-tight leading-snug">
                  {t(currentHomeSlide.title)}
                </h3>
                <p className="text-sm text-sr-muted leading-relaxed">
                  {t(currentHomeSlide.description)}
                </p>
              </div>

              <div className="pt-6 border-t border-white/10 space-y-4">
                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 rounded-lg bg-sr-brand/20 flex items-center justify-center text-sr-accent shrink-0 font-bold">
                    ✓
                  </div>
                  <span className="text-xs sm:text-sm font-semibold text-sr-ink">
                    {t(currentHomeSlide.stat)}
                  </span>
                </div>
                <Link
                  href="/assessment"
                  className="inline-flex items-center gap-2 text-xs font-bold transition-colors hover:underline"
                  style={{ color: "#ff858a" }}
                >
                  <span>{t("Build your plan around this")}</span>
                  <ArrowRight size={14} />
                </Link>
              </div>
            </div>

            {/* Right: Rich Image Showcase */}
            <div className="lg:col-span-7 relative bg-gradient-to-br from-sr-panel to-sr-canvas flex items-center justify-center p-6 md:p-10 border-t lg:border-t-0 lg:border-l border-white/10">
              <figure className="flex w-full max-w-lg flex-col items-center">
                <div className="relative h-[clamp(290px,90vw,470px)] w-full">
                  <Image
                    src={currentHomeSlide.image}
                    alt={t(currentHomeSlide.imageAlt)}
                    fill
                    sizes="(max-width: 640px) 78vw, (max-width: 1024px) 512px, 40vw"
                    className="object-contain"
                  />
                </div>
                <figcaption className="mt-2 text-xs text-sr-muted">{t("Illustrative app preview")}</figcaption>
              </figure>
            </div>
          </div>

          {/* Slide Indicator Tabs */}
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 pt-2">
            {homeSlides.map((slide, idx) => (
              <button
                key={slide.id}
                type="button"
                onClick={() => setActiveHomeSlide(idx)}
                className={`p-3 rounded-xl border text-left transition-all cursor-pointer ${
                  activeHomeSlide === idx
                    ? "border-sr-brand bg-sr-brand/10 text-sr-ink shadow-lg"
                    : "border-sr-line bg-sr-panel text-sr-muted hover:border-sr-accent"
                }`}
              >
                <div className="text-[10px] font-mono text-sr-accent">0{idx + 1}</div>
                <div className="text-xs font-bold truncate mt-0.5">{t(slide.shortTitle)}</div>
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* 5. FEATURE SECTION 2: STRONGER WITH EVERY WORKOUT */}
      <section id="progressive-overload" className="scroll-mt-20 py-16 md:py-24 px-4 md:px-8 border-t border-white/5">
        <div className="max-w-6xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
          <div className="lg:col-span-6 order-2 lg:order-1 space-y-5 text-center lg:text-left">
            <span
              className="chip-purple text-xs"
              style={{ backgroundColor: "#48121a", color: "#ff858a" }}
            >
              {t("Feature Pillar 2")}
            </span>
            <h2 className="text-3xl sm:text-4xl font-extrabold text-sr-ink tracking-tight">
              {t("STRONGER WITH EVERY WORKOUT")}
            </h2>
            <p className="text-sm sm:text-base text-sr-muted leading-relaxed">
              {t("Shape Radar increases your reps and weights weekly in achievable, science-backed steps. This automated double-progression allows you to make consistent progress without plateauing.")}
            </p>
            <ul className="space-y-3 text-xs sm:text-sm text-sr-ink text-left pt-2">
              <li className="flex items-center gap-3">
                <div
                  className="w-5 h-5 rounded-full flex items-center justify-center shrink-0 text-white"
                  style={{ backgroundColor: "var(--color-sr-brand)" }}
                >
                  <Check size={12} strokeWidth={3} />
                </div>
                <span>{t("Focus mode with screen wake lock and automated rest timers")}</span>
              </li>
              <li className="flex items-center gap-3">
                <div
                  className="w-5 h-5 rounded-full flex items-center justify-center shrink-0 text-white"
                  style={{ backgroundColor: "var(--color-sr-brand)" }}
                >
                  <Check size={12} strokeWidth={3} />
                </div>
                <span>{t("RPE and target rep logging that feeds next week's weights")}</span>
              </li>
              <li className="flex items-center gap-3">
                <div
                  className="w-5 h-5 rounded-full flex items-center justify-center shrink-0 text-white"
                  style={{ backgroundColor: "var(--color-sr-brand)" }}
                >
                  <Check size={12} strokeWidth={3} />
                </div>
                <span>{t("Auto-deload weeks to recover your central nervous system")}</span>
              </li>
            </ul>
          </div>

          <div className="lg:col-span-6 order-1 lg:order-2 flex flex-col sm:flex-row items-center justify-center gap-6">

            <div
              className="w-full max-w-sm rounded-[24px] border p-5 shadow-2xl"
              style={{ backgroundColor: "var(--color-sr-panel)", borderColor: "var(--color-sr-line)" }}
            >
              <div className="flex items-center justify-between mb-4 pb-3 border-b border-white/10">
                <div>
                  <span className="text-[10px] font-mono uppercase block" style={{ color: "#ff858a" }}>
                    {t("Focus Mode Live")}
                  </span>
                  <span className="text-sm font-bold text-sr-ink">{t("Barbell Bench Press")}</span>
                </div>
                <span
                  className="px-3 py-1 rounded-full font-mono text-xs font-bold"
                  style={{ backgroundColor: "#48121a", color: "#ff858a" }}
                >
                  {t("Rest: 01:28")}
                </span>
              </div>

              {/* Set logging table */}
              <div className="space-y-2 text-xs">
                <div className="grid grid-cols-4 text-sr-muted font-mono text-[10px] uppercase pb-1">
                  <span>{t("Set")}</span>
                  <span>{t("Target")}</span>
                  <span>{t("Reps")}</span>
                  <span className="text-right">{t("Status")}</span>
                </div>
                <div
                  className="grid grid-cols-4 items-center p-2 rounded-xl border text-sr-ink font-mono"
                  style={{ backgroundColor: "#2b2b2b", borderColor: "#cf2234" }}
                >
                  <span className="font-bold" style={{ color: "#ff858a" }}>{t("Set 1")}</span>
                  <span>{t("80 kg")}</span>
                  <span>{t("10 reps")}</span>
                  <span className="text-right font-bold" style={{ color: "#00A862" }}>{t("✓ Done")}</span>
                </div>
                <div
                  className="grid grid-cols-4 items-center p-2 rounded-xl border text-sr-ink font-mono"
                  style={{ backgroundColor: "#2b2b2b", borderColor: "rgba(255,255,255,0.08)" }}
                >
                  <span className="font-bold text-sr-ink">{t("Set 2")}</span>
                  <span>{t("80 kg")}</span>
                  <span>{t("10 reps")}</span>
                  <span className="text-right font-bold" style={{ color: "#00A862" }}>{t("✓ Done")}</span>
                </div>
                <div
                  className="grid grid-cols-4 items-center p-2 rounded-xl border text-sr-ink font-mono shadow-md"
                  style={{ backgroundColor: "#48121a", borderColor: "#ff858a" }}
                >
                  <span className="font-bold" style={{ color: "#ff858a" }}>{t("Set 3")}</span>
                  <span>{t("82.5 kg")}</span>
                  <span>8-10</span>
                  <span className="text-right animate-pulse font-bold" style={{ color: "#ff858a" }}>{t("Logging...")}</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 6. FEATURE SECTION 3: ANIMATED STRENGTH PROGRESS CHART */}
      <section className="py-16 md:py-24 px-4 md:px-8 border-y border-white/5" style={{ backgroundColor: "var(--color-sr-canvas)" }}>
        <div className="max-w-6xl mx-auto space-y-12">
          <div className="text-center max-w-2xl mx-auto space-y-3">
            <span
              className="chip-purple text-xs"
              style={{ backgroundColor: "#48121a", color: "#ff858a" }}
            >
              {t("Feature Pillar 3 · Progressive Overload Engine")}
            </span>
            <h2 className="text-3xl sm:text-4xl font-extrabold text-sr-ink tracking-tight">
              {t("SEE YOUR STRENGTH PROGRESSION")}
            </h2>
            <p className="text-sm sm:text-base text-sr-muted leading-relaxed">
              {t("Track your estimated 1RM, workload capacity, and recovery readiness across every 12-week block with continuous interactive scrubbing.")}
            </p>
          </div>

          <div className="max-w-3xl mx-auto">
            <DynamicStrengthChart
              mode="demo"
              primary={DEMO_PRIMARY_SERIES}
              comparison={DEMO_COMPARISON_SERIES}
              unit="kg"
              metricLabel={DEMO_CHART_CONFIG.metricLabel}
              metrics={DEMO_METRICS}
              loop={true}
            />
          </div>

          <div className="text-center pt-2">
            <Link
              href="/assessment"
              className="inline-flex items-center gap-2 px-8 py-3.5 rounded-lg text-white font-semibold text-xs tracking-wide active:scale-95 transition-all shadow-lg"
              style={{ backgroundColor: "var(--color-sr-brand)" }}
            >
              <span>{t("Calculate your target growth")}</span>
              <ArrowRight size={14} strokeWidth={2.5} />
            </Link>
          </div>
        </div>
      </section>

      {/* 7. NUTRITION & RECIPES SECTION */}
      <section id="nutrition" className="scroll-mt-20 py-16 md:py-24 px-4 md:px-8">
        <div className="max-w-6xl mx-auto space-y-12">
          <div className="text-center max-w-2xl mx-auto space-y-3">
            <span
              className="chip-purple text-xs"
              style={{ backgroundColor: "#48121a", color: "#ff858a" }}
            >
              {t("Holistic Athlete Intelligence")}
            </span>
            <h2 className="text-3xl sm:text-4xl font-extrabold text-sr-ink tracking-tight">
              {t("EVERYTHING YOU NEED TO TRANSFORM")}
            </h2>
            <p className="text-xs sm:text-sm text-sr-muted">
              {t("Workouts, nutrition, bodyweight, and recovery work synchronously under a single unified OS.")}
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div
              className="p-5 rounded-[20px] border space-y-2"
              style={{ backgroundColor: "var(--color-sr-panel)", borderColor: "var(--color-sr-line)" }}
            >
              <div className="w-8 h-8 rounded-lg flex items-center justify-center text-white" style={{ backgroundColor: "var(--color-sr-brand)" }}>
                <Dumbbell size={16} />
              </div>
              <h4 className="font-bold text-sm text-sr-ink">{t("Workouts & Exercises")}</h4>
              <p className="text-xs text-sr-muted">
                {t("Customized splits with auto rep/weight progression each week.")}
              </p>
            </div>

            <div
              className="p-5 rounded-[20px] border space-y-2"
              style={{ backgroundColor: "var(--color-sr-panel)", borderColor: "var(--color-sr-line)" }}
            >
              <div className="w-8 h-8 rounded-lg flex items-center justify-center text-white" style={{ backgroundColor: "var(--color-sr-brand)" }}>
                <Apple size={16} />
              </div>
              <h4 className="font-bold text-sm text-sr-ink">{t("Macro Calibrated Meals")}</h4>
              <p className="text-xs text-sr-muted">
                {t("Over 300+ balanced meals filtered by your dietary restrictions.")}
              </p>
            </div>

            <div
              className="p-5 rounded-[20px] border space-y-2"
              style={{ backgroundColor: "var(--color-sr-panel)", borderColor: "var(--color-sr-line)" }}
            >
              <div className="w-8 h-8 rounded-lg flex items-center justify-center text-white" style={{ backgroundColor: "var(--color-sr-brand)" }}>
                <TrendingUp size={16} />
              </div>
              <h4 className="font-bold text-sm text-sr-ink">{t("Bodyweight & Fat Tracking")}</h4>
              <p className="text-xs text-sr-muted">
                {t("Automated surplus or deficit calories based on moving weight averages.")}
              </p>
            </div>

            <div
              className="p-5 rounded-[20px] border space-y-2"
              style={{ backgroundColor: "var(--color-sr-panel)", borderColor: "var(--color-sr-line)" }}
            >
              <div className="w-8 h-8 rounded-lg flex items-center justify-center text-white" style={{ backgroundColor: "var(--color-sr-brand)" }}>
                <Heart size={16} />
              </div>
              <h4 className="font-bold text-sm text-sr-ink">{t("Regeneration & Deload")}</h4>
              <p className="text-xs text-sr-muted">
                {t("Scheduled deload cycles that prevent central nervous system fatigue.")}
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* 7.5. TRAINING OBJECTIVES SHOWCASE */}
      <section className="py-16 md:py-24 px-4 md:px-8 border-t border-white/5">
        <div className="max-w-6xl mx-auto space-y-12">
          <div className="text-center max-w-2xl mx-auto space-y-3">
            <span
              className="chip-purple text-xs"
              style={{ backgroundColor: "#48121a", color: "#ff858a" }}
            >
              {t("Choose Your Trajectory")}
            </span>
            <h2 className="text-3xl sm:text-4xl font-extrabold text-sr-ink tracking-tight">
              {t("THREE EVIDENCE-BASED GOAL TRACKS")}
            </h2>
            <p className="text-xs sm:text-sm text-sr-muted">
              {t("Select Weight Loss, Maintenance, or Muscle Gain during intake to set your Mifflin-St Jeor calorie delta and gym progression.")}
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {objectives.map((obj) => (
              <div
                key={obj.id}
                className="rounded-[24px] border overflow-hidden flex flex-col justify-between transition-all hover:-translate-y-1.5 shadow-xl group"
                style={{ backgroundColor: "var(--color-sr-panel)", borderColor: "var(--color-sr-line)" }}
              >
                <div className="relative aspect-[5/4] w-full overflow-hidden bg-sr-panel">
                  <Image
                    src={obj.image}
                    alt={t(obj.title)}
                    fill
                    sizes="(max-width: 639px) 92vw, (max-width: 1023px) 46vw, 24vw"
                    className="object-cover object-top"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-sr-panel from-0% to-transparent to-30%" />
                  <span
                    className="absolute bottom-3 left-3 px-2.5 py-1 rounded-full text-[10px] font-mono font-bold tracking-wider uppercase text-white shadow-md backdrop-blur-md"
                    style={{ backgroundColor: "rgba(255,48,56, 0.85)" }}
                  >
                    {obj.badge}
                  </span>
                </div>

                <div className="p-5 flex-1 flex flex-col justify-between space-y-4">
                  <div className="space-y-1.5">
                    <h3 className="text-base font-bold text-sr-ink group-hover:text-sr-accent transition-colors">
                      {t(obj.title)}
                    </h3>
                    <p className="text-xs text-sr-muted leading-relaxed">
                      {t(obj.desc)}
                    </p>
                  </div>

                  <div className="pt-3 border-t border-white/10 flex items-center justify-between">
                    <span className="text-[11px] font-mono text-sr-muted">{t(obj.metric)}</span>
                    <Link
                      href={`/assessment?goal=${obj.id}`}
                      className="text-xs font-bold flex items-center gap-1 transition-colors hover:underline"
                      style={{ color: "#ff858a" }}
                    >
                      <span>{t("Choose")}</span>
                      <ArrowRight size={13} />
                    </Link>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 8. TEAM GARRADAS METHODOLOGY */}
      <section id="methodology" className="scroll-mt-20 py-16 md:py-24 px-4 md:px-8 border-t border-white/5" style={{ backgroundColor: "var(--color-sr-canvas)" }}>
        <div className="max-w-6xl mx-auto space-y-10 text-center">
          <div className="space-y-3">
            <span
              className="chip-purple text-xs"
              style={{ backgroundColor: "#48121a", color: "#ff858a" }}
            >
              {t("Approved Coaching System")}
            </span>
            <h2 className="text-3xl sm:text-4xl font-extrabold text-sr-ink tracking-tight">
              {t("TEAM GARRADAS TRAINING & NUTRITION")}
            </h2>
            <p className="text-xs sm:text-sm text-sr-muted max-w-2xl mx-auto">
              {t("Structured gym sessions paired with validated Mifflin-St Jeor metabolic calculations — zero guesswork, zero random workouts.")}
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 text-left">
            <div
              className="p-6 rounded-[24px] border space-y-3"
              style={{ backgroundColor: "var(--color-sr-panel)", borderColor: "var(--color-sr-line)" }}
            >
              <div className="text-xs font-mono uppercase text-sr-accent font-bold">{t("01 · Pre-Workout Preparation")}</div>
              <h3 className="text-base font-bold text-sr-ink">{t("Cardio, Mobility & Progressive Warm-Up")}</h3>
              <p className="text-xs text-sr-muted leading-relaxed">
                {t("Every training day starts with 5–10 min light cardio, band or bodyweight joint mobility, and ramp sets (40–50% × 12–15, 60–70% × 8–10, 80% × 4–6) before heavy working sets.")}
              </p>
            </div>

            <div
              className="p-6 rounded-[24px] border space-y-3"
              style={{ backgroundColor: "var(--color-sr-panel)", borderColor: "var(--color-sr-line)" }}
            >
              <div className="text-xs font-mono uppercase text-sr-accent font-bold">{t("02 · Structured Gym Splits")}</div>
              <h3 className="text-base font-bold text-sr-ink">{t("AB · Full Body · ABC · ABCD · ABCDE")}</h3>
              <p className="text-xs text-sr-muted leading-relaxed">
                {t("Exercise sequence, sets, reps, intensity techniques, and rest times (90–120s compound, 45–60s isolation) follow Ruben Garradas's approved sheets with Start-to-Peak anatomical cues.")}
              </p>
            </div>

            <div
              className="p-6 rounded-[24px] border space-y-3"
              style={{ backgroundColor: "var(--color-sr-panel)", borderColor: "var(--color-sr-line)" }}
            >
              <div className="text-xs font-mono uppercase text-sr-accent font-bold">{t("03 · Mifflin-St Jeor & Adjustments")}</div>
              <h3 className="text-base font-bold text-sr-ink">{t("2.0 g/kg Protein · 0.8 g/kg Fat · ±300 kcal")}</h3>
              <p className="text-xs text-sr-muted leading-relaxed">
                {t("Calories use BMR × activity factor (1.2–1.9) with structured ±300 kcal goal adjustments and 14-day progress/adherence reviews rather than abrupt automatic drops.")}
              </p>
            </div>
          </div>

          <div className="pt-2">
            <Link
              href="/tools"
              className="inline-flex items-center gap-2 px-6 py-3 rounded-xl border border-sr-accent/40 bg-sr-panel text-xs font-bold text-sr-accent hover:bg-sr-brand hover:text-white transition-colors"
            >
              <span>{t("Try Free BMR, TDEE & Macro Calculators")}</span>
              <ArrowRight size={14} />
            </Link>
          </div>
        </div>
      </section>

      {/* 9. FAQ ACCORDION */}
      <section id="faq" className="scroll-mt-20 py-16 md:py-24 px-4 md:px-8 border-t border-white/5">
        <div className="max-w-3xl mx-auto space-y-8">
          <div className="text-center space-y-2">
            <span
              className="chip-purple text-xs"
              style={{ backgroundColor: "#48121a", color: "#ff858a" }}
            >
              {t("Got Questions?")}
            </span>
            <h2 className="text-3xl font-extrabold text-sr-ink tracking-tight">
              {t("FREQUENTLY ASKED QUESTIONS")}
            </h2>
          </div>

          <div className="space-y-3">
            {faqs.map((faq, i) => (
              <div
                key={i}
                className="rounded-[16px] border overflow-hidden transition-all"
                style={{ backgroundColor: "var(--color-sr-panel)", borderColor: "var(--color-sr-line)" }}
              >
                <button
                  type="button"
                  onClick={() => setOpenFaq(openFaq === i ? null : i)}
                  className="w-full p-4 text-left flex items-center justify-between text-sm font-semibold text-sr-ink"
                >
                  <span>{t(faq.q)}</span>
                  <ChevronDown
                    size={18}
                    className={`text-sr-muted transition-transform duration-200 shrink-0 ml-2 ${
                      openFaq === i ? "rotate-180" : ""
                    }`}
                  />
                </button>
                {openFaq === i && (
                  <div className="px-4 pb-4 pt-1 text-xs text-sr-muted leading-relaxed border-t border-white/5">
                    {t(faq.a)}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 10. FINAL CALL TO ACTION */}
      <section className="py-20 px-4 md:px-8 text-center border-t border-white/5 relative" style={{ backgroundColor: "var(--color-sr-canvas)" }}>
        <div className="max-w-2xl mx-auto space-y-6">
          <h2 className="text-3xl sm:text-5xl font-extrabold text-sr-ink tracking-tight">
            {t("YOUR TRANSFORMATION STARTS TODAY")}
          </h2>
          <p className="text-sm text-sr-muted leading-relaxed">
            {t("Complete the 12-question Team Garradas intake to receive your structured gym program and Mifflin-St Jeor nutrition plan.")}
          </p>
          <div>
            <Link
              href="/assessment"
              className="inline-flex items-center gap-2 px-9 py-4 rounded-lg text-white font-bold text-sm tracking-wide shadow-2xl active:scale-95 transition-all"
              style={{ backgroundColor: "var(--color-sr-brand)" }}
            >
              <span>{t("Start now")}</span>
              <ArrowRight size={16} strokeWidth={2.5} />
            </Link>
          </div>
        </div>
      </section>

      <footer className="border-t border-sr-line bg-sr-canvas px-4 pb-[max(2rem,env(safe-area-inset-bottom))] pt-8 text-sm text-sr-muted md:px-8">
        <div className="mx-auto max-w-6xl">
          <div className="flex flex-col gap-4 border-b border-sr-line pb-5 md:flex-row md:items-center md:justify-between">
            <Link href="/" className="inline-flex w-fit items-center gap-2 font-bold tracking-tight text-sr-ink">
              <BrandMark decorative size={28} />
              {t("Shape Radar")}
            </Link>

            <nav aria-label={t("Homepage sections")} className="flex flex-wrap gap-x-5 md:justify-end">
              {footerSectionLinks.map(({ href, label }) => (
                <a key={href} href={href} className="inline-flex min-h-11 items-center hover:text-sr-ink">
                  {t(label)}
                </a>
              ))}
            </nav>
          </div>

          <div className="flex flex-col gap-2 pt-3 text-xs md:flex-row md:items-center md:justify-between">
            <p>{t("© 2026 Shape Radar. All rights reserved.")}</p>
            <nav aria-label={t("Site information")} className="flex flex-wrap gap-x-5 md:justify-end [&_a]:inline-flex [&_a]:min-h-11 [&_a]:items-center [&_a:hover]:text-sr-ink">
              <Link href="/tools">{t("Tools & Calculators")}</Link>
              <Link href="/terms">{t("Terms of Service")}</Link>
              <Link href="/privacy">{t("Privacy Policy")}</Link>
              <Link href="/disclaimer">{t("Medical Disclaimer")}</Link>
              <Link href="/membership">{t("Pricing")}</Link>
              <Link href="/contact">{t("Contact & Support")}</Link>
              {!isLoading && user && <Link href="/app/today">{t("My dashboard")}</Link>}
            </nav>
          </div>
          <p className="pt-3 text-xs text-sr-muted">
            {t("Service provider")}: {BUSINESS_NAME} · {t("Tax identification number")}: {BUSINESS_TAX_ID} · {t("Business address")}: {BUSINESS_ADDRESS} · {t("Contact email")}: {BUSINESS_CONTACT_EMAIL}
          </p>
        </div>
      </footer>
    </div>
  );
}
