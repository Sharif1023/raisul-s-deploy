import type { Site } from '../../lib/site';
import { calculatorPath, type CalculatorKind } from '../../lib/marketing-calculator';
import { enabledCalculators } from '../../lib/website-controls';
import { SiteView } from '../site-view';
import { PageBackdrop } from '../detail-page';
import { MarketingCalculator } from './calculator';
import { CalculatorGuide } from './calculator-guide';
import '../service.css';
import './marketing-calculator.css';

export function CalculatorPageView({site,kind,preview=false,editing=false}:{site:Site;kind:CalculatorKind;preview?:boolean;editing?:boolean}) {
 const settings=site.websiteControls.calculators;
 const info=settings[kind];
 const tabs=enabledCalculators(settings);
 return <SiteView site={site} calculatorPage={kind} preview={preview} editing={editing}>
  <main id="marketing-calculator-main" className="rml-calculator rml-page-surface rml-page-surface-fade" tabIndex={-1}>
   <PageBackdrop/>
   <div className="rml-page-container">
    <header className="rml-calc-hero" data-editor-area={editing?'calculator:hero':undefined}>
     <nav className="rml-calc-tabs" aria-label="Choose calculator">
      {(preview?Array.from(new Set([kind,...tabs])):tabs).map(item=><a key={item} href={preview?'/preview?page=calculator&kind='+item:calculatorPath(item)} aria-current={item===kind?'page':undefined}><span>{settings[item].navLabel}</span><small>{settings[item].full}</small></a>)}
     </nav>
     <h1 className="rml-page-title">{info.title}</h1>
    </header>
    <MarketingCalculator key={kind} kind={kind} settings={settings} editing={editing}/>
    {info.guideVisible&&<CalculatorGuide kind={kind} settings={info} editing={editing}/>}
    {info.ctaVisible&&<section className="rml-calc-cta rml-page-enter" data-editor-area={editing?'calculator:cta':undefined}><div><h2>{info.ctaTitle}</h2><p>{info.ctaBody}</p></div>
            {info.ctaHref&&
            <a
                href={info.ctaHref}
                className="rml-page-button rml-page-button-primary rml-calculator-cta-contact"
            >
                {info.ctaLabel}

                <span
                    className="rml-action-arrow"
                    aria-hidden="true"
                >
                    <svg
                        width="16"
                        height="16"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                    >
                        <path d="M5 12h14"/>
                        <path d="m12 5 7 7-7 7"/>
                    </svg>
                </span>
            </a>}
            </section>}
   </div>
  </main>
 </SiteView>;
}
