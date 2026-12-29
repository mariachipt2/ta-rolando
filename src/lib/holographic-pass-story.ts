import type { Event } from './types';
import { displayDate } from './dates';
import { storyHome } from './program-story';
import { slugify } from './validation';

export function formatPassNumber(count: number): string {
  const safe = Math.max(1, Math.floor(Number.isFinite(count) ? count : 1));
  return `#${String(safe).padStart(3, '0')}`;
}

export function passSerialCode(eventId: string, count: number): string {
  const clean = (eventId || 'TR').replace(/[^a-zA-Z0-9]/g, '').toUpperCase();
  const prefix = (clean.slice(0, 4) || 'TR26').padEnd(4, 'X');
  return `TR-${prefix}-${String(Math.max(1, count)).padStart(3, '0')}`;
}

export function passStoryFilename(event: Pick<Event, 'title'>): string {
  const slug = slugify(event.title || 'role').slice(0, 50) || 'role';
  return `ta-rolando-passe-${slug}.png`;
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
  weight = 700,
) {
  ctx.font = `${weight} ${size}px "Plus Jakarta Sans", Inter, Arial, sans-serif`;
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
    ctx.fillText(row, x, y + i * size * 1.2);
  });
}

function loadCover(url: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    let done = false;
    const finish = (v: HTMLImageElement | null) => {
      if (done) return;
      done = true;
      clearTimeout(timer);
      resolve(v);
    };
    const timer = setTimeout(() => {
      finish(null);
      img.src = '';
    }, 7000);
    img.crossOrigin = 'anonymous';
    img.onload = () => finish(img);
    img.onerror = () => finish(null);
    img.src = url;
  });
}

