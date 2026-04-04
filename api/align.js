/**
 * POST /api/align
 *
 * Accepts an alignment record and persists it.
 * Currently logs only — connect a database before going live.
 *
 * Expected body:
 * {
 *   totemId:   number,    // 0–9999
 *   method:    string,    // 'seed' | 'camera' | 'image' | 'kline' | 'api'
 *   label:     string,    // e.g. 'BTC · 日线'
 *   agentType: string,    // 'carbon' | 'silicon'
 *   tz:        string,    // IANA timezone
 *   timeISO:   string,    // ISO 8601 timestamp
 * }
 */
export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  if (req.method === 'OPTIONS') return res.status(200).end();
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });

  try {
    const body = typeof req.body === 'string' ? JSON.parse(req.body) : req.body;
    const { totemId, method, label, agentType, tz, timeISO } = body || {};

    // Validate
    if (totemId == null || !method) {
      return res.status(400).json({ error: 'Missing required fields: totemId, method' });
    }
    if (totemId < 0 || totemId > 9999) {
      return res.status(400).json({ error: 'totemId out of range' });
    }

    // TODO: Write to database here (e.g. Vercel KV / Postgres / Supabase)
    // Example with Vercel KV:
    //   const key = `bitotem:align:${String(totemId).padStart(4,'0')}`;
    //   await kv.lpush(key, JSON.stringify({ method, label, agentType, tz, timeISO }));
    //   await kv.ltrim(key, 0, 999); // Keep last 1000 records per totem
    //   const globalKey = agentType === 'silicon' ? 'bitotem:si' : 'bitotem:c';
    //   await kv.incr(globalKey);

    console.log('[align]', { totemId, method, label, agentType, tz, timeISO });
    return res.status(200).json({ success: true });

  } catch (err) {
    console.error('[align] error:', err);
    return res.status(500).json({ error: 'Internal server error' });
  }
}
