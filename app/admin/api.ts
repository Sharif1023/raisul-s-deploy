'use client';
import { useCallback, useEffect, useState } from 'react';

export async function api<T = void>(path:string, method='GET', data?: unknown): Promise<T> {
  const response = await fetch('/api/admin'+path, {
    method, cache:'no-store', ...(data !== undefined ? { headers:{'Content-Type':'application/json'},body:JSON.stringify(data) } : {}),
  });
  if (response.status===204) return undefined as T;
  const result = await response.json().catch(()=>null);
  if (!response.ok) {
    if (typeof result?.error==='string') throw new Error(result.error);
    if (response.status===413) throw new Error('This request exceeds the deployment size limit.');
    if (response.status>=500) throw new Error(`The Admin API is temporarily unavailable (${response.status}).`);
    throw new Error(`Request failed (${response.status}).`);
  }
  if (!result || typeof result!=='object') throw new Error('The Admin API returned an unexpected response. Reload this page to continue.');
  return result as T;
}
export function useResource<T>(path:string) {
  const [value,setValue]=useState<T>();
  const [error,setError]=useState('');
  const [pending,setPending]=useState(true);
  const [key,setKey]=useState(0);
  const refresh=useCallback(()=>setKey((n)=>n+1),[]);
  useEffect(()=>{
    let active=true;
    setPending(true); setError('');
    api<T>(path).then((data)=>{if(active)setValue(data);})
      .catch((e)=>{if(active){setValue(undefined);setError(e.message);}})
      .finally(()=>{if(active)setPending(false);});
    return ()=>{active=false;};
  },[path,key]);
  return { value,setValue,error,pending,refresh };
}
export const date = (value:string | null | undefined) => value ? new Date(value).toLocaleString() : '—';
