import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';
import {
  evaluateWeekendRainAlert,
  initialRainAlertSettings,
  isRainyForecast,
  parseCoveredPeriod,
  parseOpenMeteoDaily,
  rainAlertSettingsSchema,
  type DailyForecast,
} from '../src/lib/rain-alert';

const wednesday = new Date('2030-11-20T12:00:00-03:00'); // weekend: 2030-11-22 (sex), 23 (sab), 24 (dom)

test('parseOpenMeteoDaily converte payload diário do Open-Meteo com segurança', () => {
  const parsed = parseOpenMeteoDaily({
    daily: {
      time: ['2030-11-22', 'invalid', '2030-11-23'],
      weather_code: [61, 0, 80],
      precipitation_probability_max: [75, 10, 120],
      precipitation_sum: [5.4, 0, -2],
    },
  });
  assert.deepEqual(parsed, [
    { date: '2030-11-22', weatherCode: 61, rainProbability: 75, precipitationMm: 5.4 },
    { date: '2030-11-23', weatherCode: 80, rainProbability: 100, precipitationMm: 0 },
  ]);
  assert.deepEqual(parseOpenMeteoDaily(null), []);
});

test('isRainyForecast respeita limites configuráveis de probabilidade e milímetros', () => {
  assert.equal(
    isRainyForecast({ date: '2030-11-22', weatherCode: 2, rainProbability: 25, precipitationMm: 0.3 }),
    false,
  );
  assert.equal(
    isRainyForecast({ date: '2030-11-22', weatherCode: 3, rainProbability: 55, precipitationMm: 0.4 }),
    true,
  );
  assert.equal(
    isRainyForecast(
      { date: '2030-11-22', weatherCode: 3, rainProbability: 55, precipitationMm: 0.4 },
      { min_probability: 70, min_precipitation_mm: 5 },
    ),
    false,
  );
  assert.equal(
    isRainyForecast(
      { date: '2030-11-22', weatherCode: 2, rainProbability: 20, precipitationMm: 3.5 },
      { min_probability: 80, min_precipitation_mm: 3 },
    ),
    true,
  );
});

test('evaluateWeekendRainAlert destaca dias chuvosos do fim de semana e aponta para /cobertos?periodo=weekend', () => {
  const forecasts: DailyForecast[] = [
    { date: '2030-11-20', weatherCode: 63, rainProbability: 90, precipitationMm: 10 },
    { date: '2030-11-22', weatherCode: 2, rainProbability: 20, precipitationMm: 0 },
    { date: '2030-11-23', weatherCode: 63, rainProbability: 80, precipitationMm: 8.2 },
    { date: '2030-11-24', weatherCode: 80, rainProbability: 65, precipitationMm: 3.1 },
  ];
  const alert = evaluateWeekendRainAlert(forecasts, wednesday);
  assert.ok(alert);
  assert.equal(alert.kind, 'rain');
  assert.equal(alert.weekendStart, '2030-11-22');
  assert.equal(alert.maxProbability, 80);
  assert.equal(alert.headline, 'Previsão de chuva no sábado e no domingo');
  assert.equal(alert.detail, 'Até 80% de chance em Ipatinga');
  assert.equal(alert.targetHref, '/cobertos?periodo=weekend');
});

test('evaluateWeekendRainAlert exibe versão de sol quando modo = always e respeita off / placement', () => {
  const dry: DailyForecast[] = [
    { date: '2030-11-22', weatherCode: 1, rainProbability: 15, precipitationMm: 0 },
    { date: '2030-11-23', weatherCode: 0, rainProbability: 10, precipitationMm: 0 },
    { date: '2030-11-24', weatherCode: 0, rainProbability: 5, precipitationMm: 0 },
  ];
  const sunny = evaluateWeekendRainAlert(
    dry,
    wednesday,
    undefined,
    { ...initialRainAlertSettings, mode: 'always' },
    'home',
  );
  assert.ok(sunny);
  assert.equal(sunny.kind, 'sun');
  assert.equal(sunny.headline, 'Tempo firme neste fim de semana');
  assert.equal(sunny.targetHref, '/cobertos?periodo=weekend');

  assert.equal(
    evaluateWeekendRainAlert(dry, wednesday, undefined, { ...initialRainAlertSettings, mode: 'auto' }, 'home'),
    null,
  );
  assert.equal(
    evaluateWeekendRainAlert(dry, wednesday, undefined, { ...initialRainAlertSettings, mode: 'off' }, 'home'),
    null,
  );
  assert.equal(
    evaluateWeekendRainAlert(
      dry,
      wednesday,
      undefined,
      { ...initialRainAlertSettings, mode: 'always', show_on_home: false },
      'home',
    ),
    null,
  );
  assert.ok(
    evaluateWeekendRainAlert(
      dry,
      wednesday,
      undefined,
      { ...initialRainAlertSettings, mode: 'always', show_on_home: false, show_on_weekend: true },
      'weekend',
    ),
  );
});

