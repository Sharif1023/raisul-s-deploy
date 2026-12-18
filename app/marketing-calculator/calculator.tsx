'use client';
import { CurrencyPicker } from './currency-picker';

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
    <div id="marketing-calculator-inputs" className="rml-calc-workspace">

      <section className="rml-calc-card">

        <div className="rml-calc-card-head">
          <div>
            <span className="rml-calc-step">01 / INPUTS</span>
            <h2>Campaign Details</h2>
          </div>

          <CurrencyPicker value={currency} onChange={code=>{setCurrency(code);setMessage('');}}/>
        </div>

        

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
