import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const changes = new Map();

const read = file =>
  fs.readFileSync(path.join(root, file), 'utf8')
    .replace(/\r\n/g, '\n');

function add(file, content) {
  const target = path.join(root, file);
  content = content.trim() + '\n';

  if (fs.existsSync(target)) {
    if (read(file).trim() === content.trim()) return;
    throw new Error('Different file already exists: ' + file);
  }

  changes.set(file, content);
}

function patch(file, before, after, count = 1) {
  let source = changes.get(file) ?? read(file);

  if (source.split(after).length - 1 === count) return;

  if (source.split(before).length - 1 !== count) {
    throw new Error('Source mismatch: ' + file + '\n' + before);
  }

  changes.set(file, source.split(before).join(after));
}

if (
  !fs.existsSync('package.json') ||
  JSON.parse(read('package.json')).name !== 'raisuls-marketing-platform'
) {
  throw new Error('Run this command from your Raisul project root.');
}

/* =========================================
   CALCULATOR LOGIC
========================================= */

add('lib/marketing-calculator.ts', String.raw`
export const calculatorKinds = ['roas', 'roi'] as const;

export type CalculatorKind = typeof calculatorKinds[number];

export function isCalculatorKind(value: string): value is CalculatorKind {
  return (calculatorKinds as readonly string[]).includes(value);
}

export const calculatorPath = (kind: CalculatorKind) =>
  '/marketing-calculator/' + kind;

export const calculatorInfo = {
  roas: {
    title: 'ROAS Calculator',
    full: 'Return on Ad Spend',
    description: 'Measure your advertising performance and discover how much revenue your ad spend generates.'
  },
  roi: {
    title: 'ROI Calculator',
    full: 'Return on Investment',
    description: 'Understand your actual profitability and measure the return on your marketing investment.'
  }
};

export function parseAmount(raw: string): number | null {
  if (!/^\d*(?:\.\d{0,2})?$/.test(raw) || !/\d/.test(raw)) {
    return null;
  }

  const value = Number(raw);

  return Number.isFinite(value) && value >= 0 && value <= 1e12
    ? value
    : null;
}

export function calculateRoas(revenue: number, spend: number) {
  if (
    !Number.isFinite(revenue) || revenue < 0 ||
    !Number.isFinite(spend) || spend <= 0
  ) return null;

  return {
    roas: revenue / spend,
    percentage: revenue / spend * 100,
    afterAds: revenue - spend,
    spendShare: revenue > 0 ? spend / revenue * 100 : null
  };
}

export function calculateRoi(revenue: number, investment: number) {
  if (
    !Number.isFinite(revenue) || revenue < 0 ||
    !Number.isFinite(investment) || investment <= 0
  ) return null;

  const profit = revenue - investment;

  return {
    roi: profit / investment * 100,
    profit,
    investment,
    margin: revenue > 0 ? profit / revenue * 100 : null
  };
}
`);

/* =========================================
   DESKTOP AND MOBILE NAVIGATION
========================================= */

add('app/marketing-calculator-menu.tsx', String.raw`
'use client';

import { useEffect, useRef } from 'react';
import { usePathname } from 'next/navigation';
import { Calculator, ChevronRight } from 'lucide-react';

import {
  calculatorKinds,
  calculatorPath
} from '../lib/marketing-calculator';

export function MarketingCalculatorMenu({
  className = '',
  bottom = false
}: {
  className?: string;
  bottom?: boolean;
}) {
  const menu = useRef<HTMLDetailsElement>(null);
  const hovered = useRef(false);
  const pathname = usePathname() ?? '';

  const active = calculatorKinds.some(
    kind => pathname === calculatorPath(kind)
  );

  useEffect(() => {
    if (menu.current) menu.current.open = false;
    hovered.current = false;
  }, [pathname]);

  useEffect(() => {
    const close = (event: Event) => {
      if (
        menu.current?.open &&
        event.target instanceof Node &&
        !menu.current.contains(event.target)
      ) {
        menu.current.open = false;
        hovered.current = false;
      }
    };

    const escape = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && menu.current?.open) {
        menu.current.open = false;
        hovered.current = false;
        menu.current.querySelector('summary')?.focus();
      }
    };

    document.addEventListener('pointerdown', close);
    document.addEventListener('focusin', close);
    document.addEventListener('keydown', escape);

    return () => {
      document.removeEventListener('pointerdown', close);
      document.removeEventListener('focusin', close);
      document.removeEventListener('keydown', escape);
    };
  }, []);

  return (
    <details
      ref={menu}
      className={
        bottom
          ? 'rml-mobile-services rml-calculator-menu rml-calculator-menu-bottom'
          : 'rml-service-nav rml-calculator-menu'
      }
      onPointerEnter={event => {
        if (
          !bottom &&
          event.pointerType === 'mouse' &&
          matchMedia('(hover: hover) and (min-width: 951px)').matches &&
          !event.currentTarget.open
        ) {
          event.currentTarget.open = true;
          hovered.current = true;
        }
      }}
      onPointerLeave={event => {
        if (
          !bottom &&
          event.pointerType === 'mouse' &&
          !event.currentTarget.contains(document.activeElement)
        ) {
          event.currentTarget.open = false;
          hovered.current = false;
        }
      }}
    >
      <summary
        aria-label="Marketing Calculator"
        className={
          bottom
            ? 'rml-mobile-service-trigger'
            : className + (active ? ' active' : '')
        }
        data-active={active ? '' : undefined}
        onClick={event => {
          if (hovered.current && menu.current?.open) {
            event.preventDefault();
          }
          hovered.current = false;
        }}
      >
        {bottom && <Calculator size={20} strokeWidth={1.8}/>}
        {bottom
          ? <span className="rml-calc-mobile-label">Calculator</span>
          : 'Marketing Calculator'
        }

        <span className={
          bottom
            ? 'rml-mobile-service-chevron'
            : 'rml-service-chevron'
        } aria-hidden="true"/>
      </summary>

      <ul
        className={bottom ? 'rml-mobile-service-list' : undefined}
        aria-label="Marketing Calculator pages"
      >
        {calculatorKinds.map(kind => (
          <li key={kind}>
            <a
              href={calculatorPath(kind)}
              aria-current={
                pathname === calculatorPath(kind)
                  ? 'page'
                  : undefined
              }
              onClick={() => {
                if (menu.current) menu.current.open = false;
              }}
            >
              <span>{kind.toUpperCase()}</span>
              {bottom && <ChevronRight size={16}/>}
            </a>
          </li>
        ))}
      </ul>
    </details>
  );
}
`);

