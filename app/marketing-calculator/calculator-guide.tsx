import type { CalculatorKind } from '../../lib/marketing-calculator';
import type { CalculatorPageControls } from '../../lib/website-controls';

export function CalculatorGuide({ kind, settings, editing=false }: { kind: CalculatorKind; settings: CalculatorPageControls; editing?:boolean }) {
  const data = settings.guide;
  const faqId = kind + '-faqs';

        const faqPosition = Math.min(
            data.faqPosition ?? data.sections.length,
            data.sections.length
        );

        const items = [
            ...data.sections.slice(0,faqPosition),
            null,
            ...data.sections.slice(faqPosition)
        ];

        const faq = (
            <details key={faqId}
            id={faqId}
            name={'calculator-guide-' + kind}
            className="rml-calc-accordion-item"
            data-editor-area={editing?'calculator:faqs':undefined}
          >
            <summary>
              <span className="rml-calc-accordion-dot"/>

              <span className="rml-calc-accordion-title">
                {settings.faqHeading}
              </span>

              <span
                className="rml-calc-accordion-icon"
                aria-hidden="true"
              />
            </summary>

            <div className="rml-calc-answer">

              <div className="rml-calc-faq-list">
                {data.faqs.filter(item=>item.enabled!==false).map((item,index) => (
                  <details
                    key={index}
                    className="rml-calc-faq"
                  >
                    <summary>
                      <span>{item.question}</span>

                      <span
                        className="rml-calc-faq-icon"
                        aria-hidden="true"
                      />
                    </summary>

                    <p>{item.answer}</p>
                  </details>
                ))}
              </div>

            </div>
          </details>
        );

  return (
    <div className="rml-calc-guide rml-calc-guide-accordion" data-editor-area={editing?'calculator:guide':undefined}>

      <section
        className="rml-calc-toc"
        aria-labelledby="calculator-toc-title"
      >
        <h2 id="calculator-toc-title">
          {settings.guideHeading}
        </h2>

        <div className="rml-calc-accordion-list">

          {items.map(section => section===null ? (data.faqs.some(item=>item.enabled!==false)?faq:null) : section.enabled===false ? null : (
            <details
              key={section.id}
              id={section.id}
              name={'calculator-guide-' + kind}
              className="rml-calc-accordion-item"
            >
              <summary>
                <span className="rml-calc-accordion-dot"/>

                <span className="rml-calc-accordion-title">
                  {section.title}
                </span>

                <span
                  className="rml-calc-accordion-icon"
                  aria-hidden="true"
                />
              </summary>

              <div className="rml-calc-answer">

                {section.paragraphs.map((paragraph, i) => (
                  <p key={i}>{paragraph}</p>
                ))}

                {section.formula && (
                  <div className="rml-calc-guide-formula">
                    <small>{settings.formulaLabel}</small>
                    <strong>{section.formula}</strong>
                  </div>
                )}

                {section.example && (
                  <div className="rml-calc-guide-example">
                    <small>{settings.exampleLabel}</small>
                    <strong>{section.example}</strong>
                  </div>
                )}

                {!!section.points?.length && (
                  <ul className="rml-calc-guide-points">
                    {section.points.map((point,index) => (
                      <li key={index}>{point}</li>
                    ))}
                  </ul>
                )}

                {section.id.startsWith('how-to-use') && (
                  <a
                    className="rml-calc-text-link"
                    href="#marketing-calculator-inputs"
                  >
                    {settings.guideTryLabel}
                    <span aria-hidden="true">&#8593;</span>
                  </a>
                )}

              </div>
            </details>
          ))}

          </div>
      </section>
    </div>
  );
}