export async function createHolographicPassStory(
  event: Event,
  attendeeNumber: number,
  eventUrl: string,
): Promise<Blob> {
  const W = 1080;
  const H = 1920;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw Error('Seu navegador não conseguiu gerar a imagem do passe.');

  // Fundo escuro profundo + aura holográfica
  const bg = ctx.createLinearGradient(0, 0, W, H);
  bg.addColorStop(0, '#090a10');
  bg.addColorStop(0.5, '#131024');
  bg.addColorStop(1, '#07090e');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  const glow1 = ctx.createRadialGradient(220, 280, 30, 220, 280, 560);
  glow1.addColorStop(0, 'rgba(196, 255, 77, 0.24)');
  glow1.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = glow1;
  ctx.fillRect(0, 0, W, H);

  const glow2 = ctx.createRadialGradient(860, 1480, 30, 860, 1480, 620);
  glow2.addColorStop(0, 'rgba(168, 85, 247, 0.28)');
  glow2.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = glow2;
  ctx.fillRect(0, 0, W, H);

  // Marca superior
  writeWrapped(ctx, 'tá rolando · ipatinga', 96, 150, 888, 34, 1, '#c4ff4d', 800);
  writeWrapped(ctx, 'PRESENÇA CONFIRMADA NO ROLÊ', 96, 198, 888, 22, 1, '#b8b5c9', 700);

  // Corpo do Ticket VIP
  const tx = 84;
  const ty = 256;
  const tw = 912;
  const th = 1420;
  const notchY = ty + 1040;

  ctx.save();
  ctx.beginPath();
  ctx.roundRect(tx, ty, tw, th, 44);
  const cardGrad = ctx.createLinearGradient(tx, ty, tx + tw, ty + th);
  cardGrad.addColorStop(0, '#1a1d2b');
  cardGrad.addColorStop(0.45, '#131520');
  cardGrad.addColorStop(1, '#1c152e');
  ctx.fillStyle = cardGrad;
  ctx.fill();
  ctx.lineWidth = 3;
  const borderGrad = ctx.createLinearGradient(tx, ty, tx + tw, ty + th);
  borderGrad.addColorStop(0, '#c4ff4d');
  borderGrad.addColorStop(0.5, '#38bdf8');
  borderGrad.addColorStop(1, '#e879f9');
  ctx.strokeStyle = borderGrad;
  ctx.stroke();
  ctx.restore();

  // Faixa holográfica diagonal sutil no ticket
  const holo = ctx.createLinearGradient(tx, ty, tx + tw, ty + 700);
  holo.addColorStop(0, 'rgba(196, 255, 77, 0.08)');
  holo.addColorStop(0.35, 'rgba(56, 189, 248, 0.1)');
  holo.addColorStop(0.7, 'rgba(232, 121, 249, 0.1)');
  holo.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(tx, ty, tw, th, 44);
  ctx.clip();
  ctx.fillStyle = holo;
  ctx.fillRect(tx, ty, tw, 760);
  ctx.restore();

  // Topo do ticket: selo + número da presença
  writeWrapped(ctx, 'PASSE DIGITAL · EU VOU!', tx + 54, ty + 78, 560, 22, 1, '#c4ff4d', 800);
  writeWrapped(
    ctx,
    `PRESENÇA ${formatPassNumber(attendeeNumber)}`,
    tx + 590,
    ty + 78,
    270,
    24,
    1,
    '#7dd3fc',
    800,
  );

  // Cartaz do evento
  const coverUrl = event.cover_url || event.gallery?.[0] || '';
  const photo = coverUrl ? await loadCover(coverUrl) : null;
  const px = tx + 54;
  const py = ty + 114;
  const pw = tw - 108;
  const ph = 490;

  ctx.save();
  ctx.beginPath();
  ctx.roundRect(px, py, pw, ph, 28);
  ctx.fillStyle = '#26213a';
  ctx.fill();
  ctx.clip();
  if (photo) {
    const scale = Math.max(pw / photo.naturalWidth, ph / photo.naturalHeight);
    const dw = photo.naturalWidth * scale;
    const dh = photo.naturalHeight * scale;
    ctx.drawImage(photo, px + (pw - dw) / 2, py + (ph - dh) / 2, dw, dh);
  } else {
    writeWrapped(ctx, 'BORA PRO', px + 44, py + 220, pw - 88, 64, 1, '#c4ff4d', 800);
    writeWrapped(ctx, 'ROLÊ!', px + 44, py + 295, pw - 88, 72, 1, '#ffffff', 800);
  }
  ctx.restore();

  // Dados do evento
  const cat = (event.categories?.name || 'EVENTO EM IPATINGA').toLocaleUpperCase('pt-BR');
  writeWrapped(ctx, cat, px, py + ph + 62, pw, 22, 1, '#e879f9', 800);
  writeWrapped(ctx, event.title, px, py + ph + 118, pw, 48, 3, '#ffffff', 800);
  writeWrapped(
    ctx,
    displayDate(event.starts_at, event.time_tbd),
    px,
    notchY - 122,
    pw,
    30,
    1,
    '#c4ff4d',
    700,
  );
  writeWrapped(
    ctx,
    [event.venue_name, event.neighborhood || event.city].filter(Boolean).join(' · '),
    px,
    notchY - 72,
    pw,
    26,
    1,
    '#d4d2e3',
    500,
  );

  // Picote lateral + linha tracejada
  ctx.fillStyle = '#0d0c18';
  ctx.beginPath();
  ctx.arc(tx, notchY, 28, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(tx + tw, notchY, 28, 0, Math.PI * 2);
  ctx.fill();

  ctx.save();
  ctx.setLineDash([14, 12]);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.22)';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(tx + 44, notchY);
  ctx.lineTo(tx + tw - 44, notchY);
  ctx.stroke();
  ctx.restore();

  // Canhoto inferior com QR Code
  writeWrapped(ctx, 'BORA COMIGO NESSE ROLÊ?', px, notchY + 82, 520, 32, 2, '#ffffff', 800);
  writeWrapped(
    ctx,
    passSerialCode(event.id, attendeeNumber),
    px,
    notchY + 188,
    520,
    24,
    1,
    '#7dd3fc',
    700,
  );
  writeWrapped(ctx, storyHome(eventUrl), px, notchY + 244, 520, 26, 1, '#c4ff4d', 700);
  writeWrapped(
    ctx,
    'Passe social de presença · Não substitui ingresso oficial',
    px,
    notchY + 306,
    520,
    18,
    2,
    '#9da3b4',
    500,
  );

  const QRCode = await import('qrcode');
  const qr = document.createElement('canvas');
  await QRCode.toCanvas(qr, eventUrl, {
    width: 248,
    margin: 3,
    errorCorrectionLevel: 'L',
    color: { dark: '#090a10', light: '#ffffff' },
  });
  ctx.beginPath();
  ctx.roundRect(tx + tw - 310, notchY + 56, 256, 256, 20);
  ctx.fillStyle = '#ffffff';
  ctx.fill();
  ctx.drawImage(qr, tx + tw - 306, notchY + 60, 248, 248);

  writeWrapped(
    ctx,
    'Descubra o que tá rolando em Ipatinga',
    84,
    1775,
    912,
    24,
    1,
    '#b8b5c9',
    600,
  );

  const blob = await new Promise<Blob>((resolve, reject) =>
    canvas.toBlob(
      (b) => (b ? resolve(b) : reject(Error('Não foi possível salvar a imagem.'))),
      'image/png',
    ),
  );
  canvas.width = 0;
  canvas.height = 0;
  return blob;
}
