import { formatInTimeZone } from 'date-fns-tz';
import { ptBR } from 'date-fns/locale';
import type { Event } from './types';
import { day, eventTime, TZ } from './dates';
import { shiftDay, weekendEvents } from './weekend';
import { storyHome } from './program-story';
import { request } from './transport';
import { themeActive, type ThemeData } from './special-theme';

export type ArtFormat = 'story' | 'feed';
export type WeekendDayKey = 'fri' | 'sat' | 'sun';
export type ArtThemeKey =
  | 'default'
  | 'gta'
  | 'santinhas'
  | 'christmas'
  | 'newyear'
  | 'halloween'
  | 'ice'
  | 'muertos';

export const ART_DIMENSIONS: Record<ArtFormat, { width: number; height: number; label: string }> = {
  story: { width: 1080, height: 1920, label: 'Stories (1080 × 1920)' },
  feed: { width: 1080, height: 1350, label: 'Feed Carrossel (1080 × 1350)' },
};

export interface ArtThemePalette {
  key: ArtThemeKey;
  label: string;
  tag: string;
  bgStops: [string, string, string];
  glowA: string;
  glowB: string;
  accent: string;
  accentSoft: string;
  cardBg: string;
  cardBorder: string;
  photoBg: string;
  titleColor: string;
  metaColor: string;
  mutedColor: string;
}

