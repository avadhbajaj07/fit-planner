import React from "react";
import Link from "next/link";
import { Compass, ArrowLeft, Home } from "lucide-react";

export default function NotFound() {
  return (
    <div className="min-h-screen bg-sr-canvas text-sr-ink flex flex-col items-center justify-center p-6 text-center">
      <div className="w-16 h-16 rounded-3xl bg-sr-brand/20 border border-sr-brand/40 flex items-center justify-center text-sr-accent mb-5 shadow-xl">
        <Compass size={32} />
      </div>
      <span className="text-xs font-mono uppercase tracking-widest text-sr-accent font-bold">
        404 · Route Not Found
      </span>
      <h1 className="text-3xl sm:text-4xl font-extrabold text-white mt-2 mb-3">
        Off the Training Radar
      </h1>
      <p className="text-xs sm:text-sm text-sr-muted max-w-md leading-relaxed mb-8">
        The athletic blueprint or section you were navigating toward does not exist or has been relocated to another progression tier.
      </p>

      <div className="flex flex-col sm:flex-row items-center gap-3">
        <Link
          href="/"
          className="w-full sm:w-auto px-6 py-3 rounded-xl bg-sr-brand text-white text-xs font-bold flex items-center justify-center gap-2 hover:bg-sr-brand transition-colors shadow-lg active:scale-95"
        >
          <Home size={15} />
          <span>Return Home</span>
        </Link>
        <Link
          href="/assessment"
          className="w-full sm:w-auto px-6 py-3 rounded-xl bg-sr-panel border border-sr-line text-xs font-semibold text-sr-accent flex items-center justify-center gap-2 hover:bg-[#343434] transition-colors"
        >
          <ArrowLeft size={15} />
          <span>Start Assessment</span>
        </Link>
      </div>
    </div>
  );
}