/* =========================================
   INTERACTIVE CALCULATOR COMPONENT
========================================= */

add('app/marketing-calculator/calculator.tsx', String.raw`
'use client';

import { useState } from 'react';
import {
  Calculator,
  Copy,
  RotateCcw,
  TrendingUp,
  TrendingDown,
  ShieldCheck,
  ArrowUpRight
} from 'lucide-react';

import {
  calculateRoas,
  calculateRoi,
  parseAmount,
  type CalculatorKind
} from '../../lib/marketing-calculator';

const initial = {
  revenue: '',
  spend: '',
  investment: '',
  product: '',
  other: ''
};

type Field = keyof typeof initial;

const currencies = ['BDT', 'USD', 'EUR', 'GBP', 'INR'];

export function MarketingCalculator({
  kind
}: {
  kind: CalculatorKind
}) {
  const isRoas = kind === 'roas';

  const [currency, setCurrency] = useState('BDT');
  const [values, setValues] = useState(initial);
  const [mode, setMode] = useState<'total' | 'breakdown'>('total');
  const [message, setMessage] = useState('');

  const revenue = parseAmount(values.revenue);
  const spend = parseAmount(values.spend);

  const product = values.product === ''
    ? 0
    : parseAmount(values.product);

  const other = values.other === ''
    ? 0
    : parseAmount(values.other);

  const investment = mode === 'total'
    ? parseAmount(values.investment)
    : spend === null || product === null || other === null
      ? null
      : Math.round((spend + product + other) * 100) / 100;

  const base = isRoas ? spend : investment;

  const roas = isRoas && revenue !== null && spend !== null
    ? calculateRoas(revenue, spend)
    : null;

  const roi = !isRoas && revenue !== null && investment !== null
    ? calculateRoi(revenue, investment)
    : null;

  const valid = roas !== null || roi !== null;

  const money = (value: number) =>
    new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency,
      maximumFractionDigits: 2
    }).format(value);

  const number = (value: number) =>
    value.toLocaleString('en-US', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2
    });

  const result = roas
    ? number(roas.roas) + 'x'
    : roi
      ? number(roi.roi) + '%'
      : '\u2014';

  const delta = roas?.afterAds ?? roi?.profit ?? 0;

  const metrics = isRoas
    ? [
      {
        label: 'ROAS Percentage',
        value: roas ? number(roas.percentage) + '%' : '\u2014',
        help: 'Revenue as a percentage of ad spend'
      },
      {
        label: 'Revenue After Ad Spend',
        value: roas ? money(roas.afterAds) : '\u2014',
        help: 'Before other costs; not net profit'
      },
      {
        label: 'Ad Spend Share',
        value: roas?.spendShare != null
          ? number(roas.spendShare) + '%'
          : '\u2014',
        help: 'Ad spend as a percentage of revenue'
      }
    ]
    : [
      {
        label: 'Net Profit / Loss',
        value: roi ? money(roi.profit) : '\u2014',
        help: 'Revenue minus all entered costs'
      },
      {
        label: 'Total Investment',
        value: investment !== null
          ? money(investment)
          : '\u2014',
        help: 'Combined investment cost'
      },
      {
        label: 'Profit Margin',
        value: roi?.margin != null
          ? number(roi.margin) + '%'
          : '\u2014',
        help: 'Profit as a percentage of revenue'
      }
    ];

  const status = !valid
    ? base === 0
      ? 'Ad spend or investment must be greater than zero.'
      : 'Enter your campaign details to see live results.'
    : isRoas
      ? delta > 0
        ? 'Revenue exceeds ad spend. Use ROI to check actual profitability.'
        : delta < 0
          ? 'Revenue is below your ad spend, before other expenses.'
          : 'Revenue equals ad spend, before other expenses.'
      : delta > 0
        ? 'Positive return based on the entered costs.'
        : delta < 0
          ? 'Negative return based on the entered costs.'
          : 'Your investment is at break-even.';

  const field = (
    name: Field,
    label: string,
    help: string,
    optional = false
  ) => {
    const invalid =
      values[name] !== '' &&
      parseAmount(values[name]) === null;

    return (
      <div className="rml-calc-field">
        <label htmlFor={'calc-' + name}>
          {label}
          {optional && <small>Optional</small>}
        </label>

        <div
          className="rml-calc-input"
          data-invalid={invalid ? '' : undefined}
        >
          <span>{currency}</span>

          <input
            id={'calc-' + name}
            type="text"
            inputMode="decimal"
            autoComplete="off"
            maxLength={18}
            placeholder="0.00"
            value={values[name]}
            aria-invalid={invalid}
            aria-describedby={'calc-help-' + name}
            onChange={event => {
              setValues(previous => ({
                ...previous,
                [name]: event.target.value
              }));
              setMessage('');
            }}
          />
        </div>

        <p id={'calc-help-' + name}>
          {invalid
            ? 'Enter a valid non-negative amount with up to two decimal places.'
            : help}
        </p>
      </div>
    );
  };

  const example = () => {
    setValues({
      revenue: '50000',
      spend: '10000',
      investment: '35000',
      product: '20000',
      other: '5000'
    });
    setMessage('');
  };

  const reset = () => {
    setValues(initial);
    setMessage('');
  };

  const copy = async () => {
    if (!valid || revenue === null || base === null) return;

    const report = [
      kind.toUpperCase() + ' Calculator',
      "Raisul's Marketing Lab",
      'Currency: ' + currency,
      'Revenue: ' + money(revenue),
      (isRoas ? 'Ad Spend: ' : 'Investment: ') + money(base),
      kind.toUpperCase() + ': ' + result,
      ...metrics.map(item => item.label + ': ' + item.value)
    ].join('\n');

    try {
      await navigator.clipboard.writeText(report);
      setMessage('Results copied successfully.');
    } catch {
      setMessage('Clipboard unavailable. Please copy the results manually.');
    }
  };

  const maximum = Math.max(revenue ?? 0, base ?? 0, 1);

  return (
    <div className="rml-calc-workspace">

      <section className="rml-calc-card">

        <div className="rml-calc-card-head">
          <div>
            <span className="rml-calc-step">01 / INPUTS</span>
            <h2>Campaign Details</h2>
          </div>

          <div className="rml-calc-currency">
            <label htmlFor="calc-currency">Currency</label>
            <select
              id="calc-currency"
              value={currency}
              onChange={event => {
                setCurrency(event.target.value);
                setMessage('');
              }}
            >
              {currencies.map(code => (
                <option key={code}>{code}</option>
              ))}
            </select>
          </div>
        </div>

        <p className="rml-calc-helper">
          Use the same currency and reporting period for all amounts.
          Currency selection does not convert exchange rates.
        </p>

        <div className="rml-calc-fields">
          {field(
            'revenue',
            'Total Revenue',
            'Campaign revenue after discounts and refunds.'
          )}

          {isRoas ? field(
            'spend',
            'Total Ad Spend',
            'Total amount spent on advertising.'
          ) : (
            <>
              <div className="rml-calc-mode">
                <button
                  type="button"
                  aria-pressed={mode === 'total'}
                  onClick={() => {
                    setMode('total');
                    setMessage('');
                  }}
                >
                  Total Investment
                </button>

                <button
                  type="button"
                  aria-pressed={mode === 'breakdown'}
                  onClick={() => {
                    setMode('breakdown');
                    setMessage('');
                  }}
                >
                  Cost Breakdown
                </button>
              </div>

              {mode === 'total'
                ? field(
                  'investment',
                  'Total Investment',
                  'Include advertising, product, fees and other costs.'
                )
                : (
                  <>
                    {field('spend', 'Advertising Cost', 'Enter 0 if none.')}
                    {field('product', 'Product & Fulfillment Cost', 'Product and delivery expenses.', true)}
                    {field('other', 'Other Expenses', 'Agency fees, payment fees and other costs.', true)}
                  </>
                )}
            </>
          )}
        </div>

        <div className="rml-calc-actions">
          <button
            type="button"
            className="rml-calc-button"
            onClick={example}
          >
            <Calculator size={16}/> Try Example
          </button>

          <button
            type="button"
            className="rml-calc-button"
            onClick={reset}
          >
            <RotateCcw size={16}/> Reset
          </button>
        </div>

        <p className="rml-calc-privacy">
          <ShieldCheck size={17}/>
          Your calculator inputs stay in your browser.
        </p>
      </section>

      <section className="rml-calc-card rml-calc-results">

        <div className="rml-calc-card-head">
          <div>
            <span className="rml-calc-step">02 / LIVE RESULTS</span>
            <h2>Your Performance</h2>
          </div>

          <span className="rml-calc-live">
            <i/> Live
          </span>
        </div>

        <div className="rml-calc-primary">
          <span>
            {isRoas
              ? 'Return on Ad Spend'
              : 'Return on Investment'}
          </span>

          <output aria-live="polite" aria-atomic="true">
            {result}
          </output>

          <small>
            {isRoas
              ? 'Revenue generated per unit of ad spend'
              : 'Net return as a percentage of investment'}
          </small>

          <ArrowUpRight size={24} aria-hidden="true"/>
        </div>

        <div className="rml-calc-metrics">
          {metrics.map(item => (
            <div className="rml-calc-metric" key={item.label}>
              <span>{item.label}</span>
              <strong>{item.value}</strong>
              <small>{item.help}</small>
            </div>
          ))}
        </div>

        {valid && revenue !== null && base !== null && (
          <div className="rml-calc-bars">
            {[
              { label: 'Revenue', value: revenue },
              { label: isRoas ? 'Ad Spend' : 'Investment', value: base }
            ].map((item, index) => (
              <div className="rml-calc-bar" key={item.label}>
                <div>
                  <span>{item.label}</span>
                  <strong>{money(item.value)}</strong>
                </div>

                <span className="rml-calc-track">
                  <span
                    data-type={index === 0 ? 'revenue' : 'cost'}
                    style={{ width: item.value / maximum * 100 + '%' }}
                  />
                </span>
              </div>
            ))}
          </div>
        )}

        <div
          className="rml-calc-insight"
          data-negative={valid && delta < 0 ? '' : undefined}
        >
          {delta < 0
            ? <TrendingDown size={19}/>
            : <TrendingUp size={19}/>}
          <span>{status}</span>
        </div>

        <button
          type="button"
          className="rml-calc-button rml-calc-copy"
          disabled={!valid}
          onClick={copy}
        >
          <Copy size={16}/> Copy Results
        </button>

        <p className="rml-calc-message" role="status">
          {message}
        </p>
      </section>
    </div>
  );
}
`);