export const ART_THEMES: Record<ArtThemeKey, ArtThemePalette> = {
  default: {
    key: 'default',
    label: 'Padrão Tá Rolando',
    tag: 'IPATINGA · MG',
    bgStops: ['#25133b', '#11101d', '#070e17'],
    glowA: 'rgba(179, 255, 74, 0.14)',
    glowB: 'rgba(139, 92, 246, 0.22)',
    accent: '#b3ff4a',
    accentSoft: '#d6c6f5',
    cardBg: 'rgba(33, 29, 48, 0.92)',
    cardBorder: 'rgba(255, 255, 255, 0.12)',
    photoBg: '#34274c',
    titleColor: '#ffffff',
    metaColor: '#e2d7fa',
    mutedColor: '#c9c4d7',
  },
  gta: {
    key: 'gta',
    label: 'GTA VI / Vice City',
    tag: 'EDIÇÃO VICE CITY · IPATINGA',
    bgStops: ['#2c0a3d', '#5d1852', '#0f1630'],
    glowA: 'rgba(255, 94, 196, 0.28)',
    glowB: 'rgba(78, 242, 255, 0.2)',
    accent: '#ff6ad5',
    accentSoft: '#72f5ff',
    cardBg: 'rgba(24, 15, 42, 0.88)',
    cardBorder: 'rgba(255, 106, 213, 0.35)',
    photoBg: '#3f154c',
    titleColor: '#fff7fd',
    metaColor: '#9cf6ff',
    mutedColor: '#e6c5e8',
  },
  santinhas: {
    key: 'santinhas',
    label: 'Santinhas do Pau Oco',
    tag: 'ESPECIAL SANTINHAS · IPATINGA',
    bgStops: ['#320d1d', '#1c0914', '#0e060b'],
    glowA: 'rgba(244, 200, 106, 0.22)',
    glowB: 'rgba(225, 72, 118, 0.2)',
    accent: '#f4c86a',
    accentSoft: '#ffb4c8',
    cardBg: 'rgba(42, 17, 29, 0.9)',
    cardBorder: 'rgba(244, 200, 106, 0.3)',
    photoBg: '#4c1b30',
    titleColor: '#fff8ec',
    metaColor: '#ffd996',
    mutedColor: '#e7cbd4',
  },
  christmas: {
    key: 'christmas',
    label: 'Natal',
    tag: 'ESPECIAL DE NATAL · IPATINGA',
    bgStops: ['#2a0d12', '#122118', '#08120d'],
    glowA: 'rgba(245, 196, 81, 0.2)',
    glowB: 'rgba(220, 62, 62, 0.2)',
    accent: '#f5c451',
    accentSoft: '#b8f0c8',
    cardBg: 'rgba(26, 35, 29, 0.9)',
    cardBorder: 'rgba(245, 196, 81, 0.28)',
    photoBg: '#3b191d',
    titleColor: '#fffaf0',
    metaColor: '#f6d88b',
    mutedColor: '#d0ddd3',
  },
  newyear: {
    key: 'newyear',
    label: 'Ano Novo',
    tag: 'RÉVEILLON · IPATINGA',
    bgStops: ['#1b1829', '#121322', '#090a12'],
    glowA: 'rgba(247, 215, 126, 0.22)',
    glowB: 'rgba(147, 197, 253, 0.16)',
    accent: '#f7d77e',
    accentSoft: '#dbeafe',
    cardBg: 'rgba(28, 29, 44, 0.9)',
    cardBorder: 'rgba(247, 215, 126, 0.3)',
    photoBg: '#2e2b45',
    titleColor: '#ffffff',
    metaColor: '#fae5a8',
    mutedColor: '#d2d5e5',
  },
  halloween: {
    key: 'halloween',
    label: 'Halloween',
    tag: 'ESPECIAL HALLOWEEN · IPATINGA',
    bgStops: ['#240e29', '#160d1b', '#0b080e'],
    glowA: 'rgba(255, 138, 43, 0.24)',
    glowB: 'rgba(168, 85, 247, 0.2)',
    accent: '#ff9233',
    accentSoft: '#d8b4fe',
    cardBg: 'rgba(32, 20, 38, 0.92)',
    cardBorder: 'rgba(255, 146, 51, 0.32)',
    photoBg: '#3d1f3a',
    titleColor: '#fff7ed',
    metaColor: '#fdba74',
    mutedColor: '#d6c6dc',
  },
  ice: {
    key: 'ice',
    label: 'Gelo / Frozen',
    tag: 'EDIÇÃO INVERNO · IPATINGA',
    bgStops: ['#0d253f', '#0d1a2e', '#070f1d'],
    glowA: 'rgba(125, 211, 252, 0.24)',
    glowB: 'rgba(186, 230, 253, 0.16)',
    accent: '#7dd3fc',
    accentSoft: '#e0f2fe',
    cardBg: 'rgba(18, 36, 58, 0.9)',
    cardBorder: 'rgba(125, 211, 252, 0.3)',
    photoBg: '#1c3e61',
    titleColor: '#f0f9ff',
    metaColor: '#bae6fd',
    mutedColor: '#c3d9ea',
  },
  muertos: {
    key: 'muertos',
    label: 'Día de los Muertos',
    tag: 'ESPECIAL · IPATINGA',
    bgStops: ['#2b0f2f', '#191026', '#0d0816'],
    glowA: 'rgba(251, 146, 60, 0.24)',
    glowB: 'rgba(236, 72, 153, 0.22)',
    accent: '#fbbf24',
    accentSoft: '#f9a8d4',
    cardBg: 'rgba(38, 20, 48, 0.9)',
    cardBorder: 'rgba(251, 191, 36, 0.3)',
    photoBg: '#4c1d4b',
    titleColor: '#fffbeb',
    metaColor: '#fde68a',
    mutedColor: '#e2cbe3',
  },
};

export function resolveActiveStoryTheme(
  themeData: ThemeData | null | undefined,
  now: Date,
): ArtThemeKey {
  if (!themeData) return 'default';
  if (themeActive(themeData.settings, themeData.event, now)) {
    const key = themeData.settings.theme;
    if (key in ART_THEMES) return key as ArtThemeKey;
  }
  return 'default';
}

export interface WeekendArtSlide {
  id: string;
  dayKey: WeekendDayKey;
  date: string;
  dayTitle: string;
  dateLabel: string;
  partIndex: number;
  partTotal: number;
  events: Event[];
}

