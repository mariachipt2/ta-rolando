import { publicData } from '@/lib/data';
import { EventMap } from '@/components/event-map';

export const dynamic = 'force-dynamic';
export const metadata = {
  title: 'Mapa dos rolês em Ipatinga | Tá Rolando',
  description:
    'Veja no mapa interativo os eventos acontecendo no Horto, Cidade Nobre, Cariru, Parque Ipanema, Centro e outros bairros de Ipatinga.',
};

export default async function MapPage() {
  const data = await publicData();
  return <EventMap events={data.events} error={data.error} />;
}
