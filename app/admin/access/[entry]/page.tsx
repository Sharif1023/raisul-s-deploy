import { notFound } from 'next/navigation';
import { adminEntrySchema, defaultAdminEntry } from '../../../../lib/admin-entry';
import { adminEntryStatus } from '../../../../lib/server-admin-entry';
import AdminPage, { metadata as adminMetadata } from '../../page';

export const dynamic = 'force-dynamic';
export const metadata = adminMetadata;

export default async function CustomAdminPage({ params }: { params: Promise<{entry:string}> }) {
  const {entry}=await params;
  if (entry===defaultAdminEntry || !adminEntrySchema.safeParse(entry).success || await adminEntryStatus(entry)!==204) notFound();
  return <AdminPage/>;
}
