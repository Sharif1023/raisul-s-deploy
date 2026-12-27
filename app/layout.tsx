import './fonts.css';
import './global.css';
import './site-designs.css';
import './site-actions.css';
import './detail-page.css';
import './public-motion.css';
import './website-controls.css';
import './shared-cta.css';
import { Suspense } from 'react';
import { PublicNavigationController } from './public-navigation';
import design from '../generated/design.json';

export const metadata = { icons:{icon:'/assets/optimized/logo-394.webp'} };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return <html lang="en" className={design.htmlClass} suppressHydrationWarning>
    <body className={design.bodyClass}>{children}<Suspense fallback={null}><PublicNavigationController/></Suspense></body>
  </html>;
}