/* =========================================
   MARKETING CALCULATOR ROOT PAGE
========================================= */

add('app/marketing-calculator/page.tsx', String.raw`
import { redirect } from 'next/navigation';

export default function Page() {
  redirect('/marketing-calculator/roas');
}
`);

/* =========================================
   ROAS AND ROI PAGE ROUTES
========================================= */

add('app/marketing-calculator/[kind]/page.tsx', String.raw`
import type { Metadata, Viewport } from 'next';
import { notFound } from 'next/navigation';
import { ArrowRight, Calculator } from 'lucide-react';

import { publicSite, siteOrigin } from '../../../lib/server-api';
import { palettesFor } from '../../../lib/site';

import {
  calculatorInfo,
  calculatorKinds,
  calculatorPath,
  isCalculatorKind
} from '../../../lib/marketing-calculator';

import { SiteView } from '../../site-view';
import { PageBackdrop } from '../../detail-page';
import { MarketingCalculator } from '../calculator';

import '../../service.css';
import '../marketing-calculator.css';

export const dynamic = 'force-dynamic';

type Props = {
  params: Promise<{ kind: string }>;
};

async function data(params: Props['params']) {
  const { kind } = await params;

  if (!isCalculatorKind(kind)) notFound();

  return {
    kind,
    site: await publicSite()
  };
}

export async function generateMetadata({
  params
}: Props): Promise<Metadata> {
  const { kind, site } = await data(params);
  const info = calculatorInfo[kind];

  const title = info.title + " | Raisul's Marketing Lab";
  const canonical = new URL(
    calculatorPath(kind),
    siteOrigin()
  ).href;

  return {
    title,
    description: info.description,
    alternates: { canonical },
    robots: {
      index: site.seo.index,
      follow: site.seo.index
    },
    icons: {
      icon: site.seo.favicon ||
        site.fields['shared.logo'] ||
        '/assets/images/logo.png'
    },
    openGraph: {
      type: 'website',
      title,
      description: info.description,
      url: canonical
    }
  };
}

export async function generateViewport(): Promise<Viewport> {
  const { appearance } = await publicSite();

  return {
    themeColor: palettesFor(appearance)
      [appearance.theme]
      .modes[appearance.mode].colors.canvas
  };
}

export default async function Page({ params }: Props) {
  const { kind, site } = await data(params);

  const info = calculatorInfo[kind];
  const isRoas = kind === 'roas';

  return (
    <SiteView site={site} calculatorPage={kind}>
      <main
        id="marketing-calculator-main"
        className="rml-calculator rml-page-surface rml-page-surface-fade"
        tabIndex={-1}
      >
        <PageBackdrop/>

        <div className="rml-page-container">

          <header className="rml-calc-hero">
            <span className="rml-page-kicker">
              <Calculator size={14}/> Marketing Calculator
            </span>

            <h1 className="rml-page-title">
              {info.title}
            </h1>

            <p className="rml-page-lede">
              {info.description}
            </p>
          </header>

          <nav
            className="rml-calc-tabs"
            aria-label="Choose calculator"
          >
            {calculatorKinds.map(item => (
              <a
                key={item}
                href={calculatorPath(item)}
                aria-current={item === kind ? 'page' : undefined}
              >
                <span>{item.toUpperCase()}</span>
                <small>{calculatorInfo[item].full}</small>
              </a>
            ))}
          </nav>

          <MarketingCalculator key={kind} kind={kind}/>

          <section className="rml-calc-explain rml-page-enter">
            <div>
              <span className="rml-calc-step">THE FORMULA</span>

              <h2>
                How to calculate {kind.toUpperCase()}?
              </h2>

              <div className="rml-calc-formula">
                {isRoas
                  ? 'ROAS = Revenue / Ad Spend'
                  : 'ROI (%) = (Revenue - Investment) / Investment x 100'}
              </div>

              <p>
                {isRoas
                  ? 'For example, BDT 50,000 revenue with BDT 10,000 ad spend gives you a ROAS of 5.00x.'
                  : 'For example, BDT 50,000 revenue with BDT 35,000 investment gives you a profit of BDT 15,000 and an ROI of 42.86%.'}
              </p>
            </div>

            <div>
              <h2>
                {isRoas
                  ? 'Does high ROAS mean profit?'
                  : 'What is a good ROI?'}
              </h2>

              <p>
                {isRoas
                  ? 'Not necessarily. Product costs, fulfillment, fees and other expenses can make a campaign unprofitable even with a high ROAS.'
                  : 'A positive ROI means your revenue exceeds your entered investment. A suitable target depends on your business and reporting period.'}
              </p>

              <a
                className="rml-calc-text-link"
                href={calculatorPath(isRoas ? 'roi' : 'roas')}
              >
                Try the {isRoas ? 'ROI' : 'ROAS'} Calculator
                <ArrowRight size={16}/>
              </a>
            </div>
          </section>

          <section className="rml-calc-cta rml-page-enter">
            <div>
              <h2>Turn better insights into better growth.</h2>
              <p>Need help improving your marketing performance?</p>
            </div>

            <a
              href="/contact"
              className="rml-calc-button rml-calc-copy"
            >
              Book a Free Consultation
              <ArrowRight size={17}/>
            </a>
          </section>
        </div>
      </main>
    </SiteView>
  );
}
`);

