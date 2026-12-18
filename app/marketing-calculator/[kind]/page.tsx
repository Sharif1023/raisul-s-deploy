import type { Metadata, Viewport } from 'next';
import { notFound } from 'next/navigation';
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
import { CalculatorGuide } from '../calculator-guide';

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


  return (
    <>
<SiteView site={site} calculatorPage={kind}>
      <main
        id="marketing-calculator-main"
        className="rml-calculator rml-page-surface rml-page-surface-fade"
        tabIndex={-1}
      >
        <PageBackdrop/>

        <div className="rml-page-container">

          <header className="rml-calc-hero">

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

            <h1 className="rml-page-title">
              {info.title}
            </h1>

          </header>

          <MarketingCalculator key={kind} kind={kind}/>

          <CalculatorGuide kind={kind}/>

          <section className="rml-calc-cta rml-page-enter">
            <div>
              <h2>Turn better insights into better growth.</h2>
              <p>Need help improving your marketing performance?</p>
            </div>

            
          </section>
        </div>
      </main>
    </SiteView>

</>
  );
}
