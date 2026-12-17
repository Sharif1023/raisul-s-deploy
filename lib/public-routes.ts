export const caseStudiesKey = 'case-studies';
export const caseStudiesPath = '/' + caseStudiesKey;

export const serviceSlugs = ['facebook-ads-2','google-ads','web-analytics'] as const;
export type ServiceSlug = typeof serviceSlugs[number];

export function isServiceSlug(value: string): value is ServiceSlug {
  return (serviceSlugs as readonly string[]).includes(value);
}
