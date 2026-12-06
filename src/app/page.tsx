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
  { href: "#pros", label: "Experiences of Pros" },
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
      description: "Live Focus Mode timers, automated rest alerts, and instant plate math so you never have to guess your weights.",
      stat: "+18% Average strength increase in 12 weeks",
      image: "/images/home/showcase-workout.png",
      imageAlt: "Concept preview showing equipment choices and an incline dumbbell press"
    },
    {
      id: 2,
      tag: "DYNAMIC SPLITS",
      shortTitle: "Split Architecture",
      title: "Hyper-Personalized Muscle Split Architecture",
      description: "Target priority muscle groups like chest, shoulders, or lats with science-calibrated volume and fatigue management.",
      stat: "300+ Exercises calibrated for gym or home",
      image: "/images/home/showcase-training.png",
      imageAlt: "Concept preview showing a weekly training dashboard and a strength session"
    },
    {
      id: 3,
      tag: "RECOVERY SCIENCE",
      shortTitle: "Muscle Recovery",
      title: "Train Hard Without CNS Fatigue or Burnout",
      description: "Dynamic muscle fatigue tracking monitors recovery status across Chest, Lats, Quads, and Core before re-training.",
      stat: "48h–72h Calibrated muscle rebuilding windows",
      image: "/images/home/showcase-recovery.png",
      imageAlt: "Concept preview showing an athlete with example muscle recovery indicators"
    },
    {
      id: 4,
      tag: "NUTRITION MATRIX",
      shortTitle: "Macro Nutrition",
      title: "Hit Your Exact Calorie & Protein Targets Daily",
      description: "Synchronized nutrition plans with automatic macro protein distribution and allergen-safe whole-food recipes.",
      stat: "2.0g/kg Precision protein recommendations",
      image: "/images/home/showcase-nutrition.png",
      imageAlt: "Concept preview showing a nutrition log and meal capture screen"
    },
    {
      id: 5,
      tag: "PERSONAL RECORDS",
      shortTitle: "PR Milestones",
      title: "Celebrate Strength PRs With Mathematical Proof",
      description: "Automatic 1RM calculations, volume load progression, and visual badges celebrate every lift milestone you conquer.",
      stat: "100% Deterministic sports-science algorithms",
      image: "/images/home/showcase-records.png",
      imageAlt: "Concept preview showing example strength records, charts, and workout totals"
    }
  ];

  const objectives = [
    {
      id: "hypertrophy",
      badge: "Hypertrophy",
      title: "Muscle Gain & Volume",
      desc: "Optimized for maximum muscle cross-sectional growth with 8–12 rep hypertrophy brackets.",
      metric: "8–12 Reps · High Volume",
      image: "/images/home/imgi_195_workoutgen-onboarding-objective-card-for-muscle-gain_dabfd862.png"
    },
    {
      id: "strength",
      badge: "Raw Strength",
      title: "Peak Strength & Power",
      desc: "Heavy compound lift progression designed to boost e1RM on squat, bench press, and deadlift.",
      metric: "3–6 Reps · Heavy Load",
      image: "/images/home/imgi_204_workoutgen-onboarding-objective-card-for-strength_c27c3c7d.png"
    },
    {
      id: "fat_loss",
      badge: "Recomposition",
      title: "Fat Loss & Conditioning",
      desc: "High density training paired with moderate calorie deficits to burn fat while safeguarding lean muscle.",
      metric: "10–15 Reps · High Density",
      image: "/images/home/imgi_201_workoutgen-onboarding-objective-card-for-weight-loss_2a3ed471.png"
    },
    {
      id: "longevity",
      badge: "Stamina",
      title: "Athletic Longevity",
      desc: "Full-body functional balance, joint mobility, cardiovascular capacity, and steady weekly progression.",
      metric: "12–15 Reps · Endurance",
      image: "/images/home/imgi_198_workoutgen-onboarding-objective-card-for-general-fitness_589e88c2.png"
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
      a: "Shape Radar delivers evidence-based progressive overload algorithms wrapped in a clean, high-performance interface. It features a complete 22-question assessment, pure deterministic workout generation, hard allergen nutrition filtering, and native Focus Mode rest timers."
    },
    {
      q: "How is my workout plan generated?",
      a: "Shape Radar uses a deterministic, rule-based recommendation engine. It analyzes your training goal, available equipment, schedule, and joint restrictions, then selects exercises and volume calibrated specifically to your constraints."
    },
    {
      q: "What happens if I have an injury or joint issue?",
      a: "During the assessment, any reported knee, lower back, or shoulder restriction immediately triggers Restricted Mode. The engine filters out high-impact or axial-loading exercises and substitutes joint-friendly alternatives."
    },
    {
      q: "Do I need a commercial gym membership?",
      a: "No. Shape Radar supports home setups (bodyweight only, resistance bands, dumbbells) as well as commercial gym equipment. Your exercises are filtered strictly to the gear you have."
    },
    {
      q: "Is nutrition guidance medically certified?",
      a: "No. Shape Radar provides general lifestyle and athletic nutrition guidance. We do not provide clinical medical nutrition therapy. We advise consulting a licensed physician before starting any diet or exercise program."
    },
    {
      q: "How does billing and subscription work?",
      a: "Shape Radar offers 1-month, 3-month, and 6-month memberships. Billing uses industry-standard PCI-compliant providers with a 30-day money-back guarantee."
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

          <div className="flex shrink-0 items-center gap-1 sm:gap-2">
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
            {t("Build your workouts around your goals and equipment, track your lifts, and find meals that fit your nutrition targets.")}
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
              {t("Automated double-progression with split recommendations calibrated specifically to your schedule and available equipment.")}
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
              {t("FOUR EVIDENCE-BASED TARGETS")}
            </h2>
            <p className="text-xs sm:text-sm text-sr-muted">
              {t("Every body responds differently. Select your goal during onboarding to generate the ideal rep bracket and nutrition target.")}
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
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

      {/* 8. ATHLETE EXPERIENCES */}
      <section id="pros" className="scroll-mt-20 py-16 md:py-24 px-4 md:px-8 border-t border-white/5" style={{ backgroundColor: "var(--color-sr-canvas)" }}>
        <div className="max-w-6xl mx-auto space-y-10 text-center">
          <div className="space-y-3">
            <span
              className="chip-purple text-xs"
              style={{ backgroundColor: "#48121a", color: "#ff858a" }}
            >
              {t("Community Proof")}
            </span>
            <h2 className="text-3xl sm:text-4xl font-extrabold text-sr-ink tracking-tight">
              {t("EXPERIENCES OF PROS")}
            </h2>
            <p className="text-xs sm:text-sm text-sr-muted">
              {t("Real lifters and athletes training with structured progressive overload.")}
            </p>
          </div>

          {/* Featured Athlete Transformation Banner */}
          <div
            className="rounded-[28px] border overflow-hidden grid grid-cols-1 md:grid-cols-12 shadow-2xl items-center text-left"
            style={{ backgroundColor: "var(--color-sr-panel)", borderColor: "var(--color-sr-line)" }}
          >
            <div className="md:col-span-5 relative h-64 md:h-full min-h-[260px]">
              <Image
                src="/images/home/imgi_2_hilary-hero-desktop-v6.jpg"
                alt={t("Featured Athlete Hilary Transformation")}
                fill
                sizes="(max-width: 767px) 92vw, 42vw"
                className="object-cover object-[center_24%]"
              />
              <div className="absolute inset-0 bg-gradient-to-t md:bg-gradient-to-r from-transparent to-sr-panel/90 md:to-sr-panel" />
            </div>
            <div className="md:col-span-7 p-6 sm:p-8 space-y-4">
              <div className="flex flex-wrap items-center gap-2">
                <span className="px-2.5 py-1 rounded-full text-[10px] font-mono font-bold tracking-wider uppercase text-white" style={{ backgroundColor: "#008361" }}>
                  {t("Verified 12-Week Transformation")}
                </span>
                <span className="text-xs text-sr-muted font-mono">{t("5 Sessions / Week · Hybrid Gym")}</span>
              </div>
              <h3 className="text-xl sm:text-2xl font-extrabold text-sr-ink">
                {t("\"Added 35kg to my working squat and dropped 6% body fat with zero plateaus.\"")}
              </h3>
              <p className="text-xs text-sr-muted leading-relaxed">
                {t("Hilary followed Shape Radar's 12-week powerbuilding block. By respecting the auto-calculated deload weeks and sticking to her personalized protein target, she achieved her lifetime PRs injury-free.")}
              </p>
              <div className="grid grid-cols-3 gap-3 pt-2 border-t border-white/10 font-mono text-center">
                <div className="p-2 rounded-xl bg-black/30 border border-white/5">
                  <div className="text-[10px] text-sr-muted">{t("SQUAT PR")}</div>
                  <div className="text-sm font-bold text-sr-ink">{t("+35 kg")}</div>
                </div>
                <div className="p-2 rounded-xl bg-black/30 border border-white/5">
                  <div className="text-[10px] text-sr-muted">{t("BODY FAT")}</div>
                  <div className="text-sm font-bold text-[#00A862]">-6.2%</div>
                </div>
                <div className="p-2 rounded-xl bg-black/30 border border-white/5">
                  <div className="text-[10px] text-sr-muted">{t("ADHERENCE")}</div>
                  <div className="text-sm font-bold text-sr-accent">94.8%</div>
                </div>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 text-left">
            <div
              className="p-6 rounded-[24px] border space-y-4"
              style={{ backgroundColor: "var(--color-sr-panel)", borderColor: "var(--color-sr-line)" }}
            >
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-full bg-sr-brand flex items-center justify-center font-bold text-white text-sm">
                  {t("AR")}
                </div>
                <div>
                  <div className="font-bold text-sm text-sr-ink">{t("Alex Rivera")}</div>
                  <div className="text-xs text-sr-muted">{t("Intermediate Lifter · 4 days/wk")}</div>
                </div>
              </div>
              <p className="text-xs text-sr-muted leading-relaxed">
                {t("\"The automated double progression took all guessing out of my bench and squat. I added 15kg to my working sets over 12 weeks without plateauing.\"")}
              </p>
            </div>

            <div
              className="p-6 rounded-[24px] border space-y-4"
              style={{ backgroundColor: "var(--color-sr-panel)", borderColor: "var(--color-sr-line)" }}
            >
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-full bg-sr-brand flex items-center justify-center font-bold text-white text-sm">
                  {t("SK")}
                </div>
                <div>
                  <div className="font-bold text-sm text-sr-ink">{t("Sarah Kline")}</div>
                  <div className="text-xs text-sr-muted">{t("Cross-training · Home Dumbbells")}</div>
                </div>
              </div>
              <p className="text-xs text-sr-muted leading-relaxed">
                {t("\"I train exclusively at home with adjustable dumbbells. The exercise substitutes for my lower back issues were an absolute game changer.\"")}
              </p>
            </div>

            <div
              className="p-6 rounded-[24px] border space-y-4"
              style={{ backgroundColor: "var(--color-sr-panel)", borderColor: "var(--color-sr-line)" }}
            >
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-full bg-sr-brand flex items-center justify-center font-bold text-white text-sm">
                  {t("MD")}
                </div>
                <div>
                  <div className="font-bold text-sm text-sr-ink">{t("Marcus Davies")}</div>
                  <div className="text-xs text-sr-muted">{t("Hypertrophy Focus · 5 days/wk")}</div>
                </div>
              </div>
              <p className="text-xs text-sr-muted leading-relaxed">
                {t("\"Clean interface, no bloated social feeds, just pure workout logging, rest timers, and macro targets that actually work.\"")}
              </p>
            </div>
          </div>

          {/* Testimonial & Case Study Disclaimer */}
          <div className="text-center pt-3">
            <p className="text-[11px] text-sr-muted/60 italic max-w-xl mx-auto">
              {t("* Individual results vary based on starting fitness, nutrition compliance, and progressive overload adherence. Sample athlete profiles illustrate typical 12-week powerbuilding and recomposition trajectories.")}
            </p>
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
            {t("Answer the 22-question assessment to generate your personalized 12-week blueprint in under two minutes.")}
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
