import { defaultAdminEntry, resolveAdminEntry } from './admin-entry';
import { functionRuntime } from './deployment';

export async function adminEntryStatus(entry:string) {
  try {
    if (functionRuntime) {
      const {rows}=await import('../server/db');
      const [setting]=await rows<{login_slug:string}>('SELECT login_slug FROM admin_settings WHERE id=1');
      const activeEntry=setting?resolveAdminEntry(setting.login_slug):defaultAdminEntry;
      return entry===activeEntry?204:404;
    }
    const api=process.env.INTERNAL_API_URL||`http://127.0.0.1:${process.env.API_PORT||'4000'}`;
    return (await fetch(api+'/internal/admin-entry/'+encodeURIComponent(entry),{
      cache:'no-store',signal:AbortSignal.timeout(2000),
    })).status;
  } catch { return 503; }
}
