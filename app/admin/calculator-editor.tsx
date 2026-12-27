'use client';
import { useState } from 'react';
import type { Site } from '../../lib/site';
import type { CalculatorKind } from '../../lib/marketing-calculator';
import type { CalculatorControls, CalculatorPageControls } from '../../lib/website-controls';
import type { CalculatorLabels } from '../../lib/calculator-labels';
import { currencies } from '../../lib/marketing-currencies';

type Props = { site: Site; change: (site: Site) => void };
export const calculatorEditorSections = {
  hero: 'Page heading', calculator: 'Calculator', guide: 'Guide sections', faqs: 'FAQs',
  cta: 'Call to action', seo: 'SEO', shared: 'Navigation & reports',
} as const;
export type CalculatorEditorSection = keyof typeof calculatorEditorSections;

function Text({ label, value, onChange, multiline = false, max = 180 }: {
  label: string; value: string; onChange: (value: string) => void; multiline?: boolean; max?: number;
}) {
  return <label>{label}{multiline
    ? <textarea rows={3} maxLength={max} value={value} onChange={event => onChange(event.target.value)}/>
    : <input maxLength={max} value={value} onChange={event => onChange(event.target.value)}/>}</label>;
}
function Flag({ label, value, onChange }: { label: string; value: boolean; onChange: (value: boolean) => void }) {
  return <label className="rml-inline"><input type="checkbox" checked={value} onChange={event => onChange(event.target.checked)}/>{label}</label>;
}
function NumberField({ label, value, onChange, min = 0, max = 1e12, step = .01 }: {
  label: string; value: number; onChange: (value: number) => void; min?: number; max?: number; step?: number;
}) {
  return <label>{label}<input type="number" value={value} min={min} max={max} step={step} onChange={event => {
    const value = event.target.valueAsNumber;
    if (Number.isFinite(value)) onChange(Math.min(max, Math.max(min, step === 1 ? Math.round(value) : Math.round(value * 100) / 100)));
  }}/></label>;
}
function MoveButtons({ index, length, move, label }: {
  index: number; length: number; move: (direction: number) => void; label: string;
}) {
  return <div className="rml-actions">
    <button type="button" disabled={index === 0} aria-label={'Move '+label+' up'} onClick={() => move(-1)}>Move up</button>
    <button type="button" disabled={index === length - 1} aria-label={'Move '+label+' down'} onClick={() => move(1)}>Move down</button>
  </div>;
}
function Lines({ label, values, change, max }: { label: string; values: string[]; change: (next: string[]) => void; max: number }) {
  return <div className="rml-stack">
    {values.map((value, index) => <div key={index} className="rml-stack rml-field">
      <Text label={label+' '+(index+1)} value={value} multiline max={2500} onChange={value => change(values.map((old, i) => i === index ? value : old))}/>
      <button className="rml-danger" type="button" onClick={() => change(values.filter((_, i) => i !== index))}>Remove {label.toLowerCase()}</button>
    </div>)}
    <button type="button" disabled={values.length >= max} onClick={() => change([...values, ''])}>Add {label.toLowerCase()}</button>
  </div>;
}

export function CalculatorSharedEditor({ site, change }: Props) {
  const settings = site.websiteControls.calculators;
  const update = (patch: Partial<CalculatorControls>) => change({ ...site, websiteControls: {
    ...site.websiteControls, calculators: { ...settings, ...patch },
  } });
  return <div className="rml-stack">
    <section className="rml-panel rml-stack"><h2>Calculator navigation</h2><div className="rml-grid">
      <Text label="Desktop menu label" value={settings.menuLabel} onChange={menuLabel => update({ menuLabel })}/>
      <Text label="Mobile menu label" value={settings.mobileLabel} onChange={mobileLabel => update({ mobileLabel })}/>
      <label>Default currency<select value={settings.defaultCurrency} onChange={event => update({ defaultCurrency: event.target.value })}>
        {[...currencies].sort((a, b) => a.code.localeCompare(b.code)).map(currency => <option key={currency.code} value={currency.code}>{currency.code} — {currency.name}</option>)}
      </select></label>
      <NumberField label="Currency selector width (px)" value={settings.currencyWidth} min={130} max={320} step={1} onChange={currencyWidth => update({ currencyWidth })}/>
    </div></section>
    <section className="rml-panel rml-stack"><h2>Reports</h2>
      <Text label="Report brand" value={settings.reportBrand} onChange={reportBrand => update({ reportBrand })}/>
      <Flag label="Copy results" value={settings.copyEnabled} onChange={copyEnabled => update({ copyEnabled })}/>
      <Text label="Copy results label" value={settings.copyLabel} onChange={copyLabel => update({ copyLabel })}/>
      <Flag label="Copy image" value={settings.imageEnabled} onChange={imageEnabled => update({ imageEnabled })}/>
      <Text label="Copy image label" value={settings.imageLabel} onChange={imageLabel => update({ imageLabel })}/>
    </section>
    <section className="rml-panel rml-stack"><h2>Example amounts</h2><div className="rml-grid">
      {(['revenue','spend','investment','product','other'] as const).map(key => <NumberField key={key} label={key === 'spend' ? 'Ad spend' : key === 'product' ? 'Product cost' : key[0].toUpperCase()+key.slice(1)}
        value={settings.example[key]} onChange={value => update({ example: { ...settings.example, [key]: value } })}/>)}
    </div><p className="rml-muted">These settings apply to both calculators. Currency selection changes the display unit.</p></section>
  </div>;
}