const DAY_META: { key: WeekendDayKey; offset: number; title: string }[] = [
  { key: 'fri', offset: 0, title: 'SEXTA-FEIRA' },
  { key: 'sat', offset: 1, title: 'SÁBADO' },
  { key: 'sun', offset: 2, title: 'DOMINGO' },
];

export function buildWeekendArtSlides(
  events: Event[],
  start: string,
  now: Date,
  options: {
    days?: WeekendDayKey[];
    excludedIds?: Set<string>;
    maxPerCard?: number;
  } = {},
): WeekendArtSlide[] {
  const activeDays = new Set<WeekendDayKey>(options.days || ['fri', 'sat', 'sun']);
  const excluded = options.excludedIds || new Set<string>();
  const maxPerCard = Math.max(1, Math.min(4, options.maxPerCard ?? 3));

  const selected = weekendEvents(events, start, now).filter(
    (event) => !excluded.has(event.id),
  );

  const slides: WeekendArtSlide[] = [];

  for (const meta of DAY_META) {
    if (!activeDays.has(meta.key)) continue;
    const date = shiftDay(start, meta.offset);
    const items = selected.filter(
      (event) => (day(event.starts_at) < start ? start : day(event.starts_at)) === date,
    );
    if (!items.length) continue;

    const dateLabel = formatInTimeZone(date + 'T12:00:00Z', TZ, 'dd/MM');
    const chunks: Event[][] = [];
    for (let i = 0; i < items.length; i += maxPerCard) {
      chunks.push(items.slice(i, i + maxPerCard));
    }

    chunks.forEach((chunk, index) => {
      slides.push({
        id: `${date}-${index + 1}`,
        dayKey: meta.key,
        date,
        dayTitle: meta.title,
        dateLabel,
        partIndex: index + 1,
        partTotal: chunks.length,
        events: chunk,
      });
    });
  }

  return slides;
}

export function buildInstagramCaption(
  slides: WeekendArtSlide[],
  start: string,
  link: string,
  headline = 'Agenda do fim de semana em Ipatinga',
): string {
  const end = shiftDay(start, 2);
  const range = `${formatInTimeZone(start + 'T12:00:00Z', TZ, 'dd/MM')} a ${formatInTimeZone(end + 'T12:00:00Z', TZ, 'dd/MM')}`;
  const byDay = new Map<string, Event[]>();
  for (const slide of slides) {
    const current = byDay.get(slide.date) || [];
    current.push(...slide.events);
    byDay.set(slide.date, current);
  }

  const lines: string[] = [`${headline} (${range})`, ''];
  for (const [date, items] of byDay.entries()) {
    const heading = formatInTimeZone(date + 'T12:00:00Z', TZ, "EEEE · dd/MM", {
      locale: ptBR,
    });
    lines.push(heading.toLocaleUpperCase('pt-BR'));
    for (const event of items) {
      const price = event.is_free
        ? 'Gratuito'
        : event.price?.trim() || 'Consulte valores';
      lines.push(
        `- ${event.title} · ${eventTime(event)} · ${event.venue_name} (${price})`,
      );
    }
    lines.push('');
  }

  lines.push(`Programação completa e atualizações em: ${storyHome(link)}`);
  lines.push('#TaRolandoIpatinga #Ipatinga #ValeDoAco #AgendaIpatinga #FimDeSemana');
  return lines.join('\n');
}

function writeWrapped(
  ctx: CanvasRenderingContext2D,
  value: string,
  x: number,
  y: number,
  width: number,
  size: number,
  maxLines: number,
  color: string,
  weight = 600,
) {
  ctx.font = `${weight} ${size}px Arial, sans-serif`;
  const rows: string[] = [];
  let line = '';
  for (const word of value.replace(/\s+/g, ' ').trim().split(' ')) {
    if (line && ctx.measureText(line + ' ' + word).width > width) {
      rows.push(line);
      line = '';
    }
    for (const char of (line ? ' ' : '') + word) {
      if (ctx.measureText(line + char).width > width && line) {
        rows.push(line);
        line = '';
      }
      line += char;
    }
  }
  if (line) rows.push(line);
  if (rows.length > maxLines) {
    let last = rows[maxLines - 1];
    while (last && ctx.measureText(last + '…').width > width) {
      last = last.slice(0, -1);
    }
    rows[maxLines - 1] = last + '…';
  }
  ctx.fillStyle = color;
  rows.slice(0, maxLines).forEach((row, i) => {
    ctx.fillText(row, x, y + i * size * 1.22);
  });
}

