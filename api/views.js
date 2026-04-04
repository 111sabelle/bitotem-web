/**
 * GET  /api/views?id=<totemNum|event_id>  — returns current view count
 * POST /api/views?id=<totemNum|event_id>  — increments and returns new count
 *
 * Uses Vercel KV (Upstash Redis) REST API directly — no npm package required.
 * Set these env vars in Vercel Dashboard → Settings → Environment Variables:
 *   KV_REST_API_URL   — e.g. https://XXX.upstash.io
 *   KV_REST_API_TOKEN — your Upstash REST token
 */
export default async function handler(req, res) {
  // Allow cross-origin (for local testing)
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  if (req.method === 'OPTIONS') return res.status(200).end();

  const { id } = req.query;
  if (!id) return res.status(400).json({ error: 'Missing id parameter' });

  const KV_URL   = process.env.KV_REST_API_URL;
  const KV_TOKEN = process.env.KV_REST_API_TOKEN;

  // If KV is not configured, return a mock count for development
  if (!KV_URL || !KV_TOKEN) {
    return res.status(200).json({ count: 0, note: 'KV not configured' });
  }

  const key = `bitotem:views:${id}`;

  try {
    if (req.method === 'POST') {
      // INCR — atomic increment
      const resp = await fetch(`${KV_URL}/incr/${key}`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${KV_TOKEN}` },
      });
      if (!resp.ok) throw new Error(`KV error ${resp.status}`);
      const { result } = await resp.json();
      return res.status(200).json({ count: result });

    } else {
      // GET — read current value
      const resp = await fetch(`${KV_URL}/get/${key}`, {
        headers: { Authorization: `Bearer ${KV_TOKEN}` },
      });
      if (!resp.ok) throw new Error(`KV error ${resp.status}`);
      const { result } = await resp.json();
      return res.status(200).json({ count: parseInt(result) || 0 });
    }

  } catch (err) {
    console.error('views handler error:', err);
    return res.status(500).json({ error: 'Storage error', count: 0 });
  }
}