const labelGroups: { title: string; keys: [keyof CalculatorLabels, string][] }[] = [
  { title: 'Inputs', keys: [['inputStep','Step label'],['inputHeading','Card heading'],['revenue','Revenue label'],['revenueHelp','Revenue help'],['spend','Ad spend label'],['spendHelp','Ad spend help'],['investment','Investment label'],['investmentHelp','Investment help'],['product','Product cost label'],['productHelp','Product cost help'],['other','Other cost label'],['otherHelp','Other cost help'],['totalMode','Total mode label'],['breakdownMode','Breakdown mode label'],['example','Example button'],['reset','Reset button']] },
  { title: 'Results', keys: [['resultStep','Step label'],['resultHeading','Card heading'],['live','Live label'],['result','Primary result label'],['resultHelp','Primary result help'],['metricOne','First metric label'],['metricOneHelp','First metric help'],['metricTwo','Second metric label'],['metricTwoHelp','Second metric help'],['metricThree','Third metric label'],['metricThreeHelp','Third metric help'],['revenueBar','Revenue bar label'],['costBar','Cost bar label']] },
];
const roiKeys = new Set<keyof CalculatorLabels>(['investment','investmentHelp','product','productHelp','other','otherHelp','totalMode','breakdownMode']);

export function CalculatorEditor({ site, change, kind, section, canEditContent = true, canEditSeo = true }: Props & {
  kind: CalculatorKind; section?: CalculatorEditorSection; canEditContent?: boolean; canEditSeo?: boolean;
}) {
  const [tab, setTab] = useState<CalculatorEditorSection>('hero');
  const available = (Object.keys(calculatorEditorSections) as CalculatorEditorSection[]).filter(value => value === 'seo' ? canEditSeo : canEditContent);
  const active = available.includes(section ?? tab) ? section ?? tab : available[0];
  const page = site.websiteControls.calculators[kind];
  const update = (patch: Partial<CalculatorPageControls>) => change({ ...site, websiteControls: {
    ...site.websiteControls, calculators: { ...site.websiteControls.calculators, [kind]: { ...page, ...patch } },
  } });
  const guide = page.guide;
  const order: (string | null)[] = guide.sections.map(item => item.id);
  order.splice(Math.min(guide.faqPosition ?? order.length, order.length), 0, null);
  function moveSection(index: number, direction: number) {
    const next = [...order];
    const target = index + direction;
    if (target < 0 || target >= next.length) return;
    [next[index], next[target]] = [next[target], next[index]];
    update({ guide: { ...guide, faqPosition: next.indexOf(null), sections: next.flatMap(id => id === null ? [] : guide.sections.filter(item => item.id === id)) } });
  }
  function removeSection(id: string) {
    const next = order.filter(value => value !== id);
    update({ guide: { ...guide, faqPosition: next.indexOf(null), sections: guide.sections.filter(item => item.id !== id) } });
  }
  function moveFaq(index: number, direction: number) {
    const faqs = [...guide.faqs];
    const target = index + direction;
    if (target < 0 || target >= faqs.length) return;
    [faqs[index], faqs[target]] = [faqs[target], faqs[index]];
    update({ guide: { ...guide, faqs } });
  }
  if (!active) return <p className="rml-muted">Calculator editing requires administrator access.</p>;
  return <div className="rml-stack">
    {!section && <section className="rml-panel rml-stack"><h2>{kind.toUpperCase()} calculator</h2>
      <div className="rml-tabs" aria-label="Calculator settings">{available.map(value => <button key={value} type="button" aria-pressed={active === value} onClick={() => setTab(value)}>{calculatorEditorSections[value]}</button>)}</div>
    </section>}
    {active === 'hero' && <section className="rml-panel rml-stack"><h2>Page heading</h2>
      <Flag label="Page enabled" value={page.enabled} onChange={enabled => update({ enabled })}/>
      <Text label="Navigation label" value={page.navLabel} onChange={navLabel => update({ navLabel })}/>
      <Text label="Selector subtitle" value={page.full} onChange={full => update({ full })}/>
      <Text label="Page heading" value={page.title} onChange={title => update({ title })}/>
    </section>}
    {active === 'calculator' && <section className="rml-panel rml-stack"><h2>Calculator labels</h2>
      {labelGroups.map(group => <details key={group.title} className="rml-group" open><summary>{group.title}</summary><div className="rml-stack">
        {group.keys.filter(([key]) => kind === 'roi' || !roiKeys.has(key)).map(([key, label]) => <Text key={key} label={label} value={page.labels[key]}
          multiline={key.endsWith('Help')} max={key.endsWith('Help') ? 320 : 180} onChange={value => update({ labels: { ...page.labels, [key]: value } })}/>)}
      </div></details>)}
    </section>}
    {active === 'guide' && <>
      <section className="rml-panel rml-stack"><h2>Guide</h2>
        <Flag label="Guide visible" value={page.guideVisible} onChange={guideVisible => update({ guideVisible })}/>
        <Text label="Contents heading" value={page.guideHeading} onChange={guideHeading => update({ guideHeading })}/>
        <Text label="Formula caption" value={page.formulaLabel} onChange={formulaLabel => update({ formulaLabel })}/>
        <Text label="Example caption" value={page.exampleLabel} onChange={exampleLabel => update({ exampleLabel })}/>
        <Text label="Try calculator link" value={page.guideTryLabel} onChange={guideTryLabel => update({ guideTryLabel })}/>
        <h3>Section order</h3><ol className="rml-stack">{order.map((id, index) => {
          const title = id === null ? page.faqHeading : guide.sections.find(item => item.id === id)!.title;
          return <li className="rml-head" key={id ?? 'faq-group'}><span>{title}</span><MoveButtons index={index} length={order.length} label={title} move={direction => moveSection(index, direction)}/></li>;
        })}</ol>
      </section>
      <section className="rml-panel rml-stack"><h2>Guide content</h2>{guide.sections.map((item, index) => {
        const patch = (patch: Partial<typeof item>) => update({ guide: { ...guide, sections: guide.sections.map((row, i) => i === index ? { ...row, ...patch } : row) } });
        return <details className="rml-group" key={item.id}><summary>{item.title}</summary><div className="rml-stack">
          <Flag label="Section visible" value={item.enabled !== false} onChange={enabled => patch({ enabled })}/>
          <Text label="Section title" value={item.title} onChange={title => patch({ title })}/>
          <Lines label="Paragraph" values={item.paragraphs} change={paragraphs => patch({ paragraphs })} max={12}/>
          <Text label="Formula display text" value={item.formula ?? ''} max={2500} onChange={formula => patch({ formula })}/>
          <Text label="Worked example" value={item.example ?? ''} multiline max={2500} onChange={example => patch({ example })}/>
          <Lines label="List item" values={item.points ?? []} change={points => patch({ points })} max={24}/>
          <button className="rml-danger" type="button" onClick={() => removeSection(item.id)}>Remove section</button>
        </div></details>;
      })}<button type="button" disabled={guide.sections.length >= 12} onClick={() => update({ guide: { ...guide, sections: [...guide.sections, { id: 'section-'+crypto.randomUUID(), title: 'New section', paragraphs: [''], enabled: true }] } })}>Add section</button></section>
    </>}
    {active === 'faqs' && <section className="rml-panel rml-stack"><h2>FAQs</h2>
      <Text label="FAQ heading" value={page.faqHeading} onChange={faqHeading => update({ faqHeading })}/>
      {guide.faqs.map((item, index) => {
        const patch = (patch: Partial<typeof item>) => update({ guide: { ...guide, faqs: guide.faqs.map((row, i) => i === index ? { ...row, ...patch } : row) } });
        return <details className="rml-group" key={index}><summary>{item.question}</summary><div className="rml-stack">
          <MoveButtons index={index} length={guide.faqs.length} label={'FAQ '+(index+1)} move={direction => moveFaq(index, direction)}/>
          <Flag label="FAQ visible" value={item.enabled !== false} onChange={enabled => patch({ enabled })}/>
          <Text label="Question" value={item.question} max={240} onChange={question => patch({ question })}/>
          <Text label="Answer" value={item.answer} max={2500} multiline onChange={answer => patch({ answer })}/>
          <button className="rml-danger" type="button" onClick={() => update({ guide: { ...guide, faqs: guide.faqs.filter((_, i) => i !== index) } })}>Remove FAQ</button>
        </div></details>;
      })}<button type="button" disabled={guide.faqs.length >= 20} onClick={() => update({ guide: { ...guide, faqs: [...guide.faqs, { question: 'New question', answer: '', enabled: true }] } })}>Add FAQ</button>
    </section>}
    {active === 'cta' && <section className="rml-panel rml-stack"><h2>Call to action</h2>
      <Flag label="CTA visible" value={page.ctaVisible} onChange={ctaVisible => update({ ctaVisible })}/>
      <Text label="Heading" value={page.ctaTitle} onChange={ctaTitle => update({ ctaTitle })}/>
      <Text label="Description" value={page.ctaBody} max={2500} multiline onChange={ctaBody => update({ ctaBody })}/>
      <Text label="Button label" value={page.ctaLabel} onChange={ctaLabel => update({ ctaLabel })}/>
      <Text label="Button destination" value={page.ctaHref} max={1800} onChange={ctaHref => update({ ctaHref })}/>
    </section>}
    {active === 'seo' && <section className="rml-panel rml-stack"><h2>Search appearance</h2>
      <Text label="Description" value={page.seoDescription} max={320} multiline onChange={seoDescription => update({ seoDescription })}/>
      <Flag label="Allow search indexing" value={page.index} onChange={index => update({ index })}/>
    </section>}
    {active === 'shared' && <CalculatorSharedEditor site={site} change={change}/>}
  </div>;
}
