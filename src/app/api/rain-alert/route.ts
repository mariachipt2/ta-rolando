import { createClient } from '@supabase/supabase-js';
import { loadRainAlert } from '@/lib/rain-alert-actions';
import { initialRainAlertSettings } from '@/lib/rain-alert';

export async function GET() {
  try {
    const db = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
      { auth: { persistSession: false } },
    );
    return Response.json(await loadRainAlert(db, true), {
      headers: { 'Cache-Control': 'no-store' },
    });
  } catch {
    return Response.json(
      { settings: initialRainAlertSettings, fallback: true },
      { headers: { 'Cache-Control': 'no-store' } },
    );
  }
}