/* =========================================
   EXISTING WEBSITE DESIGN SYSTEM
========================================= */

add('app/marketing-calculator/marketing-calculator.css', String.raw`
.rml-calculator {
  padding: clamp(126px,10vw,164px) 0 clamp(64px,8vw,112px);
  color: rgb(var(--ink-rgb));
}

.rml-calc-hero {
  max-width: 760px;
  margin: 0 auto 30px;
  text-align: center;
}

.rml-calc-hero .rml-page-kicker {
  display: inline-flex;
  align-items: center;
  gap: 7px;
}

.rml-calc-hero .rml-page-title {
  margin-bottom: 12px;
}

.rml-calc-hero .rml-page-lede {
  max-width: 62ch;
  margin-inline: auto;
}

.rml-calc-tabs {
  display: grid;
  grid-template-columns: repeat(2,minmax(0,1fr));
  gap: 6px;
  width: min(100%,520px);
  padding: 5px;
  margin: 0 auto 24px;
  border: 1px solid rgb(var(--line-rgb));
  border-radius: var(--compact-card-radius,16px);
  background: rgb(var(--surface-rgb));
}

.rml-calc-tabs a {
  display: grid;
  gap: 3px;
  min-height: 58px;
  place-content: center;
  text-align: center;
  border-radius: 12px;
  color: rgb(var(--body-rgb));
}

.rml-calc-tabs a span {
  font-size: 15px;
  font-weight: 800;
  color: rgb(var(--ink-rgb));
}

.rml-calc-tabs a small {
  font-size: 11px;
}

.rml-calc-tabs a:is(:hover,[aria-current]) {
  background: rgb(var(--tint-rgb));
}

.rml-calc-tabs a[aria-current] {
  box-shadow: inset 0 0 0 1px rgb(var(--brand-rgb)/.3);
  color: rgb(var(--brand-rgb));
}

.rml-calc-tabs a[aria-current] span {
  color: rgb(var(--brand-rgb));
}

.rml-calc-workspace {
  display: grid;
  grid-template-columns: repeat(2,minmax(0,1fr));
  gap: clamp(14px,2vw,24px);
  align-items: start;
}

.rml-calc-card {
  min-width: 0;
  padding: clamp(18px,3vw,34px);
  border: 1px solid rgb(var(--line-rgb));
  border-radius: var(--card-radius,24px);
  background: rgb(var(--surface-rgb));
  box-shadow: 0 18px 46px -30px rgb(var(--shadow-rgb)/.32);
}

.rml-calc-card-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 18px;
}

.rml-calc-step {
  display: block;
  font-size: 11px;
  font-weight: 800;
  letter-spacing: .12em;
  color: rgb(var(--brand-rgb));
}

.rml-calculator h2 {
  margin-top: 5px;
  font-family: var(--heading-font,"Manrope Variable",sans-serif);
  font-size: clamp(19px,2vw,26px);
  font-weight: var(--heading-weight,800);
  line-height: 1.22;
  letter-spacing: -.035em;
}

.rml-calc-currency {
  display: grid;
  gap: 4px;
  font-size: 11px;
  font-weight: 700;
}

.rml-calc-currency select {
  min-height: 40px;
  padding: 6px 10px;
  border: 1px solid rgb(var(--line-rgb));
  border-radius: 9px;
  background: rgb(var(--paper-rgb));
  color: rgb(var(--ink-rgb));
  font: inherit;
  font-size: 13px;
}

.rml-calc-helper {
  margin-bottom: 20px;
  font-size: 13px;
  line-height: 1.6;
  color: rgb(var(--body-rgb));
}

.rml-calc-fields {
  display: grid;
  gap: 17px;
}

.rml-calc-field {
  min-width: 0;
}

.rml-calc-field label {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 6px;
  margin-bottom: 7px;
  font-size: 14px;
  font-weight: 750;
}

.rml-calc-field label small {
  color: rgb(var(--muted-rgb));
  font-size: 11px;
  font-weight: 500;
}

.rml-calc-input {
  display: flex;
  align-items: center;
  min-height: 54px;
  border: 1px solid rgb(var(--line-rgb));
  border-radius: 12px;
  background: rgb(var(--paper-rgb));
  overflow: hidden;
}

.rml-calc-input:focus-within {
  border-color: rgb(var(--brand-rgb));
  box-shadow: 0 0 0 3px rgb(var(--brand-rgb)/.12);
}

.rml-calc-input[data-invalid] {
  border-color: #e05b62;
}

.rml-calc-input > span {
  padding-inline: 13px;
  border-right: 1px solid rgb(var(--line-rgb));
  color: rgb(var(--muted-rgb));
  font-size: 12px;
  font-weight: 800;
}

.rml-calc-input input {
  width: 100%;
  min-width: 0;
  padding: 13px;
  border: 0;
  background: transparent;
  color: rgb(var(--ink-rgb));
  font: inherit;
  font-size: 17px;
  font-weight: 650;
  font-variant-numeric: tabular-nums;
  outline: none;
}

.rml-calc-field p,
.rml-calc-message,
.rml-calc-privacy {
  margin-top: 6px;
  font-size: 12px;
  line-height: 1.5;
  color: rgb(var(--body-rgb));
}

.rml-calc-mode {
  display: grid;
  grid-template-columns: repeat(2,minmax(0,1fr));
  gap: 5px;
  padding: 4px;
  border: 1px solid rgb(var(--line-rgb));
  border-radius: 10px;
  background: rgb(var(--paper-rgb));
}

.rml-calc-mode button {
  min-height: 42px;
  padding: 6px;
  border-radius: 7px;
  color: rgb(var(--body-rgb));
  font-size: 12px;
  font-weight: 700;
  cursor: pointer;
}

.rml-calc-mode button[aria-pressed=true] {
  color: rgb(var(--brand-rgb));
  background: rgb(var(--tint-rgb));
  box-shadow: inset 0 0 0 1px rgb(var(--brand-rgb)/.2);
}

.rml-calc-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-top: 22px;
}

.rml-calc-button {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  min-height: 44px;
  padding: 10px 16px;
  border: 1px solid rgb(var(--line-rgb));
  border-radius: 11px;
  background: rgb(var(--surface-raised-rgb));
  color: rgb(var(--ink-rgb));
  font-size: 13px;
  font-weight: 750;
  text-decoration: none;
  cursor: pointer;
}

.rml-calc-button:hover:not(:disabled) {
  border-color: rgb(var(--brand-rgb));
}

.rml-calc-button:disabled {
  opacity: .5;
  cursor: not-allowed;
}

.rml-calc-privacy {
  display: flex;
  align-items: flex-start;
  gap: 7px;
  margin-top: 18px;
}

.rml-calc-privacy svg {
  flex-shrink: 0;
  color: rgb(var(--brand-rgb));
}

.rml-calc-live {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 6px 9px;
  border: 1px solid rgb(var(--line-rgb));
  border-radius: 999px;
  font-size: 11px;
  font-weight: 750;
}

.rml-calc-live i {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: rgb(var(--growth-rgb));
}

.rml-calc-primary {
  position: relative;
  display: grid;
  gap: 8px;
  padding: clamp(17px,2.5vw,27px);
  border: 1px solid rgb(var(--brand-rgb)/.24);
  border-radius: var(--compact-card-radius,16px);
  background: linear-gradient(
    135deg,
    rgb(var(--tint-rgb)),
    rgb(var(--surface-raised-rgb))
  );
}

.rml-calc-primary > span {
  padding-right: 24px;
  font-size: 13px;
  font-weight: 750;
}

.rml-calc-primary output {
  color: rgb(var(--brand-rgb));
  font-family: var(--heading-font,"Manrope Variable",sans-serif);
  font-size: clamp(36px,5vw,58px);
  font-weight: 800;
  letter-spacing: -.05em;
  line-height: 1.1;
  font-variant-numeric: tabular-nums;
  overflow-wrap: anywhere;
}

.rml-calc-primary > small {
  color: rgb(var(--body-rgb));
  font-size: 12px;
  line-height: 1.5;
}

.rml-calc-primary > svg {
  position: absolute;
  right: 17px;
  top: 17px;
  color: rgb(var(--brand-rgb));
}

.rml-calc-metrics {
  display: grid;
  grid-template-columns: repeat(2,minmax(0,1fr));
  gap: 9px;
  margin-top: 11px;
}

.rml-calc-metric {
  display: grid;
  align-content: start;
  gap: 5px;
  min-width: 0;
  padding: 13px;
  border: 1px solid rgb(var(--line-rgb));
  border-radius: 12px;
  background: rgb(var(--paper-rgb));
}

.rml-calc-metric:last-child {
  grid-column: 1/-1;
}

.rml-calc-metric > span {
  font-size: 12px;
  font-weight: 650;
  color: rgb(var(--body-rgb));
}

.rml-calc-metric strong {
  font-family: var(--heading-font,"Manrope Variable",sans-serif);
  font-size: clamp(18px,2.1vw,24px);
  color: rgb(var(--ink-rgb));
  font-variant-numeric: tabular-nums;
  overflow-wrap: anywhere;
}

.rml-calc-metric small {
  color: rgb(var(--body-rgb));
  font-size: 11px;
  line-height: 1.5;
}

.rml-calc-bars {
  display: grid;
  gap: 12px;
  margin-top: 20px;
}

.rml-calc-bar {
  display: grid;
  gap: 6px;
}

.rml-calc-bar > div {
  display: flex;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 4px;
  font-size: 12px;
}

.rml-calc-track {
  display: block;
  height: 8px;
  overflow: hidden;
  border-radius: 999px;
  background: rgb(var(--line-rgb));
}

.rml-calc-track > span {
  display: block;
  height: 100%;
  border-radius: inherit;
  background: rgb(var(--brand-rgb));
}

.rml-calc-track > span[data-type=cost] {
  background: rgb(var(--muted-rgb));
}

.rml-calc-insight {
  display: flex;
  align-items: flex-start;
  gap: 10px;
  margin-top: 19px;
  padding: 12px;
  border: 1px solid rgb(var(--line-rgb));
  border-radius: 10px;
  font-size: 13px;
  line-height: 1.6;
}

.rml-calc-insight svg {
  flex-shrink: 0;
  color: rgb(var(--brand-rgb));
}

.rml-calc-insight[data-negative] svg {
  color: #e05b62;
}

.rml-calc-copy {
  background: rgb(var(--brand-rgb));
  border-color: rgb(var(--brand-rgb));
  color: rgb(var(--on-brand-rgb));
}

.rml-calc-results > .rml-calc-copy {
  width: 100%;
  margin-top: 15px;
}

.rml-calc-message {
  min-height: 18px;
}

.rml-calc-explain {
  display: grid;
  grid-template-columns: repeat(2,minmax(0,1fr));
  gap: clamp(20px,4vw,46px);
  margin-top: clamp(36px,6vw,72px);
  padding: clamp(20px,3vw,35px);
  border: 1px solid rgb(var(--line-rgb));
  border-radius: var(--card-radius,24px);
  background: rgb(var(--surface-rgb));
}

.rml-calc-explain p,
.rml-calc-cta p {
  margin-top: 10px;
  color: rgb(var(--body-rgb));
  line-height: 1.7;
  font-size: 14px;
}

.rml-calc-formula {
  margin-top: 14px;
  padding: 12px;
  border-radius: 10px;
  background: rgb(var(--tint-rgb));
  color: rgb(var(--brand-rgb));
  font-size: 14px;
  font-weight: 750;
  overflow-wrap: anywhere;
}

.rml-calc-text-link {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  min-height: 44px;
  margin-top: 15px;
  color: rgb(var(--brand-rgb));
  font-size: 14px;
  font-weight: 750;
}

.rml-calc-cta {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 16px;
  margin-top: 20px;
  padding: clamp(20px,3vw,34px);
  border: 1px solid rgb(var(--brand-rgb)/.2);
  border-radius: var(--card-radius,24px);
  background: rgb(var(--tint-rgb));
}

.rml-calculator :is(a,button,select):focus-visible {
  outline: 2px solid rgb(var(--brand-rgb));
  outline-offset: 3px;
}

@media (prefers-reduced-motion:no-preference) {
  .rml-calc-button,
  .rml-calc-input,
  .rml-calc-tabs a {
    transition:
      background-color .2s,
      border-color .2s,
      box-shadow .2s;
  }

  .rml-calc-track > span {
    transition: width .3s cubic-bezier(.22,.75,.25,1);
  }
}

@media (max-width:760px) {
  .rml-calc-workspace,
  .rml-calc-explain {
    grid-template-columns: minmax(0,1fr);
  }

  .rml-calculator {
    padding-top: 132px;
  }

  .rml-calc-hero {
    margin-bottom: 23px;
  }

  .rml-calc-cta .rml-calc-button {
    width: 100%;
  }
}

@media (max-width:360px) {
  .rml-calc-card {
    padding: 15px;
  }

  .rml-calc-metrics {
    grid-template-columns: minmax(0,1fr);
  }

  .rml-calc-card-head {
    flex-wrap: wrap;
  }
}
`);

