import test from 'node:test';
import assert from 'node:assert/strict';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { initialSite, siteSchema } from '../lib/site';
import { defaultWebsiteControls, websiteControlsSchema, websiteControlCss } from '../lib/website-controls';
import { CalculatorGuide } from '../app/marketing-calculator/calculator-guide';
import { CalculatorPageView } from '../app/marketing-calculator/calculator-page-view';
import { CalculatorEditor } from '../app/admin/calculator-editor';

test('legacy calculator content gains controls without replacing saved copy or guide content', () => {
  const current = defaultWebsiteControls();
  const { labels, ctaHref, faqHeading, formulaLabel, exampleLabel, guideTryLabel, ...legacyPage } = current.calculators.roas;
  legacyPage.title = 'My saved ROAS title';
  legacyPage.guide.sections = [{ id: 'saved-guide', title: 'Saved guide', paragraphs: ['My saved explanation.'] }];
  const parsed = websiteControlsSchema.parse({ ...current, calculators: { ...current.calculators, roas: legacyPage } });
  assert.equal(parsed.calculators.roas.title, 'My saved ROAS title');
  assert.deepEqual(parsed.calculators.roas.guide.sections, legacyPage.guide.sections);
  assert.equal(parsed.calculators.roas.labels.inputHeading, 'Campaign Details');
  assert.equal(parsed.calculators.roas.ctaHref, '/contact');
});

test('calculator guide removal and visibility survive a save/read round trip', () => {
  const controls = defaultWebsiteControls();
  controls.calculators.roas.guide = { sections: [], faqs: [] };
  const saved = siteSchema.parse({ ...initialSite, websiteControls: controls });
  assert.deepEqual(saved.websiteControls.calculators.roas.guide, { sections: [], faqs: [] });
  const empty = renderToStaticMarkup(createElement(CalculatorGuide, { kind: 'roas', settings: saved.websiteControls.calculators.roas }));
  assert.doesNotMatch(empty, /<details/);
  controls.calculators.roas.guide = { sections: [
    { id: 'hidden', title: 'Hidden section', paragraphs: [], enabled: false },
    { id: 'shown', title: 'Shown section', paragraphs: ['Visible answer.'] },
  ], faqs: [{ question: 'Hidden FAQ?', answer: 'Hidden answer.', enabled: false }] };
  const html = renderToStaticMarkup(createElement(CalculatorGuide, { kind: 'roas', settings: controls.calculators.roas }));
  assert.match(html, /Shown section/);
  assert.doesNotMatch(html, /Hidden section|Hidden FAQ\?|Hidden answer\./);
});

test('calculator page uses draft copy, link and selection markers through its real public renderer', () => {
  const site = structuredClone(initialSite);
  const page = site.websiteControls.calculators.roi;
  page.title = 'Campaign return';
  page.labels.inputHeading = 'Enter campaign costs';
  page.labels.resultHeading = 'Campaign outcome';
  page.ctaLabel = 'Discuss a campaign';
  page.ctaHref = '/contact?source=roi';
  const validated = siteSchema.parse(site);
  const publicHtml = renderToStaticMarkup(createElement(CalculatorPageView, { site: validated, kind: 'roi', preview: true }));
  assert.match(publicHtml, /Campaign return/);
  assert.match(publicHtml, /Enter campaign costs/);
  assert.match(publicHtml, /Campaign outcome/);
  assert.match(publicHtml, /href="\/contact\?source=roi"/);
  assert.doesNotMatch(publicHtml, /data-editor-area="calculator:/);
  const editorHtml = renderToStaticMarkup(createElement(CalculatorPageView, { site: validated, kind: 'roi', preview: true, editing: true }));
  for (const section of ['hero', 'calculator', 'guide', 'faqs', 'cta']) assert.ok(editorHtml.includes('data-editor-area="calculator:'+section+'"'));
});

test('calculator destinations and content limits are validated before saving', () => {
  const controls = defaultWebsiteControls();
  controls.calculators.roas.ctaHref = 'javascript:alert(1)';
  assert.equal(websiteControlsSchema.safeParse(controls).success, false);
  controls.calculators.roas.ctaHref = '/contact';
  controls.calculators.roas.guide.sections = Array.from({ length: 13 }, (_, index) => ({ id: 'section-'+index, title: 'Section', paragraphs: [] }));
  assert.equal(websiteControlsSchema.safeParse(controls).success, false);
});

test('read-only calculator inspector does not expose editing fields', () => {
  const html = renderToStaticMarkup(createElement(CalculatorEditor, { site: initialSite, kind: 'roas', change: () => {}, canEditContent: false, canEditSeo: false }));
  assert.doesNotMatch(html, /<(?:input|textarea|select)\b/);
});

test('motion upgrades to its prior effective speeds once and then honors edits', () => {
  const { motionVersion, ...legacy } = defaultWebsiteControls();
  legacy.reviewSeconds = 8;
  legacy.carouselSeconds = 3;
  legacy.green = '#123456';
  const migrated = websiteControlsSchema.parse(legacy);
  assert.equal(migrated.reviewSeconds, 6);
  assert.equal(migrated.carouselSeconds, 2);
  assert.equal(migrated.green, '#123456');
  assert.equal(migrated.motionVersion, 1);
  assert.equal(websiteControlCss(migrated)['--rml-managed-review-seconds'], '6s');
  const edited = websiteControlsSchema.parse({ ...migrated, reviewSeconds: 12, carouselSeconds: 5 });
  assert.equal(edited.reviewSeconds, 12);
  assert.equal(edited.carouselSeconds, 5);
  assert.equal(websiteControlCss(edited)['--rml-managed-review-seconds'], '12s');
});
