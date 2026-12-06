import Link from "next/link";
import { Mail, HelpCircle, CreditCard, ShieldCheck, ArrowLeft } from "lucide-react";
import { BrandMark } from "@/components/brand/BrandMark";
import { BUSINESS_ADDRESS, BUSINESS_CONTACT_EMAIL, BUSINESS_NAME, BUSINESS_TAX_ID } from "@/lib/legal/business";

export default function ContactPage() {
  return (
    <main className="min-h-screen bg-sr-canvas px-4 py-8 text-sr-ink md:py-14">
      <article className="mx-auto max-w-3xl space-y-6 rounded-3xl border border-sr-line bg-sr-panel p-6 shadow-lg md:p-10">
        <div className="flex items-center justify-between">
          <Link href="/" className="inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold text-sr-accent">
            <ArrowLeft size={16} /> Back to Shape Radar
          </Link>
          <BrandMark size={32} />
        </div>

        <header className="space-y-2">
          <p className="text-xs font-bold uppercase tracking-widest text-sr-accent">Member Support & Contact</p>
          <h1 className="text-3xl font-bold">How can we help?</h1>
          <p className="text-sm text-sr-muted">
            Billing assistance, MB WAY / Multibanco reconciliation, GDPR data requests, and account support.
          </p>
        </header>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 text-xs">
          <div className="rounded-2xl border border-sr-line bg-sr-canvas p-4 space-y-2">
            <div className="flex items-center gap-2 font-bold text-sr-ink">
              <Mail size={15} className="text-sr-accent" /> Direct Support Contact
            </div>
            <p className="text-sr-muted">Service Provider: <strong className="text-sr-ink">{BUSINESS_NAME}</strong></p>
            <p className="text-sr-muted">Email: <strong className="text-sr-ink">{BUSINESS_CONTACT_EMAIL}</strong></p>
            <p className="text-sr-muted">Address: {BUSINESS_ADDRESS} · NIF: {BUSINESS_TAX_ID}</p>
          </div>

          <div className="rounded-2xl border border-sr-line bg-sr-canvas p-4 space-y-2">
            <div className="flex items-center gap-2 font-bold text-sr-ink">
              <CreditCard size={15} className="text-sr-accent" /> Billing & Membership Help
            </div>
            <p className="text-sr-muted">
              Check pending MB WAY or Multibanco payments, verify references, download receipts, or cancel a plan cleanly.
            </p>
            <Link href="/app/billing" className="inline-block font-semibold text-sr-accent underline">
              Open Billing Dashboard →
            </Link>
          </div>

          <div className="rounded-2xl border border-sr-line bg-sr-canvas p-4 space-y-2">
            <div className="flex items-center gap-2 font-bold text-sr-ink">
              <ShieldCheck size={15} className="text-sr-accent" /> Privacy & GDPR Controls
            </div>
            <p className="text-sr-muted">
              Export your complete training, assessment, and measurement records or delete your account anytime from your profile.
            </p>
            <Link href="/app/profile#account-security" className="inline-block font-semibold text-sr-accent underline">
              Manage Privacy & Data →
            </Link>
          </div>

          <div className="rounded-2xl border border-sr-line bg-sr-canvas p-4 space-y-2">
            <div className="flex items-center gap-2 font-bold text-sr-ink">
              <HelpCircle size={15} className="text-sr-accent" /> Terms & Policies
            </div>
            <div className="flex flex-col gap-1">
              <Link href="/terms" className="text-sr-accent underline">Terms & Refund Policy</Link>
              <Link href="/privacy" className="text-sr-accent underline">Privacy Policy</Link>
              <Link href="/disclaimer" className="text-sr-accent underline">Medical & Exercise Disclaimer</Link>
            </div>
          </div>
        </div>
      </article>
    </main>
  );
}