/* =========================================
   INTEGRATE WITH EXISTING SITE VIEW
========================================= */

patch(
  'app/site-view.tsx',
  "import { ServiceMenu } from './service-menu';",
  "import { ServiceMenu } from './service-menu';\n" +
  "import { MarketingCalculatorMenu } from './marketing-calculator-menu';\n" +
  "import { calculatorPath, type CalculatorKind } from '../lib/marketing-calculator';"
);

patch(
  'app/site-view.tsx',
  'caseStudiesPage?:boolean; editing?:boolean;',
  'caseStudiesPage?:boolean; calculatorPage?:CalculatorKind; editing?:boolean;'
);

patch(
  'app/site-view.tsx',
  'caseStudiesPage,editing,heroStats}=options;',
  'caseStudiesPage,calculatorPage,editing,heroStats}=options;'
);

patch(
  'app/site-view.tsx',
  'const detailPage=service||contactPage||aboutPage||blogPage||caseStudiesPage;',
  'const detailPage=service||contactPage||aboutPage||blogPage||caseStudiesPage||calculatorPage;',
  2
);

patch(
  'app/site-view.tsx',
  "(contactPage||aboutPage||blogPage||caseStudiesPage) ? 'h2'",
  "(contactPage||aboutPage||blogPage||caseStudiesPage||calculatorPage) ? 'h2'"
);

