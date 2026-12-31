import { buildSearchIndex } from '@features/site-search';

export async function GET() {
  return new Response(JSON.stringify(await buildSearchIndex()), { headers: { 'Content-Type': 'application/json' } });
}
