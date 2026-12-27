import { z } from 'zod';
import type { CalculatorKind } from './marketing-calculator';

const commonLabels = {
  inputStep: '01 / INPUTS', inputHeading: 'Campaign Details',
  resultStep: '02 / LIVE RESULTS', resultHeading: 'Your Performance', live: 'Live',
  example: 'Try Example', reset: 'Reset',
  revenue: 'Total Revenue', revenueHelp: 'Campaign revenue after discounts and refunds.',
  investment: 'Total Investment', investmentHelp: 'Include advertising, product, fees and other costs.',
  product: 'Product & Fulfillment Cost', productHelp: 'Product and delivery expenses.',
  other: 'Other Expenses', otherHelp: 'Agency fees, payment fees and other costs.',
  totalMode: 'Total Investment', breakdownMode: 'Cost Breakdown',
  revenueBar: 'Revenue',
};

export function defaultCalculatorLabels(kind: CalculatorKind) {
  return {
    ...commonLabels,
    spend: kind === 'roas' ? 'Total Ad Spend' : 'Advertising Cost',
    spendHelp: kind === 'roas' ? 'Total amount spent on advertising.' : 'Enter 0 if none.',
    result: kind === 'roas' ? 'Return on Ad Spend' : 'Return on Investment',
    resultHelp: kind === 'roas' ? 'Revenue generated per unit of ad spend' : 'Net return as a percentage of investment',
    metricOne: kind === 'roas' ? 'ROAS Percentage' : 'Net Profit / Loss',
    metricOneHelp: kind === 'roas' ? 'Revenue as a percentage of ad spend' : 'Revenue minus all entered costs',
    metricTwo: kind === 'roas' ? 'Revenue After Ad Spend' : 'Total Investment',
    metricTwoHelp: kind === 'roas' ? 'Before other costs; not net profit' : 'Combined investment cost',
    metricThree: kind === 'roas' ? 'Ad Spend Share' : 'Profit Margin',
    metricThreeHelp: kind === 'roas' ? 'Ad spend as a percentage of revenue' : 'Profit as a percentage of revenue',
    costBar: kind === 'roas' ? 'Ad Spend' : 'Investment',
  };
}

export type CalculatorLabels = ReturnType<typeof defaultCalculatorLabels>;

export function calculatorLabelsSchema(kind: CalculatorKind) {
  const defaults = defaultCalculatorLabels(kind);
  const shape = Object.fromEntries(Object.entries(defaults).map(([key, value]) => [
    key, z.string().trim().min(1).max(key.endsWith('Help') ? 320 : 180).default(value),
  ])) as { [Key in keyof CalculatorLabels]: z.ZodDefault<z.ZodString> };
  const schema = z.object(shape);
  return schema.default(() => schema.parse({}));
}
