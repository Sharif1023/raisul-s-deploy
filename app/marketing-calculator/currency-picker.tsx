'use client';

import {
  useEffect,
  useId,
  useRef,
  useState
} from 'react';

import {
  Check,
  ChevronDown,
  Search
} from 'lucide-react';

import {
  searchCurrencies
} from '../../lib/marketing-currencies';

export function CurrencyPicker({
  value,
  onChange
}:{
  value:string;
  onChange:(code:string)=>void;
}) {
  const [open,setOpen] = useState(false);
  const [query,setQuery] = useState('');

  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const id = useId();

  const results = searchCurrencies(query);

  function select(code:string) {
    onChange(code);
    setOpen(false);
    setQuery('');
    trigger.current?.focus();
  }

  useEffect(()=>{
    if (!open) return;

    input.current?.focus();

    function outside(event:PointerEvent) {
      if (
        event.target instanceof Node &&
        !root.current?.contains(event.target)
      ) {
        setOpen(false);
      }
    }

    document.addEventListener('pointerdown',outside);

    return ()=>{
      document.removeEventListener('pointerdown',outside);
    };
  },[open]);

  return (
    <div
      ref={root}
      className="rml-calc-currency rml-compact-currency"
      onBlur={event=>{
        if (
          event.relatedTarget instanceof Node &&
          !event.currentTarget.contains(event.relatedTarget)
        ) {
          setOpen(false);
        }
      }}
      onKeyDown={event=>{
        if(event.key==='Escape' && open) {
          event.preventDefault();
          setOpen(false);
          trigger.current?.focus();
        }
      }}
    >
      <label htmlFor={id+'-trigger'}>
        Currency
      </label>

      <button
        ref={trigger}
        id={id+'-trigger'}
        type="button"
        className="rml-compact-trigger"
        aria-expanded={open}
        aria-controls={open?id:undefined}
        aria-label={'Currency: '+value}
        onClick={()=>{
          setQuery('');
          setOpen(previous=>!previous);
        }}
      >
        {value}
        <ChevronDown size={13}/>
      </button>

      {open && (
        <div
          id={id}
          className="rml-compact-panel"
        >
          <div className="rml-compact-search">
            <Search size={14}/>

            <input
              ref={input}
              type="text"
              autoComplete="off"
              value={query}
              placeholder="Search currency..."
              aria-label="Search currency or country"
              onChange={event=>{
                setQuery(event.target.value);
              }}
              onKeyDown={event=>{
                if(event.key==='ArrowDown') {
                  event.preventDefault();
                  list.current
                    ?.querySelector('button')
                    ?.focus();
                }

                if(event.key==='Enter' && results[0]) {
                  event.preventDefault();
                  select(results[0].code);
                }
              }}
            />
          </div>

          <div
            className="rml-compact-list"
            ref={list}
            role="group"
            aria-label="Available currencies"
            onKeyDown={event=>{
              if(
                event.key!=='ArrowDown' &&
                event.key!=='ArrowUp'
              ) return;

              event.preventDefault();

              const buttons = Array.from(
                event.currentTarget.querySelectorAll('button')
              );

              const index = buttons.indexOf(
                document.activeElement as HTMLButtonElement
              );

              if(event.key==='ArrowUp' && index===0) {
                input.current?.focus();
                return;
              }

              buttons[
                index+(event.key==='ArrowDown'?1:-1)
              ]?.focus();
            }}
          >
            {results.map(currency=>(
              <button
                key={currency.code}
                type="button"
                aria-pressed={value===currency.code}
                className="rml-compact-option"
                onClick={()=>select(currency.code)}
              >
                <span>
                  {currency.code}
                </span>

                {value===currency.code && (
                  <Check size={13}/>
                )}
              </button>
            ))}

            {!results.length && (
              <div className="rml-compact-empty">
                No currency found.
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
