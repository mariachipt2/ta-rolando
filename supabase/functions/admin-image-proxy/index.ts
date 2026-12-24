import { createClient } from 'npm:@supabase/supabase-js@2';

const db = createClient(
  Deno.env.get('SUPABASE_URL')!,
  Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
  { auth: { persistSession: false } },
);
const allowed = (Deno.env.get('ALLOWED_ORIGINS') || '')
  .split(',')
  .map((x) => x.trim())
  .filter(Boolean);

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

Deno.serve(async (req) => {
  const origin = req.headers.get('origin') || '';
  const originOk = !allowed.length || allowed.includes(origin);
  const cors = {
    'Access-Control-Allow-Origin': originOk ? origin || '*' : 'null',
    'Access-Control-Allow-Headers': 'authorization,apikey,content-type',
    'Access-Control-Allow-Methods': 'POST,OPTIONS',
    'Cache-Control': 'no-store',
    Vary: 'Origin',
  };
  const reply = (v: unknown, status = 200) =>
    Response.json(v, { status, headers: cors });

  if (req.method === 'OPTIONS') {
    return new Response(null, { status: originOk ? 204 : 403, headers: cors });
  }
  if (req.method !== 'POST') return reply({ error: 'Use POST.' }, 405);
  if (!originOk) return reply({ error: 'Origem não autorizada.' }, 403);

  try {
    const token =
      req.headers.get('authorization')?.match(/^Bearer (.+)$/i)?.[1] || '';
    if (!token) return reply({ error: 'Entre como administradora.' }, 401);
    const {
      data: { user },
      error,
    } = await db.auth.getUser(token);
    if (error || !user) {
      return reply({ error: 'Entre como administradora.' }, 401);
    }
    const profile = await db
      .from('admin_profiles')
      .select('user_id')
      .eq('user_id', user.id)
      .eq('active', true)
      .maybeSingle();
    if (profile.error || !profile.data) {
      return reply({ error: 'Acesso negado.' }, 403);
    }

    const body = await req.json();
    const target =
      typeof body?.url === 'string' ? isPublicHttpsUrl(body.url.trim()) : null;
    if (!target) return reply({ error: 'URL de imagem inválida.' }, 400);

    const upstream = await fetch(target.href, {
      headers: {
        Accept: 'image/avif,image/webp,image/png,image/jpeg,image/*;q=0.8',
        'User-Agent': 'TaRolandoIpatinga-ArtStudio/1.0',
      },
      redirect: 'follow',
      signal: AbortSignal.timeout(10000),
    });
    if (!upstream.ok) {
      return reply({ error: 'Imagem externa indisponível.' }, 502);
    }
    const contentType = (upstream.headers.get('content-type') || '').toLowerCase();
    if (!contentType.startsWith('image/')) {
      return reply({ error: 'O endereço não retornou uma imagem.' }, 415);
    }
    const bytes = new Uint8Array(await upstream.arrayBuffer());
    if (bytes.byteLength === 0 || bytes.byteLength > 8 * 1024 * 1024) {
      return reply({ error: 'Imagem fora do limite suportado.' }, 413);
    }

    return new Response(bytes, {
      status: 200,
      headers: {
        ...cors,
        'Content-Type': contentType.split(';')[0],
      },
    });
  } catch {
    return reply({ error: 'Falha ao buscar imagem externa.' }, 502);
  }
});
