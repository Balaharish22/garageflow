import React, { useState } from 'react';
import {
  ArrowRight,
  Bike,
  Check,
  FileText,
  IndianRupee,
  Mail,
  ShieldCheck,
  Users,
  Wrench,
} from 'lucide-react';
import { REPAIR_STATUSES } from '../types';
import { GarageFlowLogo } from './ui/GarageFlowLogo';

const HERO_WORKSHOP_IMAGE =
  '/src/assets/images/hero_motorcycle_workshop_1798554176457.jpg';
const FEATURE_TABLET_IMAGE =
  '/src/assets/images/feature_workshop_tablet_1798554176254.jpg';

interface LandingPageProps {
  onGetStarted: () => void;
  onLogin: () => void;
  onViewPlans?: () => void;
}

const SECONDARY_FEATURES = [
  {
    icon: Users,
    title: 'Customer Management',
    description:
      'Store customer names, phone numbers, and addresses in one searchable directory with linked service history.',
  },
  {
    icon: Bike,
    title: 'Vehicle Records',
    description:
      'Track registration numbers, brand, model, year, and type across commuters, scooters, cruisers, sports, and electric bikes.',
  },
  {
    icon: IndianRupee,
    title: 'Payment Tracking',
    description:
      'Log advance and additional payments across Cash, UPI, and Card while GarageFlow calculates remaining balances automatically.',
  },
  {
    icon: FileText,
    title: 'PDF Invoice Generator',
    description:
      'Generate clear, downloadable PDF invoices with workshop details, parts charges, labour charges, advance paid, and balance due.',
  },
  {
    icon: ShieldCheck,
    title: 'Private Cloud Accounts',
    description:
      'Each workshop signs in with its own Supabase account so records stay separated and accessible from phone or desktop.',
  },
];

const HOW_IT_WORKS_STEPS = [
  {
    number: '01.',
    title: 'Create your garage account',
    description:
      'Sign up with your email and workshop name to open your private GarageFlow workspace.',
  },
  {
    number: '02.',
    title: 'Add customers, bikes and jobs',
    description:
      'Record owner contact details, bike registration numbers, problem notes, estimated cost, and expected delivery date.',
  },
  {
    number: '03.',
    title: 'Track repairs, payments and invoices',
    description:
      'Update repair stages as work moves through the bay, record Cash/UPI/Card balances, and export PDF invoices.',
  },
];

const PRICING_PLANS = [
  {
    name: 'Free',
    price: '₹0',
    period: '/month',
    label: 'Available now',
    comingSoon: false,
    description:
      'Essential workshop tools for small motorcycle garages getting started.',
    features: [
      'Maximum 20 customers',
      'Basic customer, vehicle and repair job management',
      'Basic invoices',
    ],
    highlighted: false,
    ctaLabel: 'Get Started',
  },
  {
    name: 'Starter',
    price: '₹199',
    period: '/month',
    label: 'Coming Soon',
    comingSoon: true,
    description:
      'Designed for growing single-location workshops handling daily repair volume.',
    features: [
      'Unlimited customers, vehicles and repair jobs',
      'PDF invoices',
      'Basic analytics',
    ],
    highlighted: true,
    ctaLabel: 'Coming Soon',
  },
  {
    name: 'Pro',
    price: '₹399',
    period: '/month',
    label: 'Coming Soon',
    comingSoon: true,
    description:
      'Built for busy motorcycle workshops that need deeper reporting and exports.',
    features: [
      'All Starter features',
      'Advanced analytics',
      'Pending payment reports',
      'CSV data export',
    ],
    highlighted: false,
    ctaLabel: 'Coming Soon',
  },
];

