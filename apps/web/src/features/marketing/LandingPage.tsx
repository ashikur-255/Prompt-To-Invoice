import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Sparkles,
  Check,
  ShieldCheck,
  FileText,
  CreditCard,
  BarChart3,
  Globe,
  ArrowRight,
  Menu,
  X,
  Calculator,
  Lock,
  Coins,
  CheckCircle2,
  Send,
  Layers,
} from 'lucide-react';
import { Modal } from '@prompttoinvoice/ui';
import { calculateInvoice, formatCurrency } from '@prompttoinvoice/invoice-engine';
import { useListPlansQuery } from '../../services/endpoints';

function buildPlanFeatures(apiPlan: any): string[] {
  const fMap: Record<string, number | boolean | null> = {};
  for (const f of apiPlan.features ?? []) {
    fMap[f.featureKey] = f.limitValue !== null ? f.limitValue : f.booleanValue;
  }
  const items: string[] = [];
  items.push(
    fMap.max_invoices_per_month != null
      ? `Up to ${Number(fMap.max_invoices_per_month).toLocaleString()} invoices/month`
      : 'Unlimited invoices, subject to agreed plan terms',
  );
  items.push(
    fMap.max_business_profiles != null
      ? `${fMap.max_business_profiles} business profile${fMap.max_business_profiles === 1 ? '' : 's'}`
      : 'Unlimited business profiles',
  );
  items.push(
    fMap.max_ai_generations_per_month != null
      ? `${Number(fMap.max_ai_generations_per_month).toLocaleString()} AI generations/month`
      : 'Custom AI generation quota',
  );
  items.push(
    fMap.max_team_members != null
      ? `Up to ${fMap.max_team_members} team member${fMap.max_team_members === 1 ? '' : 's'}`
      : 'Unlimited team members & SLA',
  );
  return items;
}

