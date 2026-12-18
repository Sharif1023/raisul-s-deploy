import { redirect,notFound } from 'next/navigation';
import { publicSite } from '../../lib/server-api';
import { enabledCalculators } from '../../lib/website-controls';
import { calculatorPath } from '../../lib/marketing-calculator';
export const dynamic='force-dynamic';
export default async function Page(){const site=await publicSite();const first=enabledCalculators(site.websiteControls.calculators)[0];if(!first)notFound();redirect(calculatorPath(first));}
