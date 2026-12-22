import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  evaluateWeekendRainAlert,
  isRainyForecast,
  parseCoveredPeriod,
  parseOpenMeteoDaily,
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

test('isRainyForecast ignora chance baixa e detecta chuva relevante', () => {
  assert.equal(
    isRainyForecast({ date: '2030-11-22', weatherCode: 2, rainProbability: 25, precipitationMm: 0.3 }),
    false,
  );
  assert.equal(
    isRainyForecast({ date: '2030-11-22', weatherCode: 3, rainProbability: 55, precipitationMm: 0.4 }),
    true,
  );
  assert.equal(
    isRainyForecast({ date: '2030-11-22', weatherCode: 3, rainProbability: 30, precipitationMm: 2.5 }),
    true,
  );
  assert.equal(
    isRainyForecast({ date: '2030-11-22', weatherCode: 61, rainProbability: 40, precipitationMm: 0.6 }),
    true,
  );
});

test('evaluateWeekendRainAlert destaca dias chuvosos do fim de semana e aponta para /cobertos?periodo=weekend', () => {
  const forecasts: DailyForecast[] = [
    { date: '2030-11-20', weatherCode: 63, rainProbability: 90, precipitationMm: 10 }, // quarta (fora do fds)
    { date: '2030-11-22', weatherCode: 2, rainProbability: 20, precipitationMm: 0 }, // sexta seca
    { date: '2030-11-23', weatherCode: 63, rainProbability: 80, precipitationMm: 8.2 }, // sábado chuvoso
    { date: '2030-11-24', weatherCode: 80, rainProbability: 65, precipitationMm: 3.1 }, // domingo chuvoso
  ];
  const alert = evaluateWeekendRainAlert(forecasts, wednesday);
  assert.ok(alert);
  assert.equal(alert.weekendStart, '2030-11-22');
  assert.equal(alert.maxProbability, 80);
  assert.equal(alert.headline, 'Previsão de chuva no sábado e no domingo');
  assert.equal(alert.detail, 'Até 80% de chance em Ipatinga');
  assert.equal(alert.targetHref, '/cobertos?periodo=weekend');
});

test('evaluateWeekendRainAlert usa "hoje" quando já é sábado e ignora sexta passada', () => {
  const saturday = new Date('2030-11-23T10:00:00-03:00');
  const forecasts: DailyForecast[] = [
    { date: '2030-11-22', weatherCode: 65, rainProbability: 90, precipitationMm: 12 }, // ontem
    { date: '2030-11-23', weatherCode: 61, rainProbability: 70, precipitationMm: 4 }, // hoje
    { date: '2030-11-24', weatherCode: 1, rainProbability: 10, precipitationMm: 0 }, // domingo seco
  ];
  const alert = evaluateWeekendRainAlert(forecasts, saturday);
  assert.ok(alert);
  assert.equal(alert.headline, 'Previsão de chuva hoje');
  assert.equal(alert.rainyDays.length, 1);
});

test('evaluateWeekendRainAlert retorna null quando o fim de semana está seco ou fora da janela', () => {
  const dry: DailyForecast[] = [
    { date: '2030-11-22', weatherCode: 1, rainProbability: 15, precipitationMm: 0 },
    { date: '2030-11-23', weatherCode: 2, rainProbability: 20, precipitationMm: 0.2 },
    { date: '2030-11-24', weatherCode: 0, rainProbability: 5, precipitationMm: 0 },
  ];
  assert.equal(evaluateWeekendRainAlert(dry, wednesday), null);
  assert.equal(evaluateWeekendRainAlert(dry, wednesday, '2030-12-20'), null);
});

test('parseCoveredPeriod valida filtros de período aceitos em /cobertos', () => {
  assert.equal(parseCoveredPeriod('weekend'), 'weekend');
  assert.equal(parseCoveredPeriod('today'), 'today');
  assert.equal(parseCoveredPeriod('invalido'), 'all');
  assert.equal(parseCoveredPeriod(null), 'all');
});