patch(
  'app/site-view.tsx',
  'children.splice(blogIndex,0,blogLink);',
  String.raw`children.splice(blogIndex,0,blogLink,<MarketingCalculatorMenu key="calculator-nav" className={mobile?'rml-mobile-blog-link':(linkClass??'').replace(/\bactive\b(?=\s|$)/,'')}/>);`
);

patch(
  'app/site-view.tsx',
  'blogSlug, caseStudiesPage, routeVariant, children, editing=false',
  'blogSlug, caseStudiesPage, calculatorPage, routeVariant, children, editing=false'
);

patch(
  'app/site-view.tsx',
  'caseStudiesPage?:boolean;routeVariant?:string;',
  'caseStudiesPage?:boolean;calculatorPage?:CalculatorKind;routeVariant?:string;'
);

patch(
  'app/site-view.tsx',
  '{caseStudiesPage&&<a className="srv-skip" href="#case-studies-main">Skip to content</a>}',
  '{caseStudiesPage&&<a className="srv-skip" href="#case-studies-main">Skip to content</a>}\n' +
  '{calculatorPage&&<a className="srv-skip" href="#marketing-calculator-main">Skip to content</a>}'
);

patch(
  'app/site-view.tsx',
  '{preview,service,contactPage,aboutPage,blogPage,caseStudiesPage,editing});',
  '{preview,service,contactPage,aboutPage,blogPage,caseStudiesPage,calculatorPage,editing});'
);

