import { publicData } from '@/lib/data';
import { Discover } from '@/components/discover';
import { SubmitEvent } from '@/components/submit-event';

export const dynamic = 'force-dynamic';
export const metadata = {
  title: 'Homologação visual — Novo Tá Rolando',
  robots: { index: false, follow: false },
};

export default async function PreviaPage() {
  const data = await publicData();
  return (
    <div className="home-preview-active">
      <Discover {...data} preview />
      <SubmitEvent categories={data.categories} />
    </div>
  );
}
