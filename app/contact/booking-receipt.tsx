'use client';

import { useEffect, useState, type CSSProperties } from 'react';
import {
  ArrowLeft,
  CalendarDays,
  CircleCheck,
  CircleHelp,
  Clock3,
  LoaderCircle,
  Mail
} from 'lucide-react';

import { formatBookingDateTime } from '../../lib/contact';
import './booking-receipt-premium.css';

export type PublicBookingReceipt = {
  reference: string;
  slot: string | null;
  timeZone: string;
  hour12: boolean;
  message: string;
  verifyEmail: boolean;
};

export function BookingConfirmationLayout({
  logo,mode,switcher,themeStyles
}:{
  logo:string;
  mode:'light'|'dark';
  switcher:boolean;
  themeStyles:Record<'light'|'dark',CSSProperties>;
}) {

  const [activeMode,setActiveMode]=useState(mode);

  useEffect(()=>{
    try {
      const saved=localStorage.getItem(
        'raisuls-marketing-lab-mode'
      );

      setActiveMode(
        switcher&&(saved==='light'||saved==='dark')
          ? saved
          : mode
      );

    } catch {
      setActiveMode(mode);
    }
  },[mode,switcher]);

  return (
    <main
      className="rml-booking-confirmation-page"
      style={themeStyles[activeMode]}
    >
      <section
        className="rml-booking-confirmation-content"
        aria-labelledby="email-confirmation-title"
      >

        <a className="rml-booking-confirmation-brand" href="/">
          <img src={logo} alt="Raisul's Marketing Lab"/>
        </a>

        <BookingReceiptView/>

      </section>
    </main>
  );
}

export function BookingReceiptView({
  receipt
}:{
  receipt?:PublicBookingReceipt
}) {

  const [saved,setSaved]=
    useState<PublicBookingReceipt|null>();

  useEffect(()=>{
    if(receipt)return;

    try {
      setSaved(JSON.parse(
        sessionStorage.getItem('rml-booking-receipt')
        ?? 'null'
      ));
    } catch {
      setSaved(null);
    }

  },[receipt]);

  const booking=receipt??saved;
  const loading=!booking&&saved===undefined;

  const title=booking?.slot
    ? 'Consultation confirmed'
    : booking
      ? 'Enquiry received'
      : loading
        ? 'Loading confirmation'
        : 'Booking confirmation';

  return (
    <div className="rml-booking-receipt">

      <header className="rml-receipt-heading" role="status">

        <div
          className="rml-receipt-icon"
          data-success={Boolean(booking)||undefined}
        >
          {booking
            ? <CircleCheck size={36} aria-hidden="true"/>
            : loading
              ? <LoaderCircle size={30} aria-hidden="true"/>
              : <CircleHelp size={32} aria-hidden="true"/>
          }
        </div>

        <h1 id="email-confirmation-title">{title}</h1>

        <p>
          {booking
            ? booking.slot
              ? 'Your 30-minute consultation is reserved.'
              : booking.message
            : loading
              ? 'Retrieving your booking details...'
              : 'Booking details are available in the browser tab where you submitted your request.'
          }
        </p>

      </header>

      {booking&&(
        <dl className="rml-receipt-summary">

          {booking.slot&&<>
            <div>
              <dt>
                <CalendarDays size={18} aria-hidden="true"/>
                Date and time
              </dt>

              <dd>
                {formatBookingDateTime(
                  booking.slot,
                  booking.timeZone,
                  booking.hour12
                )}

                <small>
                  {booking.timeZone.replaceAll('_',' ')}
                </small>
              </dd>
            </div>

            <div>
              <dt>
                <Clock3 size={18} aria-hidden="true"/>
                Duration
              </dt>
              <dd>30 minutes</dd>
            </div>
          </>}

          <div>
            <dt>
              {booking.slot
                ? 'Booking reference'
                : 'Enquiry reference'}
            </dt>

            <dd>{booking.reference.toUpperCase()}</dd>
          </div>

        </dl>
      )}

      {booking?.verifyEmail&&(
        <p className="rml-receipt-notice">
          <Mail size={19} aria-hidden="true"/>
          <span>
            Check your inbox for a link to verify your email address.
          </span>
        </p>
      )}

      <div className="rml-receipt-actions">
        <a
          className="rml-page-button rml-page-button-primary"
          href="/"
        >
          <ArrowLeft size={17} aria-hidden="true"/>
          Return to website
        </a>
      </div>

    </div>
  );
}