type LoadedPhoto = { img: HTMLImageElement; revoke?: () => void };

function loadDirectImage(url: string, anonymous: boolean): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    let done = false;
    const finish = (value: HTMLImageElement | null) => {
      if (done) return;
      done = true;
      clearTimeout(timer);
      resolve(value);
    };
    const timer = setTimeout(() => {
      finish(null);
      img.src = '';
    }, 8000);
    if (anonymous) img.crossOrigin = 'anonymous';
    img.onload = () => finish(img);
    img.onerror = () => finish(null);
    img.src = url;
  });
}

async function loadImage(url: string): Promise<LoadedPhoto | null> {
  const direct = await loadDirectImage(url, true);
  if (direct) return { img: direct };

  // Fallback para imagens externas sem CORS (ex.: socialyte.com.br) via proxy autenticado do admin
  try {
    const response = await request('/api/admin/image-proxy', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ url }),
    });
    if (!response.ok) return null;
    const blob = await response.blob();
    if (!blob.size) return null;
    const objectUrl = URL.createObjectURL(blob);
    const proxied = await loadDirectImage(objectUrl, false);
    if (!proxied) {
      URL.revokeObjectURL(objectUrl);
      return null;
    }
    return { img: proxied, revoke: () => URL.revokeObjectURL(objectUrl) };
  } catch {
    return null;
  }
}

function drawRoundedBox(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
  fill: string,
  stroke?: string,
) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  ctx.fillStyle = fill;
  ctx.fill();
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 2;
    ctx.stroke();
  }
}

