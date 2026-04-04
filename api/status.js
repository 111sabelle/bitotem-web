/**
 * GET /api/status?id=<predictionId>
 * Polls a Replicate prediction for status and result.
 *
 * Returns: { status: string, output: string|null, error: string|null }
 * status values: 'starting' | 'processing' | 'succeeded' | 'failed'
 */
export default async function handler(req, res) {
  if (req.method !== 'GET') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const { id } = req.query;
  if (!id) return res.status(400).json({ error: 'Missing id' });

  const token = process.env.REPLICATE_API_TOKEN;
  if (!token) {
    return res.status(500).json({ error: 'REPLICATE_API_TOKEN not configured' });
  }

  try {
    const response = await fetch(`https://api.replicate.com/v1/predictions/${id}`, {
      headers: { 'Authorization': `Token ${token}` },
    });

    if (!response.ok) {
      return res.status(502).json({ error: '无法查询生成状态' });
    }

    const prediction = await response.json();
    const { status, output, error } = prediction;

    // output is an array of URLs; return the first image
    const imageUrl = Array.isArray(output) ? output[0] : (output || null);

    return res.status(200).json({ status, output: imageUrl, error: error || null });

  } catch (err) {
    console.error('status handler error:', err);
    return res.status(500).json({ error: '服务器内部错误' });
  }
}