patch(
  'app/site-view.tsx',
  'blogSlug,caseStudiesPage,routeVariant].join',
  'blogSlug,caseStudiesPage,calculatorPage,routeVariant].join'
);

patch(
  'app/site-view.tsx',
  'pageContext={blogPage?',
  'pageContext={calculatorPage?calculatorPath(calculatorPage).slice(1):blogPage?'
);

/* =========================================
   MOBILE BOTTOM NAVIGATION
========================================= */

patch(
  'components/ui/animated-menu-bar.tsx',
  'import { BookOpen, BriefcaseBusiness,',
  'import { BookOpen, Calculator, BriefcaseBusiness,'
);

patch(
  'components/ui/animated-menu-bar.tsx',
  "import { caseStudiesPath, isServiceSlug, serviceSlugs, type ServiceSlug } from '../../lib/public-routes';",
  "import { caseStudiesPath, isServiceSlug, serviceSlugs, type ServiceSlug } from '../../lib/public-routes';\n" +
  "import { MarketingCalculatorMenu } from '../../app/marketing-calculator-menu';"
);

patch(
  'components/ui/animated-menu-bar.tsx',
  "  {label:'Contact',href:'/contact',icon:Mail},",
  "  {label:'Calculator',href:'/marketing-calculator',icon:Calculator},\n" +
  "  {label:'Contact',href:'/contact',icon:Mail},"
);

patch(
  'components/ui/animated-menu-bar.tsx',
  "{links.map(({label,ariaLabel,href,icon:Icon},index)=>href==='/#services'?",
  "{links.map(({label,ariaLabel,href,icon:Icon},index)=>href==='/marketing-calculator'?\n" +
  "  <MarketingCalculatorMenu key={href} bottom/>:\n" +
  "  href==='/#services'?"
);

/* =========================================
   PUBLIC NAVIGATION
========================================= */

patch(
  'app/public-navigation.tsx',
  "import { caseStudiesPath, isServiceSlug } from '../lib/public-routes';",
  "import { caseStudiesPath, isServiceSlug } from '../lib/public-routes';\n" +
  "import { calculatorKinds, calculatorPath } from '../lib/marketing-calculator';"
);

patch(
  'app/public-navigation.tsx',
  "return path==='/'||path==='/about'",
  "return calculatorKinds.some(kind=>path===calculatorPath(kind))||path==='/marketing-calculator'||path==='/'||path==='/about'"
);

/* =========================================
   SEO AND SITEMAP
========================================= */

patch(
  'app/sitemap.ts',
  "import type { MetadataRoute } from 'next';",
  "import type { MetadataRoute } from 'next';\n" +
  "import { calculatorKinds, calculatorPath } from '../lib/marketing-calculator';"
);

patch(
  'app/sitemap.ts',
  "{url:new URL('/contact',base).href},",
  "{url:new URL('/contact',base).href},\n" +
  "...calculatorKinds.map(kind=>({url:new URL(calculatorPath(kind),base).href})),"
);

/* =========================================
   ROUTE PROTECTION AND PAGE TRACKING
========================================= */

patch(
  'lib/admin-entry.ts',
  "'contact', 'favicon'",
  "'contact', 'marketing-calculator', 'favicon'"
);

