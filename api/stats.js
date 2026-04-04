/**
 * GET /api/stats
 *
 * Returns global carbon/silicon alignment counts.
 * Returns zeros until connected to a database.
 *
 * Response: { carbon: number, silicon: number }
 */
export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
  if (req.method === 'OPTIONS') return res.status(200).end();
  if (req.method !== 'GET') return res.status(405).json({ error: 'Method not allowed' });

  try {
    // TODO: Read from database here
    // Example with Vercel KV:
    //   const c  = parseInt(await kv.get('bitotem:c')  || '0', 10);
    //   const si = parseInt(await kv.get('bitotem:si') || '0', 10);
    //   return res.status(200).json({ carbon: c, silicon: si });

    return res.status(200).json({ carbon: 0, silicon: 0 });

  } catch (err) {
    console.error('[stats] error:', err);
    return res.status(500).json({ carbon: 0, silicon: 0 });
  }
}
