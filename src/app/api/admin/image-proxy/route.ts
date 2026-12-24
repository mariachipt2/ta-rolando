import { admin } from '@/lib/supabase';
import { sameOrigin } from '@/lib/visitor';

function isPublicHttpsUrl(raw: string): URL | null {
  try {
    const parsed = new URL(raw);
    if (parsed.protocol !== 'https:') return null;
    const host = parsed.hostname.toLowerCase();
    if (
      !host ||
      host === 'localhost' ||
      host.endsWith('.local') ||
      host.endsWith('.internal') ||
      host.startsWith('127.') ||
      host.startsWith('10.') ||
      host.startsWith('192.168.') ||
      host.startsWith('169.254.') ||
      /^172\.(1[6-9]|2\d|3[0-1])\./.test(host) ||
      host === '::1' ||
      host === '[::1]'
    ) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export async function POST(req: Request) {
  if (!sameOrigin(req)) {
    return Response.json({ error: 'Origem inválida.' }, { status: 403 });
  }
  const db = await admin();
  if (!db) {
    return Response.json({ error: 'Acesso negado.' }, { status: 401 });
  }
  try {
    const body = await req.json();
    const target =
      typeof body?.url === 'string' ? isPublicHttpsUrl(body.url.trim()) : null;
    if (!target) {
      return Response.json({ error: 'URL de imagem inválida.' }, { status: 400 });
    }
    const upstream = await fetch(target.href, {
      headers: {
        Accept: 'image/avif,image/webp,image/png,image/jpeg,image/*;q=0.8',
        'User-Agent': 'TaRolandoIpatinga-ArtStudio/1.0',
      },
      redirect: 'follow',
      signal: AbortSignal.timeout(10000),
    });
    if (!upstream.ok) {
      return Response.json({ error: 'Imagem indisponível.' }, { status: 502 });
    }
    const contentType = (upstream.headers.get('content-type') || '').toLowerCase();
    if (!contentType.startsWith('image/')) {
      return Response.json({ error: 'Conteúdo não é imagem.' }, { status: 415 });
    }
    const bytes = new Uint8Array(await upstream.arrayBuffer());
    if (bytes.byteLength === 0 || bytes.byteLength > 8 * 1024 * 1024) {
      return Response.json({ error: 'Imagem muito grande.' }, { status: 413 });
    }
    return new Response(bytes, {
      status: 200,
      headers: {
        'Content-Type': contentType.split(';')[0],
        'Cache-Control': 'no-store',
      },
    });
  } catch {
    return Response.json({ error: 'Falha ao carregar imagem.' }, { status: 502 });
  }
}