export function LandingPage({ onGetStarted, onLogin, onViewPlans }: LandingPageProps) {
  const [heroImgFailed, setHeroImgFailed] = useState(false);
  const [featureImgFailed, setFeatureImgFailed] = useState(false);

  return (
    <div className="min-h-screen bg-white text-slate-900 flex flex-col">
      {/* Top Navigation Bar — clean 3-zone contract */}
      <header className="sticky top-0 z-40 h-16 bg-navy-950/95 backdrop-blur-md border-b border-white/10">
        <div className="max-w-7xl mx-auto h-full px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4 lg:gap-8">
          {/* Zone 1: Brand Wordmark */}
          <a
            href="#top"
            className="focus-visible:outline-white rounded-md shrink-0"
            aria-label="GarageFlow home"
          >
            <GarageFlowLogo variant="on-dark" size="md" />
          </a>

          {/* Zone 2: Clean single-line text nav links (desktop) */}
          <nav
            aria-label="Primary navigation"
            className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-300"
          >
            <a
              href="#features"
              className="hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              Features
            </a>
            <a
              href="#how-it-works"
              className="hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              How It Works
            </a>
            <a
              href="#pricing"
              className="hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              Pricing
            </a>
            <a
              href="#contact"
              className="hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              Contact
            </a>
          </nav>

          {/* Zone 3: Auth Actions */}
          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            <button
              type="button"
              onClick={onLogin}
              className="min-h-[40px] px-3 sm:px-4 text-xs sm:text-sm font-medium text-slate-200 hover:text-white transition-colors whitespace-nowrap shrink-0 rounded-lg"
            >
              Login
            </button>
            <button
              type="button"
              onClick={onGetStarted}
              className="min-h-[40px] px-3.5 sm:px-4 py-2 bg-brand-600 hover:bg-brand-700 active:bg-brand-800 text-white text-xs sm:text-sm font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              Get Started
            </button>
          </div>
        </div>
      </header>

      <main id="top" className="flex-1">
        {/* Hero Section */}
        <section className="relative bg-navy-950 text-white overflow-hidden">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top_right,rgba(29,78,216,0.22),transparent_58%)]"
          />
          <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16 lg:py-24">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
              <div className="lg:col-span-6 space-y-6">
                <p className="text-xs sm:text-sm font-medium text-blue-300 tracking-wide">
                  Motorcycle workshop software · Built for India
                </p>

                <h1 className="text-[clamp(2.25rem,4.4vw,3.75rem)] font-bold tracking-tight leading-[1.08] text-balance text-white">
                  Run Your Garage Smarter with GarageFlow
                </h1>

                <p className="text-base sm:text-lg text-slate-300 leading-relaxed max-w-xl">
                  Keep customer management, vehicle records, repair job tracking,
                  Cash/UPI/Card payments, and PDF invoices organized in one clear
                  workspace built for Android phones and desktop browsers.
                </p>

                <div className="flex flex-col sm:flex-row sm:items-center gap-3 pt-1">
                  <button
                    type="button"
                    onClick={onGetStarted}
                    className="min-h-[48px] px-6 py-3 bg-brand-600 hover:bg-brand-700 active:bg-brand-800 text-white text-sm sm:text-base font-semibold rounded-lg inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap"
                  >
                    <span>Get Started</span>
                    <ArrowRight className="w-4 h-4 shrink-0" />
                  </button>
                  <button
                    type="button"
                    onClick={onLogin}
                    className="min-h-[48px] px-6 py-3 bg-white/5 hover:bg-white/10 border border-white/20 text-white text-sm sm:text-base font-medium rounded-lg inline-flex items-center justify-center transition-colors whitespace-nowrap"
                  >
                    Login
                  </button>
                </div>

                <p className="text-xs text-slate-400 pt-1">
                  Free account available · No payment gateway required · Private workshop data
                </p>
              </div>

              <div className="lg:col-span-6">
                <div className="aspect-[16/9] w-full rounded-xl overflow-hidden border border-white/10 bg-navy-900">
                  {heroImgFailed ? (
                    <div className="w-full h-full flex flex-col items-center justify-center gap-3 bg-gradient-to-br from-navy-900 to-navy-800 text-slate-300 px-6 text-center">
                      <Wrench className="w-10 h-10 text-blue-400" />
                      <p className="text-sm font-medium">
                        Motorcycle Workshop Operations Workspace
                      </p>
                    </div>
                  ) : (
                    <img
                      src={HERO_WORKSHOP_IMAGE}
                      alt="Modern Indian motorcycle repair workshop bay with a bike on a blue hydraulic lift and organized navy tool wall"
                      referrerPolicy="no-referrer"
                      onError={() => setHeroImgFailed(true)}
                      className="w-full h-full object-cover"
                    />
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* Repair Stage Strip — grounded real workflow from GarageFlow */}
          <div className="border-t border-white/10 bg-navy-900/70">
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
              <span className="text-xs font-medium text-slate-400 shrink-0">
                Built-in repair job stages
              </span>
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-medium text-slate-200">
                {REPAIR_STATUSES.map((status, idx) => (
                  <React.Fragment key={status}>
                    {idx > 0 && (
                      <span className="text-slate-500" aria-hidden="true">
                        →
                      </span>
                    )}
                    <span className="whitespace-nowrap">{status}</span>
                  </React.Fragment>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* Features Section — Asymmetric Bento Grid */}
        <section
          id="features"
          className="scroll-mt-16 bg-white py-16 sm:py-20 lg:py-24"
        >
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="max-w-2xl mb-10 sm:mb-12">
              <p className="text-xs sm:text-sm font-semibold text-brand-600 mb-2">
                Features
              </p>
              <h2 className="text-2xl sm:text-3xl lg:text-4xl font-bold tracking-tight text-slate-900 text-balance">
                Everything your service bay needs, in one place
              </h2>
              <p className="mt-3 text-sm sm:text-base text-slate-600 leading-relaxed">
                Replace scattered notebooks and manual bills with structured
                records built specifically for motorcycle repair shops.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5 items-stretch">
              {/* Marquee Feature Card spanning 2 columns on desktop */}
              <article className="md:col-span-2 rounded-xl border border-slate-200 bg-slate-50 overflow-hidden grid grid-cols-1 sm:grid-cols-12 items-stretch">
                <div className="sm:col-span-6 p-6 sm:p-8 flex flex-col justify-between gap-6">
                  <div>
                    <div className="w-10 h-10 rounded-lg bg-navy-900 text-blue-300 flex items-center justify-center mb-5">
                      <Wrench className="w-5 h-5" />
                    </div>
                    <h3 className="text-lg sm:text-xl font-bold text-slate-900">
                      Repair Job Tracking
                    </h3>
                    <p className="mt-2.5 text-sm text-slate-600 leading-relaxed">
                      Every bike intake gets an automatic job ID linked to its
                      customer and vehicle. Record problem details, repair cost,
                      and expected delivery date, then move jobs cleanly from
                      Received to Delivered.
                    </p>
                  </div>
                  <p className="text-xs font-medium text-slate-500">
                    Automatic job IDs · Status filtering · Mobile job cards
                  </p>
                </div>

                <div className="sm:col-span-6 min-h-[220px] sm:min-h-full bg-navy-900 overflow-hidden">
                  {featureImgFailed ? (
                    <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-navy-900 to-navy-800 text-slate-300 p-6">
                      <Wrench className="w-8 h-8 text-blue-400" />
                    </div>
                  ) : (
                    <img
                      src={FEATURE_TABLET_IMAGE}
                      alt="Motorcycle mechanic checking repair details on a smartphone beside a front brake disc"
                      referrerPolicy="no-referrer"
                      onError={() => setFeatureImgFailed(true)}
                      className="w-full h-full object-cover object-top"
                    />
                  )}
                </div>
              </article>

              {SECONDARY_FEATURES.map(({ icon: Icon, title, description }) => (
                <article
                  key={title}
                  className="rounded-xl border border-slate-200 bg-white p-6 flex flex-col gap-4 hover:border-slate-300 transition-colors"
                >
                  <div className="w-10 h-10 rounded-lg bg-brand-50 text-brand-700 flex items-center justify-center shrink-0">
                    <Icon className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="text-base font-bold text-slate-900">
                      {title}
                    </h3>
                    <p className="mt-2 text-sm text-slate-600 leading-relaxed">
                      {description}
                    </p>
                  </div>
                </article>
              ))}
            </div>
          </div>
        </section>

        {/* How It Works — 3 Simple Steps */}
        <section
          id="how-it-works"
          className="scroll-mt-16 bg-slate-50 border-y border-slate-200 py-16 sm:py-20 lg:py-24"
        >
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="max-w-2xl mb-10 sm:mb-14">
              <p className="text-xs sm:text-sm font-semibold text-brand-600 mb-2">
                How It Works
              </p>
              <h2 className="text-2xl sm:text-3xl lg:text-4xl font-bold tracking-tight text-slate-900 text-balance">
                Start managing jobs in three steps
              </h2>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-8 lg:gap-10">
              {HOW_IT_WORKS_STEPS.map((step) => (
                <div
                  key={step.number}
                  className="pt-6 border-t border-slate-300 flex flex-col gap-3"
                >
                  <span className="font-mono tabular-nums text-sm font-semibold text-brand-600">
                    {step.number}
                  </span>
                  <h3 className="text-lg font-bold text-slate-900">
                    {step.title}
                  </h3>
                  <p className="text-sm text-slate-600 leading-relaxed">
                    {step.description}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Pricing Section */}
        <section
          id="pricing"
          className="scroll-mt-16 bg-white py-16 sm:py-20 lg:py-24"
        >
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="max-w-2xl mb-10 sm:mb-12">
              <p className="text-xs sm:text-sm font-semibold text-brand-600 mb-2">
                Pricing
              </p>
              <h2 className="text-2xl sm:text-3xl lg:text-4xl font-bold tracking-tight text-slate-900 text-balance">
                Simple plans for growing garages
              </h2>
              <p className="mt-3 text-sm sm:text-base text-slate-600 leading-relaxed">
                Start with the Free plan today. Starter (₹199/month) and Pro
                (₹399/month) are marked Coming Soon—no billing or card details
                are collected right now.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6 items-stretch">
              {PRICING_PLANS.map((plan) => (
                <article
                  key={plan.name}
                  className={`rounded-xl p-6 sm:p-7 flex flex-col h-full border ${
                    plan.highlighted
                      ? 'bg-navy-900 text-white border-navy-800'
                      : 'bg-white text-slate-900 border-slate-200'
                  }`}
                >
                  <div className="flex items-baseline justify-between gap-3">
                    <h3 className="text-lg font-bold">{plan.name}</h3>
                    <span
                      className={`text-xs font-semibold ${
                        plan.highlighted
                          ? 'text-blue-300'
                          : plan.comingSoon
                          ? 'text-brand-600'
                          : 'text-slate-500'
                      }`}
                    >
                      {plan.label}
                    </span>
                  </div>

                  <div className="mt-4 flex items-baseline gap-1">
                    <span className="font-mono tabular-nums text-3xl sm:text-4xl font-bold tracking-tight">
                      {plan.price}
                    </span>
                    <span
                      className={`text-sm ${
                        plan.highlighted ? 'text-slate-300' : 'text-slate-500'
                      }`}
                    >
                      {plan.period}
                    </span>
                  </div>

                  <p
                    className={`mt-3 text-sm leading-relaxed ${
                      plan.highlighted ? 'text-slate-300' : 'text-slate-600'
                    }`}
                  >
                    {plan.description}
                  </p>

                  <ul
                    className={`mt-6 pt-6 border-t space-y-3 text-sm flex-1 ${
                      plan.highlighted
                        ? 'border-white/10 text-slate-200'
                        : 'border-slate-100 text-slate-700'
                    }`}
                  >
                    {plan.features.map((feat) => (
                      <li key={feat} className="flex items-start gap-2.5">
                        <Check
                          className={`w-4 h-4 shrink-0 mt-0.5 ${
                            plan.highlighted
                              ? 'text-blue-400'
                              : 'text-brand-600'
                          }`}
                        />
                        <span>{feat}</span>
                      </li>
                    ))}
                  </ul>

                  {plan.comingSoon ? (
                    <div
                      aria-disabled="true"
                      className={`mt-8 w-full min-h-[44px] px-4 py-2.5 rounded-lg text-sm font-semibold flex items-center justify-center whitespace-nowrap ${
                        plan.highlighted
                          ? 'bg-white/10 text-blue-200 border border-white/15'
                          : 'bg-slate-100 text-slate-500 border border-slate-200'
                      }`}
                    >
                      Coming Soon
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={onGetStarted}
                      className="mt-8 w-full min-h-[44px] px-4 py-2.5 rounded-lg text-sm font-semibold transition-colors whitespace-nowrap bg-brand-600 hover:bg-brand-700 text-white"
                    >
                      {plan.ctaLabel}
                    </button>
                  )}
                </article>
              ))}
            </div>

            <div className="mt-6 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <p className="text-xs text-slate-500">
                Note: Starter (₹199/month) and Pro (₹399/month) are marked Coming
                Soon. No paid subscriptions are active or charged right now.
              </p>
              {onViewPlans && (
                <button
                  type="button"
                  onClick={onViewPlans}
                  className="inline-flex items-center gap-1.5 text-sm font-semibold text-brand-600 hover:text-brand-700 hover:underline whitespace-nowrap shrink-0 w-fit"
                >
                  <span>Compare all features</span>
                  <ArrowRight className="w-4 h-4 shrink-0" />
                </button>
              )}
            </div>
          </div>
        </section>

        {/* Closing CTA Band */}
        <section className="bg-navy-900 text-white border-t border-white/10">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 sm:py-16 flex flex-col md:flex-row md:items-center justify-between gap-6">
            <div className="max-w-xl">
              <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-balance">
                Ready to bring your workshop records into one place?
              </h2>
              <p className="mt-2 text-sm sm:text-base text-slate-300">
                Create a free GarageFlow account or sign in to access your
                existing dashboard.
              </p>
            </div>
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 shrink-0">
              <button
                type="button"
                onClick={onGetStarted}
                className="min-h-[46px] px-6 py-2.5 bg-brand-600 hover:bg-brand-700 text-white text-sm font-semibold rounded-lg inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap"
              >
                <span>Get Started</span>
                <ArrowRight className="w-4 h-4 shrink-0" />
              </button>
              <button
                type="button"
                onClick={onLogin}
                className="min-h-[46px] px-6 py-2.5 bg-white/5 hover:bg-white/10 border border-white/20 text-white text-sm font-medium rounded-lg inline-flex items-center justify-center transition-colors whitespace-nowrap"
              >
                Login
              </button>
            </div>
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer
        id="contact"
        className="scroll-mt-16 bg-navy-950 text-slate-400 border-t border-white/10"
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-8 pb-10 border-b border-white/10">
            <div className="lg:col-span-5 space-y-3">
              <GarageFlowLogo variant="on-dark" size="md" />
              <p className="text-sm text-slate-400 leading-relaxed max-w-sm">
                Workshop management software designed for motorcycle repair
                garages in India. Track customers, vehicles, repair jobs,
                payments, and PDF invoices.
              </p>
            </div>

            <div className="lg:col-span-3 space-y-3">
              <h3 className="text-xs font-semibold text-white">Navigation</h3>
              <ul className="space-y-2 text-sm">
                <li>
                  <a href="#features" className="hover:text-white transition-colors">
                    Features
                  </a>
                </li>
                <li>
                  <a
                    href="#how-it-works"
                    className="hover:text-white transition-colors"
                  >
                    How It Works
                  </a>
                </li>
                <li>
                  <a href="#pricing" className="hover:text-white transition-colors">
                    Pricing
                  </a>
                </li>
              </ul>
            </div>

            <div className="lg:col-span-2 space-y-3">
              <h3 className="text-xs font-semibold text-white">Account</h3>
              <ul className="space-y-2 text-sm">
                <li>
                  <button
                    type="button"
                    onClick={onGetStarted}
                    className="hover:text-white transition-colors"
                  >
                    Get Started
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={onLogin}
                    className="hover:text-white transition-colors"
                  >
                    Login
                  </button>
                </li>
              </ul>
            </div>

            <div className="lg:col-span-2 space-y-3">
              <h3 className="text-xs font-semibold text-white">Contact</h3>
              <a
                href="mailto:contact@garageflow.in"
                className="inline-flex items-center gap-2 text-sm text-slate-300 hover:text-white transition-colors break-all"
              >
                <Mail className="w-4 h-4 shrink-0 text-blue-400" />
                <span>contact@garageflow.in</span>
              </a>
              <p className="text-xs text-slate-500">India</p>
            </div>
          </div>

          <div className="pt-6 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-slate-500">
            <p>© {new Date().getFullYear()} GarageFlow. All rights reserved.</p>
            <p>Proposed Starter &amp; Pro pricing shown for planning.</p>
          </div>
        </div>
      </footer>
    </div>
  );
}
