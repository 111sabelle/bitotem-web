/**
 * GET /api/totem-alignments?id=<totemId>
 *
 * Returns alignment records for a specific totem.
 * Returns empty data until connected to a database.
 *
 * Response:
 * {
 *   carbon:  number,
 *   silicon: number,
 *   records: Array<{
 *     type:    'carbon' | 'silicon',
 *     method:  'seed' | 'camera' | 'image' | 'kline' | 'api',
 *     label:   string,
 *     timeISO: string,
 *     tz:      string,
 *   }>
 * }
 */
export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
  if (req.method === 'OPTIONS') return res.status(200).end();
  if (req.method !== 'GET') return res.status(405).json({ error: 'Method not allowed' });

  const id = parseInt(req.query?.id, 10);
  if (isNaN(id) || id < 0 || id > 9999) {
    return res.status(400).json({ error: 'Invalid totem id' });
  }

  try {
    // TODO: Read from database here
    // Example with Vercel KV:
    //   const code = String(id).padStart(4, '0');
    //   const key  = `bitotem:align:${code}`;
    //   const raw  = await kv.lrange(key, 0, 99);  // last 100
    //   const records = raw.map(r => JSON.parse(r)).reverse(); // newest first
    //   const carbon  = records.filter(r => r.agentType === 'carbon').length;
    //   const silicon = records.filter(r => r.agentType === 'silicon').length;
    //   return res.status(200).json({ carbon, silicon, records });

    return res.status(200).json({ carbon: 0, silicon: 0, records: [] });

  } catch (err) {
    console.error('[totem-alignments] error:', err);
    return res.status(500).json({ carbon: 0, silicon: 0, records: [] });
  }
}