test('evaluateWeekendRainAlert usa "hoje" quando já é sábado e ignora sexta passada', () => {
  const saturday = new Date('2030-11-23T10:00:00-03:00');
  const forecasts: DailyForecast[] = [
    { date: '2030-11-22', weatherCode: 65, rainProbability: 90, precipitationMm: 12 },
    { date: '2030-11-23', weatherCode: 61, rainProbability: 70, precipitationMm: 4 },
    { date: '2030-11-24', weatherCode: 1, rainProbability: 10, precipitationMm: 0 },
  ];
  const alert = evaluateWeekendRainAlert(forecasts, saturday);
  assert.ok(alert);
  assert.equal(alert.kind, 'rain');
  assert.equal(alert.headline, 'Previsão de chuva hoje');
  assert.equal(alert.rainyDays.length, 1);
});

test('parseCoveredPeriod e rainAlertSettingsSchema validam entradas corretamente', () => {
  assert.equal(parseCoveredPeriod('weekend'), 'weekend');
  assert.equal(parseCoveredPeriod('today'), 'today');
  assert.equal(parseCoveredPeriod('invalido'), 'all');
  assert.equal(parseCoveredPeriod(null), 'all');
  assert.equal(rainAlertSettingsSchema.safeParse(initialRainAlertSettings).success, true);
  assert.equal(rainAlertSettingsSchema.safeParse({ ...initialRainAlertSettings, min_probability: 5 }).success, false);
  assert.equal(rainAlertSettingsSchema.safeParse({ ...initialRainAlertSettings, mode: 'other' }).success, false);
});

test('Migration 030_rain_alert permite leitura pública, restringe escrita à administradora e confirma salvamento', async () => {
  const db = new PGlite();
  try {
    await db.exec(
      `create role anon; create role authenticated; create role service_role bypassrls; create schema auth; create table auth.users(id uuid primary key); create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$; grant usage on schema public,auth to anon,authenticated,service_role;`,
    );
    for (const name of [
      '001_initial.sql',
      '003_admin_totals.sql',
      '004_event_instagram.sql',
      '005_submissions_save_confirmation.sql',
      '006_private_save_permissions.sql',
      '030_rain_alert.sql',
    ]) {
      await db.exec(readFileSync('supabase/migrations/' + name, 'utf8'));
    }
    const save = (value: unknown) =>
      db.query<{ result: { settings: { mode: string; min_probability: number }; saved_at: string } }>(
        'select save_rain_alert($1) result',
        [JSON.stringify(value)],
      );

    await db.exec('set role anon');
    const rows = (await db.query<{ mode: string }>('select mode from site_rain_alert')).rows;
    assert.equal(rows.length, 1);
    assert.equal(rows[0].mode, 'always');
    await assert.rejects(() => save(initialRainAlertSettings));
    await assert.rejects(() => db.exec("update site_rain_alert set mode='off'"));

    await db.exec('reset role; set role authenticated');
    await assert.rejects(() => save(initialRainAlertSettings));

    await db.exec(
      "reset role; insert into auth.users values('00000000-0000-4000-8000-000000000001'); insert into admin_profiles(user_id,active) values('00000000-0000-4000-8000-000000000001',true); set role authenticated; select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000001',false)",
    );
    const receipt = (
      await save({
        ...initialRainAlertSettings,
        mode: 'auto',
        min_probability: 65,
        min_precipitation_mm: 3.5,
      })
    ).rows[0].result;
    assert.ok(receipt.saved_at);
    assert.equal(receipt.settings.mode, 'auto');
    assert.equal(receipt.settings.min_probability, 65);
    assert.equal(
      (await db.query<{ entity: string }>('select entity from admin_save_state')).rows[0].entity,
      'site_rain_alert',
    );
  } finally {
    await db.close();
  }
});
