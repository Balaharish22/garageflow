import { ArrowLeft, ArrowRight, Check, Mail, Minus } from 'lucide-react';
import { GarageFlowLogo } from './ui/GarageFlowLogo';

interface PlanDefinition {
  id: 'free' | 'starter' | 'pro';
  name: string;
  price: string;
  period: string;
  statusText: string;
  comingSoon: boolean;
  description: string;
  features: string[];
  highlighted: boolean;
}

export const SUBSCRIPTION_PLANS: PlanDefinition[] = [
  {
    id: 'free',
    name: 'Free',
    price: '₹0',
    period: '/month',
    statusText: 'No payment required',
    comingSoon: false,
    description:
      'Essential workshop tools for small motorcycle garages getting started.',
    features: [
      'Maximum 20 customers',
      'Basic customer, vehicle and repair job management',
      'Basic invoices',
    ],
    highlighted: false,
  },
  {
    id: 'starter',
    name: 'Starter',
    price: '₹199',
    period: '/month',
    statusText: 'Coming Soon',
    comingSoon: true,
    description:
      'Designed for growing single-location workshops handling daily repair volume.',
    features: [
      'Unlimited customers, vehicles and repair jobs',
      'PDF invoices',
      'Basic analytics',
    ],
    highlighted: true,
  },
  {
    id: 'pro',
    name: 'Pro',
    price: '₹399',
    period: '/month',
    statusText: 'Coming Soon',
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
  },
];

interface ComparisonRow {
  feature: string;
  free: boolean | string;
  starter: boolean | string;
  pro: boolean | string;
}

const COMPARISON_ROWS: ComparisonRow[] = [
  {
    feature: 'Monthly price',
    free: '₹0',
    starter: '₹199',
    pro: '₹399',
  },
  {
    feature: 'Plan availability',
    free: 'Available',
    starter: 'Coming Soon',
    pro: 'Coming Soon',
  },
  {
    feature: 'Customer limit',
    free: 'Max 20',
    starter: 'Unlimited',
    pro: 'Unlimited',
  },
  {
    feature: 'Vehicles & repair jobs',
    free: 'Basic',
    starter: 'Unlimited',
    pro: 'Unlimited',
  },
  {
    feature: 'Customer, vehicle & job management',
    free: true,
    starter: true,
    pro: true,
  },
  {
    feature: 'Basic invoices',
    free: true,
    starter: true,
    pro: true,
  },
  {
    feature: 'PDF invoices',
    free: false,
    starter: true,
    pro: true,
  },
  {
    feature: 'Basic analytics',
    free: false,
    starter: true,
    pro: true,
  },
  {
    feature: 'Advanced analytics',
    free: false,
    starter: false,
    pro: true,
  },
  {
    feature: 'Pending payment reports',
    free: false,
    starter: false,
    pro: true,
  },
  {
    feature: 'CSV data export',
    free: false,
    starter: false,
    pro: true,
  },
];

function ComparisonValue({ value, emphasize = false }: { value: boolean | string; emphasize?: boolean }) {
  if (typeof value === 'boolean') {
    return value ? (
      <span className="inline-flex items-center justify-center gap-1.5 text-brand-600 font-medium text-xs">
        <Check className="w-4 h-4 shrink-0" aria-hidden="true" />
        <span className="sr-only">Included</span>
      </span>
    ) : (
      <span className="inline-flex items-center justify-center text-slate-300">
        <Minus className="w-4 h-4 shrink-0" aria-hidden="true" />
        <span className="sr-only">Not included</span>
      </span>
    );
  }

  return (
    <span
      className={`text-xs sm:text-sm ${
        value === 'Coming Soon'
          ? 'font-medium text-slate-500'
          : emphasize
          ? 'font-semibold text-navy-900'
          : 'font-medium text-slate-700'
      } ${value.startsWith('₹') ? 'font-mono tabular-nums font-semibold text-slate-900' : ''}`}
    >
      {value}
    </span>
  );
}

interface SubscriptionPlansViewProps {
  /** 'dashboard' renders cleanly inside AppShell; 'public' wraps with GarageFlow header & footer. */
  mode?: 'dashboard' | 'public';
  onBackHome?: () => void;
  onLogin?: () => void;
  onGetStarted?: () => void;
}