patch(
  'lib/site.ts',
  String.raw`/^(?:[a-z0-9_-]*|blog\/[a-z0-9-]+)$/`,
  String.raw`/^(?:[a-z0-9_-]*|blog\/[a-z0-9-]+|marketing-calculator\/(?:roas|roi))$/`
);

patch(
  'server/app.ts',
  "import { serviceSlugs } from '../lib/service-model';",
  "import { serviceSlugs } from '../lib/service-model';\n" +
  "import { calculatorKinds, calculatorPath } from '../lib/marketing-calculator';"
);

patch(
  'server/app.ts',
  "...serviceSlugs,caseStudiesKey,'contact','blog',",
  "...serviceSlugs,caseStudiesKey,'contact','blog',...calculatorKinds.map(kind=>calculatorPath(kind).slice(1)),"
);

/* =========================================
   NAVBAR STYLING
========================================= */

const navbarCSS = String.raw`

/* Marketing Calculator navigation */

.desktop-nav .rml-calculator-menu {
  flex: none;
}

.desktop-nav .rml-calculator-menu ul {
  inset: 100% 0 auto auto;
}

.rml-calculator-menu summary[data-active] {
  color: rgb(var(--brand-rgb));
}

@media (min-width:951px) {
  .desktop-nav:has(.rml-calculator-menu) {
    gap: clamp(8px,1.2vw,18px);
  }
}

@media (min-width:951px) and (max-width:1120px) {
  .desktop-nav:has(.rml-calculator-menu) .nav-link {
    font-size: 12px;
  }
}

@media (max-width:767px) {
  .rml-mobile-nav:has(.rml-calculator-menu-bottom) {
    width: min(calc(100% - 12px),540px);
  }

  .rml-mobile-nav .rml-calculator-menu-bottom .rml-mobile-service-trigger {
    gap: 3px;
  }

  .rml-mobile-nav .rml-calc-mobile-label {
    font-size: clamp(8px,2.25vw,11px);
    letter-spacing: -.025em;
  }

  .rml-mobile-nav .rml-calculator-menu-bottom .rml-mobile-service-chevron {
    right: 3px;
  }
}
`;

const globalCSS = read('app/global.css');

if (!globalCSS.includes('/* Marketing Calculator navigation */')) {
  changes.set('app/global.css', globalCSS + navbarCSS);
}

/* =========================================
   CALCULATION TESTS
========================================= */

add('tests/marketing-calculator.test.ts', String.raw`
import test from 'node:test';
import assert from 'node:assert/strict';

import {
  calculateRoas,
  calculateRoi,
  parseAmount
} from '../lib/marketing-calculator';

test('ROAS calculation', () => {
  assert.equal(calculateRoas(50000,10000)?.roas,5);
  assert.equal(calculateRoas(50000,10000)?.percentage,500);
  assert.equal(calculateRoas(0,10000)?.roas,0);
  assert.equal(calculateRoas(1000,0),null);
  assert.equal(calculateRoas(1000,-5),null);
});

test('ROI calculation', () => {
  assert.equal(calculateRoi(50000,35000)?.roi.toFixed(2),'42.86');
  assert.equal(calculateRoi(50000,35000)?.profit,15000);
  assert.equal(calculateRoi(50000,35000)?.margin,30);
  assert.equal(calculateRoi(5000,10000)?.roi,-50);
  assert.equal(calculateRoi(10000,10000)?.roi,0);
  assert.equal(calculateRoi(10000,0),null);
});

test('Amount validation', () => {
  for (const value of ['', '-5', 'NaN', '1e5', '1.234']) {
    assert.equal(parseAmount(value),null);
  }

  assert.equal(parseAmount('0'),0);
  assert.equal(parseAmount('100.50'),100.5);
});
`);

/* =========================================
   COMPATIBILITY CHECK AND SAFE BACKUP
========================================= */

if (changes.size === 0) {
  console.log('Marketing Calculator already installed.');
  process.exit(0);
}

console.log('\nFiles to be modified:\n');

for (const file of changes.keys()) {
  console.log(
    (fs.existsSync(path.join(root,file)) ? 'UPDATE ' : 'ADD    ') + file
  );
}

if (process.argv.includes('--check')) {
  console.log('\nCompatibility check passed. No files changed.');
  process.exit(0);
}

const stamp = new Date().toISOString().replace(/[:.]/g,'-');

const backup = path.join(
  path.dirname(root),
  path.basename(root) + '-calculator-backup-' + stamp
);

fs.mkdirSync(backup, { recursive: true });

const originals = new Map();

for (const file of changes.keys()) {
  const target = path.join(root,file);

  if (fs.existsSync(target)) {
    const original = fs.readFileSync(target);
    originals.set(file, original);

    const destination = path.join(backup,file);

    fs.mkdirSync(path.dirname(destination), { recursive: true });
    fs.writeFileSync(destination, original);
  } else {
    originals.set(file,null);
  }
}

fs.writeFileSync(
  path.join(backup,'manifest.json'),
  JSON.stringify({
    root,
    updated: [...originals].filter(([,v]) => v !== null).map(([f]) => f),
    added: [...originals].filter(([,v]) => v === null).map(([f]) => f)
  },null,2)
);

const written = [];

try {
  for (const [file,content] of changes) {
    const target = path.join(root,file);

    fs.mkdirSync(path.dirname(target), { recursive: true });
    written.push(file);
    fs.writeFileSync(target,content,'utf8');
  }
} catch (error) {
  for (const file of written.reverse()) {
    const target = path.join(root,file);
    const original = originals.get(file);

    if (original === null) {
      fs.rmSync(target,{force:true});
    } else {
      fs.writeFileSync(target,original);
    }
  }

  throw error;
}

console.log('\n========================================');
console.log('Marketing Calculator installed!');
console.log('ROAS: /marketing-calculator/roas');
console.log('ROI:  /marketing-calculator/roi');
console.log('Backup: ' + backup);
console.log('========================================\n');