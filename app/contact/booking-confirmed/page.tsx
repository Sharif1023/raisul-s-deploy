import type { Metadata } from 'next';
import type { CSSProperties } from 'react';

import { publicSite } from '../../../lib/server-api';
import { fonts, palettesFor } from '../../../lib/site';
import { BookingConfirmationLayout } from '../booking-receipt';

export const dynamic='force-dynamic';

export const metadata:Metadata={
  title:'Booking confirmation | Raisul Marketing Lab',
  robots:{index:false,follow:false},
};

export default async function BookingConfirmationPage() {

  const site=await publicSite();
  const appearance=site.appearance;
  const palette=palettesFor(appearance)[appearance.theme];

  const themeStyle=(mode:'light'|'dark')=>({

    ...palette.modes[mode].values,
    ...palette.style,

    '--body-font':fonts[appearance.bodyFont],

    '--heading-font':
      appearance.headingFont==='theme'
        ? palette.style['--heading-font']||fonts.manrope
        : fonts[appearance.headingFont],

    colorScheme:mode,

  } as CSSProperties);

  return <BookingConfirmationLayout

    logo={
      site.fields['shared.logo']
      || '/assets/images/logo.png'
    }

    mode={appearance.mode}
    switcher={appearance.switcher}

    themeStyles={{
      light:themeStyle('light'),
      dark:themeStyle('dark')
    }}

  />;
}
