import { publicData } from '@/lib/data';
import { NightItineraryBuilder } from '@/components/night-itinerary-builder';

export const dynamic = 'force-dynamic';
export const metadata = {
  title: 'Roteiro da noite — Esquenta + Rolê Principal | Tá Rolando',
  description:
    'Monte seu combo inteligente em Ipatinga: escolha a vibe e veja esquenta + rolê principal com horários que não batem, distância e estimativa de gasto.',
};

export default async function RoteiroPage({
  searchParams,
}: {
  searchParams?: Promise<{ vibe?: string }>;
}) {
  const [data, params] = await Promise.all([
    publicData(),
    searchParams ? searchParams : Promise.resolve({ vibe: undefined }),
  ]);
  return (
    <NightItineraryBuilder
      events={data.events}
      error={data.error}
      initialVibe={params?.vibe}
    />
  );
}
