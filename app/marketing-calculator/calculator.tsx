'use client';
import { defaultWebsiteControls, type CalculatorControls } from '../../lib/website-controls';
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



export function MarketingCalculator({kind, settings=defaultWebsiteControls().calculators}:{kind:CalculatorKind;settings?:CalculatorControls}) {
  const isRoas = kind === 'roas';

  const [currency, setCurrency] = useState<string>(settings.defaultCurrency);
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
    setValues({revenue:String(Number(settings.example.revenue.toFixed(2))),spend:String(Number(settings.example.spend.toFixed(2))),investment:String(Number(settings.example.investment.toFixed(2))),product:String(Number(settings.example.product.toFixed(2))),other:String(Number(settings.example.other.toFixed(2)))});
    setMessage('');
  };

  const reset = () => {
    setValues(initial);
    setMessage('');
  };

  const copy = async (asImage = false) => {
    if (!valid || revenue === null || base === null) return;

    const report = [
      kind.toUpperCase() + ' Calculator',
      settings.reportBrand,
      'Currency: ' + currency,
      'Revenue: ' + money(revenue),
      (isRoas ? 'Ad Spend: ' : 'Investment: ') + money(base),
      kind.toUpperCase() + ': ' + result,
      ...metrics.map(item => item.label + ': ' + item.value)
    ].join('\n');

    try {
      

      
    if (asImage) {

        try {

            await copyMarketingReportImage(report, settings.reportBrand);

            setMessage(
                'Report image copied. Paste into your note.'
            );

        } catch {

            setMessage(
                'Image copy unavailable in this browser.'
            );
        }

        return;
    }

    await copyExcelMarketingReport(report, settings.reportBrand);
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

        <div className="rml-calc-copy-actions">
        {settings.copyEnabled&&<button
          type="button"
          className="rml-calc-button rml-calc-copy"
          disabled={!valid}
          onClick={()=>copy()}
        >
          <Copy size={16}/> {settings.copyLabel}
        </button>}
        {settings.imageEnabled&&<button
          type="button"
          className="rml-calc-button rml-calc-copy"
          disabled={!valid}
          onClick={()=>copy(true)}
        >
          <Copy size={16}/> {settings.imageLabel}
        </button>}
      </div>

        <p className="rml-calc-message" role="status">
          {message}
        </p>
      </section>
    </div>
  );
}


async function copyExcelMarketingReport(report: string, reportBrand: string = "Raisul's Marketing Lab") {

    const lines = report
        .split(/\r?\n/)
        .map(line => line.trim())
        .filter(Boolean);

    const title = (lines[0] || 'Marketing Calculator').split('|')[0].trim().replace(/\s+REPORT$/i, '');

    const currency = lines
        .find(line => /^Currency:/i.test(line))
        ?.match(/:\s*([A-Z]{3})\b/)?.[1] || '';

    const symbols = currency
        ? new Intl.NumberFormat('en-US', {
            style: 'currency',
            currency
        })
        .formatToParts(0)
        .filter(part => part.type === 'currency')
        .map(part => part.value)
        : [];

    const rows: string[][] = [
        ['Metric', 'Value']
    ];

    for (const line of lines) {

        const separator = line.indexOf(':');

        if (separator < 0) continue;

        const label = line.slice(0, separator).trim();

        let value = line.slice(separator + 1).trim();

        if (label !== 'Currency' && currency) {

            let amount = value;
            let monetary = false;

            for (const token of [currency, ...symbols]) {

                if (token && amount.includes(token)) {

                    amount = amount.split(token).join('');
                    monetary = true;

                }
            }

            amount = amount
                .replace(/\s/g, '')
                .replace(/\u2212/g, '-');

            if (
                monetary &&
                /^-?\d[\d,]*(?:\.\d+)?$/.test(amount)
            ) {
                value = amount + ' ' + currency;
            }
        }

        rows.push([label, value]);
    }

    /* Excel-compatible clipboard data */

    const excel = 
    [
        ((lines[0] || 'Marketing Calculator').split('|')[0].trim().replace(/\s+REPORT$/i, '').toUpperCase() + ' REPORT') + '\t',

        reportBrand + '\t',

        ...rows
            .filter(row =>
                !['Report', 'Brand'].includes(row[0])
            )
            .map(row =>
                row.map(cell =>
                    cell.replace(/[\t\r\n]+/g, ' ')
                ).join('\t')
            )

    ].join('\r\n')
;

    /* Safe HTML formatting */

    const escapeHtml = (value: string) =>
        value
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#39;');

    const border =
        'border:1px solid #94a3b8;padding:10px 14px;';

    const tableRows = rows.map((row, index) => {

        const header = index === 0;
        const highlight = /^(ROAS|ROI)$/i.test(row[0]);

        const background = header
            ? '#e2e8f0'
            : highlight
                ? '#d1fae5'
                : '#ffffff';

        return '<tr>' + row.map((cell, column) => {

            const tag = header ? 'th' : 'td';

            return '<' + tag + ' style="' +
                border +
                'background-color:' + background + ';' +
                'color:#0a1b3a;' +
                'font-weight:' +
                (header || highlight ? 'bold' : 'normal') +
                ';text-align:' +
                (column === 1 ? 'right' : 'left') +
                ';">' +
                escapeHtml(cell) +
                '</' + tag + '>';

        }).join('') + '</tr>';

    }).join('');

    const html =
        '<table border="1" cellpadding="10" cellspacing="0" ' +
        'style="border-collapse:collapse;' +
        'font-family:Arial,sans-serif;' +
        'font-size:14px;background:#ffffff;">' +

        '<tr><th colspan="2" style="' +
        border +
        'background:#0a1b3a;color:#ffffff;' +
        'font-size:18px;text-align:center;">' +

        escapeHtml(title.toUpperCase()) +

        ' REPORT</th></tr>' +

        '<tr><td colspan="2" style="' +
        border +
        'background:#f1f5f9;color:#0a1b3a;' +
        'text-align:center;">' +

        escapeHtml(reportBrand) +

        '</td></tr>' +

        tableRows +

        '</table>';

    /* Copy formatted table */

    if (
        typeof ClipboardItem !== 'undefined' &&
        navigator.clipboard?.write
    ) {
        try {

            await navigator.clipboard.write([

                new ClipboardItem({

                    'text/html': new Blob(
                        [html],
                        { type: 'text/html' }
                    ),

                    'text/plain': new Blob(
                        [excel],
                        { type: 'text/plain' }
                    )

                })

            ]);

            return;

        } catch {
            // Fallback to Excel-compatible text.
        }
    }

    await navigator.clipboard.writeText(excel);
}