export async function renderWeekendArtSlide(
  slide: WeekendArtSlide,
  options: {
    format: ArtFormat;
    themeKey: ArtThemeKey;
    subtitle: string;
    link: string;
    slideIndex: number;
    slideTotal: number;
  },
): Promise<{ blob: Blob; missingPhotos: number }> {
  const { width, height } = ART_DIMENSIONS[options.format];
  const palette = ART_THEMES[options.themeKey] || ART_THEMES.default;
  const isStory = options.format === 'story';

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw Error('Seu navegador não conseguiu criar a imagem.');

  // Fundo temático + glows suaves
  const bg = ctx.createLinearGradient(0, 0, width, height);
  bg.addColorStop(0, palette.bgStops[0]);
  bg.addColorStop(0.5, palette.bgStops[1]);
  bg.addColorStop(1, palette.bgStops[2]);
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);

  const glow1 = ctx.createRadialGradient(width * 0.85, height * 0.12, 20, width * 0.85, height * 0.12, 520);
  glow1.addColorStop(0, palette.glowA);
  glow1.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = glow1;
  ctx.fillRect(0, 0, width, height);

  const glow2 = ctx.createRadialGradient(width * 0.15, height * 0.82, 20, width * 0.15, height * 0.82, 560);
  glow2.addColorStop(0, palette.glowB);
  glow2.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = glow2;
  ctx.fillRect(0, 0, width, height);

  // Marca tá rolando + indicador de página
  const topY = isStory ? 136 : 84;
  ctx.strokeStyle = palette.accent;
  ctx.lineWidth = 5;
  for (const r of [13, 25, 37]) {
    ctx.beginPath();
    ctx.arc(92, topY, r, -0.85, 0.85);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(92, topY, r, Math.PI - 0.85, Math.PI + 0.85);
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.arc(92, topY, 5, 0, Math.PI * 2);
  ctx.fillStyle = palette.accent;
  ctx.fill();

  writeWrapped(ctx, 'tá rolando', 150, topY + 16, 560, 50, 1, palette.titleColor, 800);
  writeWrapped(
    ctx,
    `${options.slideIndex + 1} / ${options.slideTotal}`,
    880,
    topY + 10,
    130,
    24,
    1,
    palette.accentSoft,
    700,
  );

  // Tag do tema + Título do dia
  const eyebrowY = isStory ? 236 : 162;
  writeWrapped(
    ctx,
    `${palette.tag}${slide.partTotal > 1 ? ` · PARTE ${slide.partIndex}/${slide.partTotal}` : ''}`,
    72,
    eyebrowY,
    936,
    22,
    1,
    palette.accent,
    700,
  );

  const headingY = isStory ? 314 : 230;
  writeWrapped(
    ctx,
    `${slide.dayTitle} · ${slide.dateLabel}`,
    72,
    headingY,
    936,
    isStory ? 66 : 56,
    1,
    palette.titleColor,
    800,
  );

  const subtitleY = isStory ? 366 : 272;
  writeWrapped(
    ctx,
    (options.subtitle.trim() || 'Fim de semana em Ipatinga').toLocaleUpperCase('pt-BR'),
    72,
    subtitleY,
    936,
    22,
    1,
    palette.mutedColor,
    600,
  );

  // Carrega cartazes dos eventos
  const photos = await Promise.all(
    slide.events.map((event) => {
      const url = event.cover_url || event.gallery?.[0];
      return url ? loadImage(url) : Promise.resolve(null);
    }),
  );

  let missingPhotos = 0;
  const listStartY = isStory ? 426 : 312;
  const footerY = isStory ? 1530 : 1096;
  const availableH = footerY - listStartY - 30;
  const gap = isStory ? 24 : 18;
  const count = slide.events.length;
  const cardH = Math.floor((availableH - gap * (count - 1)) / count);
  const solo = count === 1 && isStory;

  slide.events.forEach((event, idx) => {
    const y = listStartY + idx * (cardH + gap);
    drawRoundedBox(ctx, 72, y, 936, cardH, 26, palette.cardBg, palette.cardBorder);

    const pad = 22;
    const photoX = 72 + pad;
    const photoY = y + pad;
    const photoW = solo ? 936 - pad * 2 : isStory ? (count === 2 ? 270 : 226) : count === 1 ? 310 : 204;
    const photoH = solo ? Math.floor(cardH * 0.5) : cardH - pad * 2;
    const textX = solo ? photoX : photoX + photoW + 26;
    const textW = solo ? photoW : 936 - pad * 2 - photoW - 26;

    drawRoundedBox(ctx, photoX, photoY, photoW, photoH, 16, palette.photoBg);
    const loaded = photos[idx];
    const photo = loaded?.img || null;
    if (photo) {
      const scale = Math.max(photoW / photo.naturalWidth, photoH / photo.naturalHeight);
      const drawW = photo.naturalWidth * scale;
      const drawH = photo.naturalHeight * scale;
      ctx.save();
      ctx.beginPath();
      ctx.roundRect(photoX, photoY, photoW, photoH, 16);
      ctx.clip();
      ctx.drawImage(
        photo,
        photoX + (photoW - drawW) / 2,
        photoY + (photoH - drawH) / 2,
        drawW,
        drawH,
      );
      ctx.restore();
    } else {
      missingPhotos++;
      writeWrapped(ctx, 'TÁ', photoX + 20, photoY + photoH / 2 - 4, photoW - 40, 46, 1, palette.accent, 800);
      writeWrapped(ctx, 'ROLANDO', photoX + 20, photoY + photoH / 2 + 34, photoW - 40, 24, 1, palette.titleColor, 800);
    }

    const badge = (event.categories?.name || 'NA AGENDA').toLocaleUpperCase('pt-BR');
    const badgeY = solo ? photoY + photoH + 46 : y + 48;
    writeWrapped(ctx, badge, textX, badgeY, textW, 18, 1, palette.accent, 700);

    const titleSize = solo ? 42 : count === 3 && !isStory ? 26 : 32;
    const titleY = solo ? badgeY + 48 : badgeY + 42;
    writeWrapped(ctx, event.title, textX, titleY, textW, titleSize, count === 3 && !isStory ? 2 : 3, palette.titleColor, 800);

    const priceLabel = event.is_free
      ? 'Entrada gratuita'
      : event.price?.trim() || 'Consulte valores';
    const metaBottomY = y + cardH - (count === 3 && !isStory ? 54 : 74);
    writeWrapped(
      ctx,
      `${eventTime(event)} · ${priceLabel}`,
      textX,
      metaBottomY,
      textW,
      count === 3 && !isStory ? 21 : 25,
      1,
      palette.metaColor,
      700,
    );

    const venueLine = [event.venue_name, event.neighborhood || event.city]
      .filter(Boolean)
      .join(' · ');
    writeWrapped(
      ctx,
      venueLine,
      textX,
      y + cardH - (count === 3 && !isStory ? 22 : 34),
      textW,
      count === 3 && !isStory ? 19 : 22,
      1,
      palette.mutedColor,
      400,
    );
  });

  // Rodapé com QR Code
  ctx.fillStyle = palette.accent;
  ctx.fillRect(72, footerY, 936, 2);

  if (isStory) {
    writeWrapped(ctx, 'VEJA A AGENDA COMPLETA', 72, footerY + 66, 560, 32, 1, palette.accent, 800);
    writeWrapped(
      ctx,
      'Aponte a câmera ou acesse o link na bio para detalhes e atualizações.',
      72,
      footerY + 116,
      560,
      26,
      3,
      palette.titleColor,
      600,
    );
    writeWrapped(ctx, storyHome(options.link), 72, footerY + 238, 560, 26, 2, palette.accentSoft, 700);
    writeWrapped(
      ctx,
      'Horários de Brasília · Confira possíveis alterações no site',
      72,
      1862,
      936,
      19,
      1,
      palette.mutedColor,
      400,
    );

    const QRCode = await import('qrcode');
    const qr = document.createElement('canvas');
    await QRCode.toCanvas(qr, options.link, {
      width: 310,
      margin: 4,
      errorCorrectionLevel: 'L',
      color: { dark: '#0b0b12', light: '#ffffff' },
    });
    drawRoundedBox(ctx, 690, footerY + 24, 318, 318, 18, '#ffffff');
    ctx.drawImage(qr, 694, footerY + 28, 310, 310);
  } else {
    writeWrapped(ctx, 'AGENDA COMPLETA NO LINK DA BIO', 72, footerY + 56, 680, 26, 1, palette.accent, 800);
    writeWrapped(ctx, storyHome(options.link), 72, footerY + 104, 680, 28, 1, palette.titleColor, 700);
    writeWrapped(
      ctx,
      'Horários de Brasília · Atualizações em tempo real no site',
      72,
      footerY + 152,
      680,
      20,
      1,
      palette.mutedColor,
      400,
    );

    const QRCode = await import('qrcode');
    const qr = document.createElement('canvas');
    await QRCode.toCanvas(qr, options.link, {
      width: 192,
      margin: 3,
      errorCorrectionLevel: 'L',
      color: { dark: '#0b0b12', light: '#ffffff' },
    });
    drawRoundedBox(ctx, 808, footerY + 22, 200, 200, 14, '#ffffff');
    ctx.drawImage(qr, 812, footerY + 26, 192, 192);
  }

  const blob = await new Promise<Blob>((resolve, reject) =>
    canvas.toBlob(
      (b) => (b ? resolve(b) : reject(Error('Não foi possível salvar a imagem.'))),
      'image/png',
    ),
  );
  photos.forEach((item) => item?.revoke?.());
  canvas.width = 0;
  canvas.height = 0;
  return { blob, missingPhotos };
}
