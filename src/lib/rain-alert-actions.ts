import type { SupabaseClient } from '@supabase/supabase-js';
import {
  initialRainAlertSettings,
  rainAlertSettingsSchema,
  type RainAlertSettings,
} from './rain-alert';

function isMissingTable(error: { code?: string; message?: string } | null): boolean {
  if (!error) return false;
  return (
    error.code === '42P01' ||
    error.code === 'PGRST205' ||
    Boolean(error.message?.includes('site_rain_alert'))
  );
}

export async function loadRainAlert(db: SupabaseClient, allowFallback = false) {
  const { data, error } = await db
    .from('site_rain_alert')
    .select(
      'mode,min_probability,min_precipitation_mm,show_on_home,show_on_weekend,updated_at',
    )
    .eq('singleton', true)
    .single();
  if (error) {
    if (allowFallback && isMissingTable(error)) {
      return { settings: initialRainAlertSettings, fallback: true };
    }
    throw error;
  }
  const parsed = rainAlertSettingsSchema.parse(data);
  return { settings: parsed as RainAlertSettings };
}

export async function saveRainAlert(db: SupabaseClient, body: unknown) {
  const settings = rainAlertSettingsSchema.parse(body);
  const { data, error } = await db.rpc('save_rain_alert', { p_data: settings });
  if (error) throw error;
  return data;
}