async function copyMarketingReportImage(report: string, reportBrand: string = "Raisul's Marketing Lab") {

    const lines = report
        .split(/\r?\n/)
        .map(line => line.trim())
        .filter(Boolean);

    const title = (
        lines[0] || 'Marketing Calculator'
    ).split('|')[0].trim().toUpperCase() + ' REPORT';

    const currency = lines
        .find(line => /^Currency:/i.test(line))
        ?.split(':')[1]?.trim() || '';

    const symbols = currency
        ? new Intl.NumberFormat('en-US', {
            style: 'currency',
            currency
        }).formatToParts(0)
          .filter(p=>p.type==='currency')
          .map(p=>p.value)
        : [];

    const rows: string[][] = [
        ['Metric', 'Value']
    ];

    for (const line of lines.slice(1)) {

        const i = line.indexOf(':');

        if (i < 0) continue;

        const label = line.slice(0,i).trim();

        let value = line.slice(i+1).trim();

        if (
            currency &&
            label.toLowerCase() !== 'currency'
        ) {

            let amount = value;
            let monetary = false;

            for (const token of [currency,...symbols]) {

                if (token && amount.includes(token)) {

                    amount = amount.split(token).join('');

                    monetary = true;
                }
            }

            amount = amount
                .replace(/\s/g,'')
                .replace(/\u2212/g,'-');

            if (
                monetary &&
                /^-?\d[\d,]*(?:\.\d+)?$/.test(amount)
            ) {
                value = amount + ' ' + currency;
            }
        }

        rows.push([label,value]);
    }

    /* Generate high-resolution canvas */

    const canvas = document.createElement('canvas');

    const context = canvas.getContext('2d');

    if (!context) {
        throw new Error('Canvas unavailable');
    }

    const ctx = context;

    ctx.font = 'bold 16px Arial, sans-serif';

    const left = Math.max(
        260,
        Math.ceil(
            Math.max(
                ...rows.map(row=>
                    ctx.measureText(row[0]).width
                )
            )
        ) + 36
    );

    const right = Math.max(
        220,
        Math.ceil(
            Math.max(
                ...rows.map(row=>
                    ctx.measureText(row[1]).width
                )
            )
        ) + 36
    );

    ctx.font = 'bold 21px Arial, sans-serif';

    const width = Math.max(
        left + right,
        Math.ceil(ctx.measureText(title).width) + 40
    );

    const rowHeight = 43;

    const height = 92 + rows.length * rowHeight;

    canvas.width = width * 2;
    canvas.height = height * 2;

    ctx.scale(2,2);

    ctx.textBaseline = 'middle';

    /* Table cells and borders */

    function cell(
        x: number,
        y: number,
        w: number,
        h: number,
        bg: string,
        text: string,
        color: string,
        font: string,
        align: CanvasTextAlign = 'left'
    ) {

        ctx.fillStyle = bg;
        ctx.fillRect(x,y,w,h);

        ctx.strokeStyle = '#94a3b8';
        ctx.lineWidth = 1;

        ctx.strokeRect(
            x+.5,
            y+.5,
            w-1,
            h-1
        );

        ctx.fillStyle = color;
        ctx.font = font;
        ctx.textAlign = align;

        ctx.fillText(
            text,
            align === 'center'
                ? x+w/2
                : align === 'right'
                    ? x+w-16
                    : x+16,
            y+h/2
        );
    }

    /* Report heading */

    cell(
        0,0,width,54,
        '#0a1b3a',
        title,
        '#ffffff',
        'bold 21px Arial',
        'center'
    );

    cell(
        0,54,width,38,
        '#f1f5f9',
        reportBrand,
        '#0a1b3a',
        '15px Arial',
        'center'
    );

    /* Excel-style rows */

    rows.forEach((row,index)=>{

        const bold =
            index===0 ||
            /^(ROAS|ROI)$/i.test(row[0]);

        const bg = index===0
            ? '#e2e8f0'
            : bold
                ? '#d1fae5'
                : '#ffffff';

        const font =
            (bold?'bold ':'')+'16px Arial';

        const y = 92 + index * rowHeight;

        cell(
            0,y,left,rowHeight,
            bg,row[0],'#0a1b3a',font
        );

        cell(
            left,y,width-left,rowHeight,
            bg,row[1],'#0a1b3a',font,'right'
        );
    });

    /* Copy PNG image */

    if (
        typeof ClipboardItem === 'undefined' ||
        !navigator.clipboard?.write
    ) {
        throw new Error('Image clipboard unavailable');
    }

    const png = new Promise<Blob>((resolve,reject)=>{

        canvas.toBlob(
            blob=>blob
                ? resolve(blob)
                : reject(new Error('PNG failed')),
            'image/png'
        );
    });

    await navigator.clipboard.write([
        new ClipboardItem({
            'image/png': png
        })
    ]);
}


