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
