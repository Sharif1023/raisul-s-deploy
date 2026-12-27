'use client';
import { defaultWebsiteControls, enabledCalculators, type CalculatorControls } from '../lib/website-controls';

import { useEffect, useRef } from 'react';
import { usePathname } from 'next/navigation';
import { Calculator, ChevronRight } from 'lucide-react';

import {
  calculatorPath
} from '../lib/marketing-calculator';

export function MarketingCalculatorMenu({ className = '', bottom = false, settings=defaultWebsiteControls().calculators }: {className?:string;bottom?:boolean;settings?:CalculatorControls}) {
  const menu = useRef<HTMLDetailsElement>(null);
  const hovered = useRef(false);
  const pathname = usePathname() ?? '';

  const active = enabledCalculators(settings).some(
    kind => pathname === calculatorPath(kind)
  );

  useEffect(() => {
    if (menu.current) menu.current.open = false;
    hovered.current = false;
  }, [pathname]);

  useEffect(() => {
    const close = (event: Event) => {
      if (
        menu.current?.open &&
        event.target instanceof Node &&
        !menu.current.contains(event.target)
      ) {
        menu.current.open = false;
        hovered.current = false;
      }
    };

    const escape = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && menu.current?.open) {
        menu.current.open = false;
        hovered.current = false;
        menu.current.querySelector('summary')?.focus();
      }
    };

    document.addEventListener('pointerdown', close);
    document.addEventListener('focusin', close);
    document.addEventListener('keydown', escape);

    return () => {
      document.removeEventListener('pointerdown', close);
      document.removeEventListener('focusin', close);
      document.removeEventListener('keydown', escape);
    };
  }, []);

  if(!enabledCalculators(settings).length)return null;
  return (
    <details
      ref={menu}
      className={
        bottom
          ? 'rml-mobile-services rml-calculator-menu rml-calculator-menu-bottom'
          : 'rml-service-nav rml-calculator-menu'
      }
      onPointerEnter={event => {
        if (
          !bottom &&
          event.pointerType === 'mouse' &&
          matchMedia('(hover: hover) and (min-width: 951px)').matches &&
          !event.currentTarget.open
        ) {
          event.currentTarget.open = true;
          hovered.current = true;
        }
      }}
      onPointerLeave={event => {
        if (
          !bottom &&
          event.pointerType === 'mouse' &&
          !event.currentTarget.contains(document.activeElement)
        ) {
          event.currentTarget.open = false;
          hovered.current = false;
        }
      }}
    >
      <summary
        aria-label={settings.menuLabel}
        className={
          bottom
            ? 'rml-mobile-service-trigger'
            : className + (active ? ' active' : '')
        }
        data-active={active ? '' : undefined}
        onClick={event => {
          if (hovered.current && menu.current?.open) {
            event.preventDefault();
          }
          hovered.current = false;
        }}
      >
        {bottom && <Calculator size={20} strokeWidth={1.8}/>}
        {bottom
          ? <span className="rml-calc-mobile-label">{settings.mobileLabel}</span>
          : settings.menuLabel}

        <span className={
          bottom
            ? 'rml-mobile-service-chevron'
            : 'rml-service-chevron'
        } aria-hidden="true"/>
      </summary>

      <ul
        className={bottom ? 'rml-mobile-service-list' : undefined}
        aria-label="Marketing Calculator pages"
      >
        {enabledCalculators(settings).map(kind => (
          <li key={kind}>
            <a
              href={calculatorPath(kind)}
              aria-current={
                pathname === calculatorPath(kind)
                  ? 'page'
                  : undefined
              }
              onClick={() => {
                if (menu.current) menu.current.open = false;
              }}
            >
              <span>{/^(ROAS|ROI)$/i.test(settings[kind].navLabel.trim()) ? settings[kind].navLabel + " Calculator" : settings[kind].navLabel}</span>
              {bottom && <ChevronRight size={16}/>}
            </a>
          </li>
        ))}
      </ul>
    </details>
  );
}
