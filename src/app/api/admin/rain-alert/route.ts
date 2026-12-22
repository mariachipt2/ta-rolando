import { adminRoute } from '@/lib/admin-route';
import { loadRainAlert, saveRainAlert } from '@/lib/rain-alert-actions';

export async function GET(req: Request) {
  return adminRoute(req, (db) => loadRainAlert(db, false));
}

export async function POST(req: Request) {
  return adminRoute(req, async (db) => saveRainAlert(db, await req.json()));
}