export function SubscriptionPlansView({
  mode = 'dashboard',
  onBackHome,
  onLogin,
  onGetStarted,
}: SubscriptionPlansViewProps) {
  const isPublic = mode === 'public';

  const content = (
    <div className="space-y-8 sm:space-y-10">
      {/* Page Header */}
      <div className="max-w-2xl">
        <p className="text-xs sm:text-sm font-semibold text-brand-600">
          Subscription Plans
        </p>
        <h1 className="mt-1.5 text-2xl sm:text-3xl font-bold tracking-tight text-navy-900 text-balance">
          Simple pricing for motorcycle workshops
        </h1>
        <p className="mt-2 text-sm sm:text-base text-slate-600 leading-relaxed">
          Start with the Free plan at ₹0/month. Paid Starter and Pro plans are
          planned upgrades marked Coming Soon—no payments are collected right
          now and no paid subscriptions are active.
        </p>
      </div>

      {/* Plan Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-5 items-stretch">
        {SUBSCRIPTION_PLANS.map((plan) => (
          <article
            key={plan.id}
            className={`rounded-xl p-6 sm:p-7 flex flex-col h-full border ${
              plan.highlighted
                ? 'bg-navy-900 text-white border-navy-800'
                : 'bg-white text-slate-900 border-slate-200'
            }`}
          >
            <div className="flex items-baseline justify-between gap-3">
              <h2 className="text-lg font-bold tracking-tight">{plan.name}</h2>
              <span
                className={`text-xs font-semibold whitespace-nowrap ${
                  plan.comingSoon
                    ? plan.highlighted
                      ? 'text-blue-300'
                      : 'text-brand-600'
                    : 'text-slate-500'
                }`}
              >
                {plan.statusText}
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
                  ? 'border-white/10 text-slate-100'
                  : 'border-slate-100 text-slate-700'
              }`}
            >
              {plan.features.map((feat) => (
                <li key={feat} className="flex items-start gap-2.5">
                  <Check
                    className={`w-4 h-4 shrink-0 mt-0.5 ${
                      plan.highlighted ? 'text-blue-400' : 'text-brand-600'
                    }`}
                    aria-hidden="true"
                  />
                  <span>{feat}</span>
                </li>
              ))}
            </ul>

            <div
              className={`mt-7 pt-4 border-t ${
                plan.highlighted ? 'border-white/10' : 'border-slate-100'
              }`}
            >
              {plan.comingSoon ? (
                <div
                  aria-disabled="true"
                  className={`w-full min-h-[44px] px-4 py-2.5 rounded-lg text-sm font-semibold flex items-center justify-center whitespace-nowrap ${
                    plan.highlighted
                      ? 'bg-white/10 text-blue-200 border border-white/15'
                      : 'bg-slate-100 text-slate-500 border border-slate-200'
                  }`}
                >
                  Coming Soon
                </div>
              ) : isPublic && onGetStarted ? (
                <button
                  type="button"
                  onClick={onGetStarted}
                  className="w-full min-h-[44px] px-4 py-2.5 bg-brand-600 hover:bg-brand-700 active:bg-brand-800 text-white text-sm font-semibold rounded-lg inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap"
                >
                  <span>Get Started Free</span>
                  <ArrowRight className="w-4 h-4 shrink-0" />
                </button>
              ) : (
                <p className="min-h-[44px] px-3 py-2 rounded-lg bg-slate-50 border border-slate-200 text-xs font-medium text-slate-600 flex items-center justify-center text-center">
                  Free tier · No billing enabled
                </p>
              )}
            </div>
          </article>
        ))}
      </div>

      {/* Feature Comparison Section */}
      <section
        aria-labelledby="plans-comparison-heading"
        className="border border-slate-200 rounded-xl bg-white overflow-hidden"
      >
        <div className="px-4 sm:px-6 py-4 border-b border-slate-200 bg-slate-50/70">
          <h2
            id="plans-comparison-heading"
            className="text-base sm:text-lg font-semibold text-navy-900"
          >
            Compare plan features
          </h2>
          <p className="mt-0.5 text-xs text-slate-500">
            Side-by-side summary of planned features and limits
          </p>
        </div>

        {/* Desktop Comparison Table */}
        <div className="hidden md:block overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-white text-xs font-semibold text-slate-600">
                <th className="py-3.5 pl-6 pr-4 w-[40%]">Feature</th>
                <th className="py-3.5 px-4 text-center w-[20%]">
                  <span className="block text-sm font-bold text-navy-900">Free</span>
                  <span className="block font-mono tabular-nums text-xs font-medium text-slate-500 mt-0.5">
                    ₹0/month
                  </span>
                </th>
                <th className="py-3.5 px-4 text-center w-[20%] bg-blue-50/60">
                  <span className="block text-sm font-bold text-navy-900">Starter</span>
                  <span className="block font-mono tabular-nums text-xs font-medium text-brand-600 mt-0.5">
                    ₹199/month · Coming Soon
                  </span>
                </th>
                <th className="py-3.5 pl-4 pr-6 text-center w-[20%]">
                  <span className="block text-sm font-bold text-navy-900">Pro</span>
                  <span className="block font-mono tabular-nums text-xs font-medium text-slate-500 mt-0.5">
                    ₹399/month · Coming Soon
                  </span>
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {COMPARISON_ROWS.map((row) => (
                <tr key={row.feature} className="hover:bg-slate-50/60 transition-colors">
                  <td className="py-3.5 pl-6 pr-4 font-medium text-slate-800">
                    {row.feature}
                  </td>
                  <td className="py-3.5 px-4 text-center">
                    <ComparisonValue value={row.free} />
                  </td>
                  <td className="py-3.5 px-4 text-center bg-blue-50/35">
                    <ComparisonValue value={row.starter} emphasize />
                  </td>
                  <td className="py-3.5 pl-4 pr-6 text-center">
                    <ComparisonValue value={row.pro} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Mobile Stacked Comparison (Android friendly, zero horizontal scroll) */}
        <div className="md:hidden divide-y divide-slate-100">
          {COMPARISON_ROWS.map((row) => (
            <div key={row.feature} className="px-4 py-3.5 space-y-2.5">
              <p className="text-sm font-semibold text-navy-900">{row.feature}</p>
              <div className="grid grid-cols-3 gap-2 text-center">
                <div className="rounded-lg bg-slate-50 px-2 py-2">
                  <span className="block text-[11px] font-medium text-slate-500">
                    Free
                  </span>
                  <div className="mt-1 flex items-center justify-center">
                    <ComparisonValue value={row.free} />
                  </div>
                </div>
                <div className="rounded-lg bg-blue-50/70 px-2 py-2">
                  <span className="block text-[11px] font-semibold text-brand-700">
                    Starter
                  </span>
                  <div className="mt-1 flex items-center justify-center">
                    <ComparisonValue value={row.starter} emphasize />
                  </div>
                </div>
                <div className="rounded-lg bg-slate-50 px-2 py-2">
                  <span className="block text-[11px] font-medium text-slate-500">
                    Pro
                  </span>
                  <div className="mt-1 flex items-center justify-center">
                    <ComparisonValue value={row.pro} />
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Honest Availability Notice */}
      <div className="px-4 sm:px-5 py-4 rounded-xl border border-slate-200 bg-slate-50 text-xs sm:text-sm text-slate-600 leading-relaxed">
        <p className="font-semibold text-navy-900">Availability note</p>
        <p className="mt-1">
          Starter (₹199/month) and Pro (₹399/month) are currently marked as{' '}
          <strong className="text-slate-900">Coming Soon</strong>. GarageFlow does
          not process online payments or activate paid subscriptions right now.
          Plan features and limits shown above reflect the planned roadmap and
          may change before paid billing launches.
        </p>
      </div>
    </div>
  );

  if (!isPublic) {
    return content;
  }

  return (
    <div className="min-h-screen bg-white text-slate-900 flex flex-col">
      {/* Public Header matching Landing Page */}
      <header className="sticky top-0 z-40 h-16 bg-navy-950/95 backdrop-blur-md border-b border-white/10">
        <div className="max-w-7xl mx-auto h-full px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4">
          <button
            type="button"
            onClick={onBackHome}
            className="focus-visible:outline-white rounded-md shrink-0"
            aria-label="GarageFlow home"
          >
            <GarageFlowLogo variant="on-dark" size="md" />
          </button>

          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            {onBackHome && (
              <button
                type="button"
                onClick={onBackHome}
                className="hidden sm:inline-flex min-h-[40px] px-3 items-center gap-1.5 text-sm font-medium text-slate-300 hover:text-white transition-colors whitespace-nowrap shrink-0 rounded-lg"
              >
                <ArrowLeft className="w-4 h-4" />
                <span>Home</span>
              </button>
            )}
            {onLogin && (
              <button
                type="button"
                onClick={onLogin}
                className="min-h-[40px] px-3 sm:px-4 text-xs sm:text-sm font-medium text-slate-200 hover:text-white transition-colors whitespace-nowrap shrink-0 rounded-lg"
              >
                Login
              </button>
            )}
            {onGetStarted && (
              <button
                type="button"
                onClick={onGetStarted}
                className="min-h-[40px] px-3.5 sm:px-4 py-2 bg-brand-600 hover:bg-brand-700 text-white text-xs sm:text-sm font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0"
              >
                Get Started
              </button>
            )}
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-14">
        {onBackHome && (
          <div className="sm:hidden mb-4">
            <button
              type="button"
              onClick={onBackHome}
              className="min-h-[40px] px-2 -ml-2 text-sm font-medium text-slate-600 hover:text-slate-900 inline-flex items-center gap-1.5 rounded-lg"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Back to Home</span>
            </button>
          </div>
        )}
        {content}
      </main>

      <footer className="bg-navy-950 text-slate-400 border-t border-white/10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4 text-xs">
          <p>© {new Date().getFullYear()} GarageFlow. All rights reserved.</p>
          <a
            href="mailto:contact@garageflow.in"
            className="inline-flex items-center gap-2 text-slate-300 hover:text-white transition-colors w-fit"
          >
            <Mail className="w-3.5 h-3.5 text-blue-400 shrink-0" />
            <span>contact@garageflow.in</span>
          </a>
        </div>
      </footer>
    </div>
  );
}
