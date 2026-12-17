import { cookies } from 'next/headers';
import { adminSessionCookieName } from '../../lib/admin-entry';
import { secureSite } from '../../lib/deployment';
import Dashboard from './dashboard';
import '../reviews.css';
import './admin.css';
export const metadata={title:'Raisul’s Marketing Lab Admin',robots:{index:false,follow:false}};
export const dynamic='force-dynamic';
export default async function AdminPage() {
  const checkSession=(await cookies()).has(adminSessionCookieName(secureSite()));
  return <Dashboard checkSession={checkSession}/>;
}