export function LandingPage() {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [demoDiscount, setDemoDiscount] = useState<'5' | '10'>('5');
  const [demoTaxRate, setDemoTaxRate] = useState<'0' | '10'>('0');
  const [legalModal, setLegalModal] = useState<'privacy' | 'terms' | null>(null);
  const { data: livePlans } = useListPlansQuery();

  const demoCalc = calculateInvoice({
    currency: 'USD',
    items: [
      { description: 'SEO consulting', quantity: '20', unit: 'hours', unitPrice: '50' },
      { description: 'Blog articles', quantity: '5', unit: 'articles', unitPrice: '100' },
    ],
    discountType: 'PERCENTAGE',
    discountValue: demoDiscount,
    invoiceTaxes: demoTaxRate === '10' ? [{ label: 'Tax', rate: '10' }] : [],
  });

  const features = [
    {
      icon: Sparkles,
      title: 'Natural-Language Invoicing',
      desc: 'Describe your work in plain English. AI extracts structured invoice details, line items, and terms.',
    },
    {
      icon: Calculator,
      title: 'Deterministic Financial Engine',
      desc: 'Every subtotal, discount, tax, and balance is calculated by reliable backend decimal logic.',
    },
    {
      icon: FileText,
      title: 'Professional PDF Invoices',
      desc: 'Create branded invoices with professional templates, numbering sequences, and secure delivery.',
    },
    {
      icon: CreditCard,
      title: 'Customer Payment Links',
      desc: 'Send secure payment links and track full or partial payment activity with verified webhooks.',
    },
    {
      icon: BarChart3,
      title: 'Currency-Aware Analytics',
      desc: 'Monitor USD and EUR financial activity cleanly without incorrectly mixing currencies.',
    },
    {
      icon: Globe,
      title: 'Enterprise-Ready Management',
      desc: 'Manage organizations, business profiles, team roles, permissions, and immutable audit logs.',
    },
  ];

  const steps = [
    { num: '01', title: 'Describe Your Work', desc: 'Type or paste natural-language notes.' },
    { num: '02', title: 'AI Extracts Details', desc: 'Line items, rates, terms & client parsed.' },
    { num: '03', title: 'Validate Information', desc: 'Schema checks & missing-field prompts.' },
    { num: '04', title: 'Calculate Totals', desc: 'Deterministic decimal math engine.' },
    { num: '05', title: 'Review & Approve', desc: 'Verify draft before immutable issuance.' },
    { num: '06', title: 'Send & Collect', desc: 'Deliver PDF & track payment status.' },
  ];

  const sampleInvoices = [
    { number: 'INV-0042', client: 'Sarah Johnson', status: 'PAID', amount: '$1,425.00' },
    { number: 'INV-0043', client: 'Northstar Studio', status: 'ISSUED', amount: '$2,850.00' },
    { number: 'INV-0044', client: 'Atelier Berlin', status: 'PARTIAL', amount: '€1,200.00' },
  ];

  const fallbackPlans = [
    {
      name: 'Starter',
      price: 'Free',
      period: '',
      desc: 'For freelancers getting started',
      features: [
        'Up to 5 invoices/month',
        '10 business profiles',
        '20 AI generations/month',
        'Up to 10 team members',
      ],
      cta: 'Start Free',
      to: '/register',
    },
    {
      name: 'Professional',
      price: '$15',
      period: '/month',
      desc: 'For active consultants & solo studios',
      features: [
        'Up to 500 invoices/month',
        '10 business profiles',
        '150 AI generations/month',
        'Up to 20 team members',
      ],
      cta: 'Choose Professional',
      to: '/register',
      popular: true,
    },
    {
      name: 'Business',
      price: '$39',
      period: '/month',
      desc: 'For agencies & growing teams',
      features: [
        'Up to 5,000 invoices/month',
        '25 business profiles',
        '1,000 AI generations/month',
        'Up to 50 team members',
      ],
      cta: 'Choose Business',
      to: '/register',
    },
    {
      name: 'Enterprise',
      price: 'Custom',
      period: '',
      desc: 'For larger organizations',
      features: [
        'Unlimited invoices and profiles, subject to agreed plan terms',
        'API access and SSO readiness',
        'Dedicated onboarding',
        'Custom SLA',
      ],
      cta: 'Contact Sales',
      to: '/register',
    },
  ];

  const plans =
    livePlans && livePlans.length > 0
      ? livePlans.map((p: any) => ({
          name: p.name,
          price:
            p.monthlyPriceCents === null
              ? 'Custom'
              : p.monthlyPriceCents === 0
                ? 'Free'
                : `$${(p.monthlyPriceCents / 100).toFixed(p.monthlyPriceCents % 100 === 0 ? 0 : 2)}`,
          period: p.monthlyPriceCents && p.monthlyPriceCents > 0 ? '/month' : '',
          desc: p.description || `${p.name} plan`,
          features: buildPlanFeatures(p),
          cta:
            p.code === 'STARTER'
              ? 'Start Free'
              : p.code === 'ENTERPRISE'
                ? 'Contact Sales'
                : `Choose ${p.name}`,
          to: '/register',
          popular: p.code === 'PROFESSIONAL',
        }))
      : fallbackPlans;

  return (
    <div className="min-h-screen bg-[#F7F9FD] text-[#17243B]">
      {/* Sticky Navigation */}
      <header className="sticky top-0 z-40 border-b border-[#E5EAF2] bg-white/95 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <Link
            to="/"
            className="flex items-center gap-2.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4169F5] rounded-lg"
          >
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#101C35] text-white">
              <Sparkles className="h-4.5 w-4.5 text-[#4169F5]" />
            </div>
            <span className="font-display text-lg font-bold tracking-tight text-[#101C35]">
              PromptToInvoice
            </span>
          </Link>

          <nav className="hidden items-center gap-8 text-sm font-medium text-[#68758B] md:flex">
            <a href="#features" className="transition-colors hover:text-[#17243B]">
              Features
            </a>
            <a href="#how-it-works" className="transition-colors hover:text-[#17243B]">
              How It Works
            </a>
            <a href="#pricing" className="transition-colors hover:text-[#17243B]">
              Pricing
            </a>
          </nav>

          <div className="hidden items-center gap-3 md:flex">
            <Link
              to="/login"
              className="rounded-lg px-3.5 py-2 text-sm font-medium text-[#17243B] transition-colors hover:bg-[#EEF3FF] hover:text-[#4169F5]"
            >
              Sign In
            </Link>
            <Link
              to="/register"
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#4169F5] px-4 py-2 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-[#3156DB] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4169F5] focus-visible:ring-offset-2"
            >
              Get Started
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>

          <button
            type="button"
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            className="rounded-lg p-2 text-[#68758B] hover:bg-[#F7F9FD] hover:text-[#17243B] md:hidden cursor-pointer"
            aria-label="Toggle navigation menu"
            aria-expanded={mobileMenuOpen}
          >
            {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>

        {/* Mobile Menu */}
        {mobileMenuOpen && (
          <div className="border-t border-[#E5EAF2] bg-white px-4 py-4 md:hidden">
            <div className="flex flex-col space-y-3 text-sm font-medium">
              <a
                href="#features"
                onClick={() => setMobileMenuOpen(false)}
                className="rounded-lg px-3 py-2 text-[#68758B] hover:bg-[#F7F9FD] hover:text-[#17243B]"
              >
                Features
              </a>
              <a
                href="#how-it-works"
                onClick={() => setMobileMenuOpen(false)}
                className="rounded-lg px-3 py-2 text-[#68758B] hover:bg-[#F7F9FD] hover:text-[#17243B]"
              >
                How It Works
              </a>
              <a
                href="#pricing"
                onClick={() => setMobileMenuOpen(false)}
                className="rounded-lg px-3 py-2 text-[#68758B] hover:bg-[#F7F9FD] hover:text-[#17243B]"
              >
                Pricing
              </a>
              <div className="flex flex-col gap-2 border-t border-[#E5EAF2] pt-3">
                <Link
                  to="/login"
                  className="rounded-lg border border-[#E5EAF2] px-4 py-2.5 text-center font-medium text-[#17243B]"
                >
                  Sign In
                </Link>
                <Link
                  to="/register"
                  className="rounded-lg bg-[#4169F5] px-4 py-2.5 text-center font-semibold text-white"
                >
                  Get Started
                </Link>
              </div>
            </div>
          </div>
        )}
      </header>

      {/* Hero Section */}
      <section className="mx-auto max-w-7xl px-4 py-12 sm:px-6 md:py-20 lg:px-8">
        <div className="grid grid-cols-1 items-center gap-12 lg:grid-cols-12">
          <div className="space-y-6 lg:col-span-6">
            <div className="inline-flex items-center gap-2 rounded-full border border-[#D4E0FF] bg-[#EEF3FF] px-3.5 py-1.5 text-xs font-semibold text-[#4169F5]">
              <Sparkles className="h-3.5 w-3.5" />
              AI-Powered Invoicing for Modern Businesses
            </div>

            <h1 className="font-display text-3xl font-extrabold tracking-tight text-[#101C35] sm:text-4xl lg:text-5xl lg:leading-[1.12]">
              Turn Your Work Into Professional Invoices — Just by Describing It.
            </h1>

            <p className="max-w-xl text-base leading-relaxed text-[#68758B] sm:text-lg">
              Describe your work in plain English. Our AI transforms your notes into structured
              invoices while our deterministic financial engine ensures accurate calculations.
            </p>

            <div className="flex flex-wrap items-center gap-3.5 pt-1">
              <Link
                to="/register"
                className="inline-flex items-center gap-2 rounded-lg bg-[#4169F5] px-6 py-3 text-sm font-semibold text-white shadow-sm transition-all hover:bg-[#3156DB] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4169F5] focus-visible:ring-offset-2"
              >
                Start Free
                <ArrowRight className="h-4 w-4" />
              </Link>
              <a
                href="#how-it-works"
                className="inline-flex items-center gap-2 rounded-lg border border-[#E5EAF2] bg-white px-5 py-3 text-sm font-semibold text-[#17243B] transition-colors hover:bg-[#EEF3FF] hover:text-[#4169F5]"
              >
                Explore How It Works
              </a>
            </div>

            <div className="grid grid-cols-2 gap-x-4 gap-y-2 pt-2 text-xs font-medium text-[#68758B] sm:grid-cols-2">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 shrink-0 text-[#16A36A]" />
                <span>USD & EUR support</span>
              </div>
              <div className="flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 shrink-0 text-[#16A36A]" />
                <span>Multi-tenant organizations</span>
              </div>
              <div className="flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 shrink-0 text-[#16A36A]" />
                <span>Role-based access control</span>
              </div>
              <div className="flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 shrink-0 text-[#16A36A]" />
                <span>No credit card required for Starter</span>
              </div>
            </div>
          </div>

          {/* Right Column: Realistic Product Interface Preview */}
          <div className="lg:col-span-6">
            <div className="rounded-xl border border-[#E5EAF2] bg-white shadow-[0_16px_40px_-12px_rgba(16,28,53,0.10)] overflow-hidden">
              {/* Window Top Bar */}
              <div className="flex items-center justify-between border-b border-[#E5EAF2] bg-[#F7F9FD] px-5 py-3">
                <div className="flex items-center gap-2">
                  <span className="h-2.5 w-2.5 rounded-full bg-[#E5EAF2]" />
                  <span className="h-2.5 w-2.5 rounded-full bg-[#E5EAF2]" />
                  <span className="text-xs font-semibold text-[#101C35]">
                    AI Invoice Workspace
                  </span>
                </div>
                <span className="rounded-full bg-[#EEF3FF] px-2.5 py-0.5 text-[11px] font-semibold text-[#4169F5]">
                  Deterministic Engine Active
                </span>
              </div>

              <div className="p-5 sm:p-6 space-y-5">
                {/* Prompt Input Area */}
                <div className="rounded-lg border border-[#E5EAF2] bg-[#F7F9FD] p-4">
                  <div className="mb-1.5 flex items-center justify-between">
                    <span className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-[#4169F5]">
                      <Sparkles className="h-3.5 w-3.5" />
                      Natural-Language Prompt
                    </span>
                    <span className="text-[11px] text-[#68758B]">Net 15 · USD</span>
                  </div>
                  <p className="text-sm leading-relaxed text-[#17243B]">
                    &ldquo;Create an invoice for Sarah Johnson. I completed 20 hours of SEO
                    consulting at $50 per hour and wrote 5 blog articles at $100 each. Apply a{' '}
                    {demoDiscount}% discount
                    {demoTaxRate === '10' ? ' and 10% tax' : ''}. Payment is due in 15 days.&rdquo;
                  </p>
                </div>

                {/* Interactive Controls */}
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-medium text-[#68758B]">
                    Interactive calculation preview:
                  </span>
                  <div className="flex flex-wrap gap-2">
                    {(['5', '10'] as const).map((pct) => (
                      <button
                        key={pct}
                        type="button"
                        onClick={() => setDemoDiscount(pct)}
                        className={`rounded-md px-2.5 py-1 text-xs font-semibold transition-colors cursor-pointer ${
                          demoDiscount === pct
                            ? 'bg-[#4169F5] text-white'
                            : 'bg-[#EEF3FF] text-[#4169F5] hover:bg-[#DCE6FF]'
                        }`}
                      >
                        {pct}% Discount
                      </button>
                    ))}
                    <button
                      type="button"
                      onClick={() => setDemoTaxRate(demoTaxRate === '0' ? '10' : '0')}
                      className={`rounded-md px-2.5 py-1 text-xs font-semibold transition-colors cursor-pointer ${
                        demoTaxRate === '10'
                          ? 'bg-[#101C35] text-white'
                          : 'border border-[#E5EAF2] bg-white text-[#68758B] hover:text-[#17243B]'
                      }`}
                    >
                      {demoTaxRate === '10' ? '10% Tax Applied' : '+ 10% Tax'}
                    </button>
                  </div>
                </div>

                {/* Extracted Invoice Preview */}
                <div className="rounded-lg border border-[#E5EAF2] p-4 space-y-3">
                  <div className="flex items-center justify-between border-b border-[#E5EAF2] pb-3">
                    <div>
                      <p className="text-xs font-medium text-[#68758B]">Bill To</p>
                      <p className="text-sm font-bold text-[#101C35]">Sarah Johnson</p>
                    </div>
                    <div className="text-right">
                      <p className="text-xs font-semibold text-[#101C35]">INV-0042</p>
                      <p className="text-[11px] text-[#68758B]">Due in 15 days</p>
                    </div>
                  </div>

                  <div className="space-y-2 text-sm">
                    <div className="flex justify-between text-[11px] font-semibold uppercase text-[#68758B]">
                      <span>Line Item</span>
                      <span>Amount</span>
                    </div>
                    {demoCalc.items.map((item, idx) => (
                      <div key={idx} className="flex items-center justify-between py-1">
                        <div>
                          <p className="font-medium text-[#17243B]">{item.description}</p>
                          <p className="text-xs text-[#68758B]">
                            {item.quantity} {item.unit} × {formatCurrency(item.unitPrice, 'USD')}
                          </p>
                        </div>
                        <span className="font-semibold tabular-nums text-[#17243B]">
                          {formatCurrency(item.totalAmount, 'USD')}
                        </span>
                      </div>
                    ))}
                  </div>

                  <div className="space-y-1.5 border-t border-[#E5EAF2] pt-3 text-xs text-[#68758B]">
                    <div className="flex justify-between">
                      <span>Subtotal</span>
                      <span className="tabular-nums font-medium text-[#17243B]">
                        {formatCurrency(demoCalc.subtotal, 'USD')}
                      </span>
                    </div>
                    <div className="flex justify-between text-[#16A36A]">
                      <span>Discount ({demoDiscount}%)</span>
                      <span className="tabular-nums font-medium">
                        -{formatCurrency(demoCalc.totalDiscount, 'USD')}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span>Tax ({demoTaxRate}%)</span>
                      <span className="tabular-nums font-medium text-[#17243B]">
                        {formatCurrency(demoCalc.taxTotal, 'USD')}
                      </span>
                    </div>
                    <div className="flex justify-between border-t border-[#E5EAF2] pt-2 text-base font-bold text-[#101C35]">
                      <span>Authoritative Total</span>
                      <span className="tabular-nums">{formatCurrency(demoCalc.total, 'USD')}</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Trust / Value Strip */}
      <section className="border-y border-[#E5EAF2] bg-white">
        <div className="mx-auto grid max-w-7xl grid-cols-1 gap-6 px-4 py-6 sm:grid-cols-2 sm:px-6 lg:grid-cols-4 lg:px-8">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#EEF3FF] text-[#4169F5]">
              <Sparkles className="h-4.5 w-4.5" />
            </div>
            <span className="text-sm font-semibold text-[#17243B]">AI-Powered Invoice Creation</span>
          </div>
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#EEF3FF] text-[#4169F5]">
              <Calculator className="h-4.5 w-4.5" />
            </div>
            <span className="text-sm font-semibold text-[#17243B]">
              Accurate Financial Calculations
            </span>
          </div>
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#EEF3FF] text-[#4169F5]">
              <Lock className="h-4.5 w-4.5" />
            </div>
            <span className="text-sm font-semibold text-[#17243B]">
              Secure Multi-Tenant Architecture
            </span>
          </div>
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#EEF3FF] text-[#4169F5]">
              <Coins className="h-4.5 w-4.5" />
            </div>
            <span className="text-sm font-semibold text-[#17243B]">USD & EUR Support</span>
          </div>
        </div>
      </section>

      {/* Features Section */}
      <section id="features" className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8 lg:py-20">
        <div className="mx-auto mb-12 max-w-2xl text-center">
          <h2 className="font-display text-2xl font-bold tracking-tight text-[#101C35] sm:text-3xl">
            Everything You Need to Manage Invoicing
          </h2>
          <p className="mt-3 text-base text-[#68758B]">
            From natural-language invoice creation to payments and financial reporting, manage your
            complete invoicing workflow in one platform.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
          {features.map((f) => (
            <div
              key={f.title}
              className="flex flex-col rounded-xl border border-[#E5EAF2] bg-white p-6 shadow-xs transition-all duration-150 hover:-translate-y-0.5 hover:shadow-md"
            >
              <div className="mb-4 flex h-11 w-11 items-center justify-center rounded-lg bg-[#EEF3FF] text-[#4169F5]">
                <f.icon className="h-5 w-5" />
              </div>
              <h3 className="text-base font-bold text-[#101C35]">{f.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-[#68758B]">{f.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* How It Works Section */}
      <section id="how-it-works" className="border-y border-[#E5EAF2] bg-white py-16 lg:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="mx-auto mb-12 max-w-2xl text-center">
            <h2 className="font-display text-2xl font-bold tracking-tight text-[#101C35] sm:text-3xl">
              From a Simple Description to a Paid Invoice
            </h2>
            <p className="mt-3 text-base text-[#68758B]">
              A structured, auditable six-step pipeline that keeps financial calculations
              deterministic at every stage.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-6">
            {steps.map((s) => (
              <div
                key={s.num}
                className="relative flex flex-col rounded-xl border border-[#E5EAF2] bg-[#F7F9FD] p-5"
              >
                <span className="inline-flex w-fit rounded-md bg-[#101C35] px-2.5 py-1 text-xs font-bold text-white">
                  {s.num}
                </span>
                <h3 className="mt-3.5 text-sm font-bold text-[#101C35]">{s.title}</h3>
                <p className="mt-1.5 text-xs leading-relaxed text-[#68758B]">{s.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Product Preview Section */}
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8 lg:py-20">
        <div className="mb-10 flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#EEF3FF] px-3 py-1 text-xs font-semibold text-[#4169F5]">
              <Layers className="h-3.5 w-3.5" />
              Sample Data Preview
            </span>
            <h2 className="mt-3 font-display text-2xl font-bold tracking-tight text-[#101C35] sm:text-3xl">
              Real-Time Financial Visibility
            </h2>
            <p className="mt-1.5 text-sm text-[#68758B]">
              Track invoiced totals, collected payments, and overdue balances in one workspace
              (illustrative sample data shown below).
            </p>
          </div>
          <Link
            to="/register"
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#4169F5] hover:underline"
          >
            Open your live workspace
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        <div className="rounded-xl border border-[#E5EAF2] bg-white p-6 shadow-sm space-y-6">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div className="rounded-lg border border-[#E5EAF2] bg-[#F7F9FD] p-4">
              <p className="text-xs font-medium text-[#68758B]">Total Invoiced (USD Sample)</p>
              <p className="mt-1.5 text-2xl font-bold tabular-nums text-[#101C35]">$18,450.00</p>
            </div>
            <div className="rounded-lg border border-[#E5EAF2] bg-[#F7F9FD] p-4">
              <p className="text-xs font-medium text-[#68758B]">Collected Payments</p>
              <p className="mt-1.5 text-2xl font-bold tabular-nums text-[#16A36A]">$14,200.00</p>
            </div>
            <div className="rounded-lg border border-[#E5EAF2] bg-[#F7F9FD] p-4">
              <p className="text-xs font-medium text-[#68758B]">Outstanding Balance</p>
              <p className="mt-1.5 text-2xl font-bold tabular-nums text-[#4169F5]">$4,250.00</p>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            <div className="rounded-lg border border-[#E5EAF2] p-5 lg:col-span-5">
              <p className="mb-4 text-sm font-bold text-[#101C35]">Monthly Revenue Trend</p>
              <div className="flex h-36 items-end justify-between gap-2 pt-4">
                {[42, 58, 50, 74, 68, 92].map((h, i) => (
                  <div key={i} className="flex flex-1 flex-col items-center gap-1.5">
                    <div
                      className="w-full rounded-t-md bg-[#4169F5]"
                      style={{ height: `${h}%` }}
                    />
                    <span className="text-[11px] text-[#68758B]">
                      {['Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][i]}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            <div className="rounded-lg border border-[#E5EAF2] p-5 lg:col-span-7">
              <p className="mb-3 text-sm font-bold text-[#101C35]">Recent Invoices (Sample)</p>
              <div className="divide-y divide-[#E5EAF2] text-sm">
                {sampleInvoices.map((inv) => (
                  <div key={inv.number} className="flex items-center justify-between py-2.5">
                    <div>
                      <p className="font-semibold text-[#101C35]">{inv.number}</p>
                      <p className="text-xs text-[#68758B]">{inv.client}</p>
                    </div>
                    <div className="flex items-center gap-3">
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                          inv.status === 'PAID'
                            ? 'bg-[#ECFDF5] text-[#16A36A]'
                            : 'bg-[#EEF3FF] text-[#4169F5]'
                        }`}
                      >
                        {inv.status}
                      </span>
                      <span className="font-semibold tabular-nums text-[#17243B]">
                        {inv.amount}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Pricing Section */}
      <section id="pricing" className="border-t border-[#E5EAF2] bg-white py-16 lg:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="mx-auto mb-12 max-w-2xl text-center">
            <h2 className="font-display text-2xl font-bold tracking-tight text-[#101C35] sm:text-3xl">
              Simple, Transparent Pricing
            </h2>
            <p className="mt-3 text-base text-[#68758B]">
              Start free and choose a plan as your business grows.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-4">
            {plans.map((p) => (
              <div
                key={p.name}
                className={`flex flex-col justify-between rounded-xl border bg-white p-6 transition-all duration-150 hover:shadow-md ${
                  p.popular
                    ? 'border-[#4169F5] ring-2 ring-[#4169F5]/20 shadow-sm'
                    : 'border-[#E5EAF2]'
                }`}
              >
                <div className="flex flex-1 flex-col">
                  <div className="flex items-center justify-between">
                    <h3 className="text-lg font-bold text-[#101C35]">{p.name}</h3>
                    {p.popular && (
                      <span className="rounded-full bg-[#EEF3FF] px-2.5 py-0.5 text-xs font-semibold text-[#4169F5]">
                        Recommended
                      </span>
                    )}
                  </div>
                  <div className="mt-3 flex items-baseline gap-1">
                    <span className="font-display text-3xl font-extrabold text-[#101C35]">
                      {p.price}
                    </span>
                    {p.period && <span className="text-sm text-[#68758B]">{p.period}</span>}
                  </div>
                  <p className="mt-1.5 min-h-[32px] text-xs text-[#68758B]">{p.desc}</p>

                  <ul className="mt-6 flex-1 space-y-2.5 text-sm text-[#17243B]">
                    {p.features.map((feat) => (
                      <li key={feat} className="flex items-start gap-2">
                        <Check className="mt-0.5 h-4 w-4 shrink-0 text-[#16A36A]" />
                        <span className="text-xs leading-relaxed text-[#68758B]">{feat}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <Link
                  to={p.to}
                  className={`mt-8 block w-full rounded-lg px-4 py-2.5 text-center text-sm font-semibold transition-colors ${
                    p.popular
                      ? 'bg-[#4169F5] text-white hover:bg-[#3156DB]'
                      : 'border border-[#E5EAF2] bg-white text-[#17243B] hover:bg-[#F7F9FD]'
                  }`}
                >
                  {p.cta}
                </Link>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Final CTA Section */}
      <section className="bg-[#101C35] py-16 text-white">
        <div className="mx-auto max-w-4xl px-4 text-center sm:px-6 lg:px-8">
          <h2 className="font-display text-2xl font-bold tracking-tight sm:text-3xl">
            Ready to Make Invoicing Effortless?
          </h2>
          <p className="mt-3 text-base text-white/75">
            Spend less time creating invoices and more time growing your business.
          </p>
          <div className="mt-8 flex flex-wrap justify-center gap-3.5">
            <Link
              to="/register"
              className="inline-flex items-center gap-2 rounded-lg bg-[#4169F5] px-6 py-3 text-sm font-semibold text-white transition-colors hover:bg-[#3156DB]"
            >
              Get Started Free
              <Send className="h-4 w-4" />
            </Link>
            <Link
              to="/login"
              className="inline-flex items-center gap-2 rounded-lg border border-white/20 bg-white/5 px-6 py-3 text-sm font-semibold text-white transition-colors hover:bg-white/10"
            >
              Sign In
            </Link>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-[#E5EAF2] bg-white">
        <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 gap-8 md:grid-cols-4">
            <div className="md:col-span-2">
              <div className="flex items-center gap-2.5">
                <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#101C35] text-white">
                  <Sparkles className="h-4 w-4 text-[#4169F5]" />
                </div>
                <span className="font-display text-base font-bold text-[#101C35]">
                  PromptToInvoice
                </span>
              </div>
              <p className="mt-3 max-w-sm text-xs leading-relaxed text-[#68758B]">
                AI-powered invoicing for modern small businesses, consultants, and agencies.
                Deterministic financial calculations with multi-tenant security.
              </p>
            </div>

            <div>
              <h3 className="text-xs font-bold uppercase tracking-wider text-[#101C35]">Product</h3>
              <ul className="mt-3 space-y-2 text-xs text-[#68758B]">
                <li>
                  <a href="#features" className="hover:text-[#17243B]">
                    Features
                  </a>
                </li>
                <li>
                  <a href="#how-it-works" className="hover:text-[#17243B]">
                    How It Works
                  </a>
                </li>
                <li>
                  <a href="#pricing" className="hover:text-[#17243B]">
                    Pricing
                  </a>
                </li>
                <li>
                  <Link to="/login" className="hover:text-[#17243B]">
                    Sign In
                  </Link>
                </li>
                <li>
                  <Link to="/register" className="hover:text-[#17243B]">
                    Get Started
                  </Link>
                </li>
              </ul>
            </div>

            <div>
              <h3 className="text-xs font-bold uppercase tracking-wider text-[#101C35]">Legal</h3>
              <ul className="mt-3 space-y-2 text-xs text-[#68758B]">
                <li>
                  <button
                    type="button"
                    onClick={() => setLegalModal('privacy')}
                    className="hover:text-[#17243B] cursor-pointer"
                  >
                    Privacy Policy
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => setLegalModal('terms')}
                    className="hover:text-[#17243B] cursor-pointer"
                  >
                    Terms of Service
                  </button>
                </li>
                <li>
                  <Link to="/admin/login" className="hover:text-[#17243B]">
                    Super Admin Portal
                  </Link>
                </li>
              </ul>
            </div>
          </div>

          <div className="mt-10 flex flex-col items-center justify-between gap-2 border-t border-[#E5EAF2] pt-6 text-xs text-[#68758B] sm:flex-row">
            <span>© {new Date().getFullYear()} PromptToInvoice. All rights reserved.</span>
            <span className="flex items-center gap-1.5">
              <ShieldCheck className="h-3.5 w-3.5 text-[#16A36A]" />
              Enterprise Multi-Tenant SaaS
            </span>
          </div>
        </div>
      </footer>

      <Modal
        open={legalModal !== null}
        onClose={() => setLegalModal(null)}
        title={legalModal === 'privacy' ? 'Privacy Policy Summary' : 'Terms of Service Summary'}
      >
        <p className="text-sm leading-relaxed text-[#687586]">
          {legalModal === 'privacy'
            ? 'PromptToInvoice isolates organization data per tenant, hashes passwords with bcrypt, and never exposes API keys to client browsers.'
            : 'Use of PromptToInvoice is governed by your workspace subscription tier (Starter, Professional, Business, or Enterprise).'}
        </p>
      </Modal>
    </div>
  );
}
