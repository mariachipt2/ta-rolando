import { publicData } from '@/lib/data';
import { SwipeDeck } from '@/components/swipe-deck';

export const dynamic = 'force-dynamic';
export const metadata = {
  title: 'Swipe de rolês — Bora ou passa? | Tá Rolando',
  description:
    'Arraste para a direita nos seus rolês favoritos de Ipatinga e monte sua lista de matches.',
};

export default async function SwipePage() {
  const data = await publicData();
  return <SwipeDeck events={data.events} error={data.error} />;
}
