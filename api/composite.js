/**
 * POST /api/composite
 * Starts a Replicate prediction (InstantID) to composite the user's face
 * into a gallery scene with the Bitotem artwork.
 *
 * Body: { imageBase64: string, totemNum: string, totemEpoch: string }
 * Returns: { predictionId: string }
 *
 * Requires env var: REPLICATE_API_TOKEN
 */
export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const { imageBase64, totemNum, totemEpoch } = req.body;

  if (!imageBase64 || !totemNum) {
    return res.status(400).json({ error: 'Missing required fields' });
  }

  const token = process.env.REPLICATE_API_TOKEN;
  if (!token) {
    return res.status(500).json({ error: 'REPLICATE_API_TOKEN not configured' });
  }

  const prompt = [
    'photorealistic editorial photograph,',
    'a person standing in a quiet minimalist art gallery,',
    `contemplating a black and white digital artwork "Bitotem #${totemNum}" on a white wall,`,
    'gallery exhibition lighting, natural shadows, bokeh background,',
    'sharp facial features, film photography aesthetic,',
    '35mm lens, f/2.8, ISO 400',
  ].join(' ');

  const negativePrompt = [
    'cartoon, illustration, anime, deformed, ugly,',
    'blurry, low quality, bad anatomy, extra limbs,',
    'watermark, text, logo',
  ].join(' ');

  try {
    // InstantID — preserves face identity in new scene
    const response = await fetch('https://api.replicate.com/v1/predictions', {
      method: 'POST',
      headers: {
        'Authorization': `Token ${token}`,
        'Content-Type': 'application/json',
        'Prefer': 'respond-async',
      },
      body: JSON.stringify({
        version: 'zsxkib/instant-id:491ddf5be6b827f8931f088ef10c6d015f6d99f2f1f2442977fb065183a4bc3',
        input: {
          image:                        `data:image/jpeg;base64,${imageBase64}`,
          prompt,
          negative_prompt:              negativePrompt,
          width:                        768,
          height:                       1024,
          num_inference_steps:          30,
          guidance_scale:               5,
          ip_adapter_scale:             0.8,
          controlnet_conditioning_scale: 0.8,
          enable_lcm:                   false,
          enhance_face_region:          true,
          num_outputs:                  1,
        },
      }),
    });

    if (!response.ok) {
      const err = await response.text();
      console.error('Replicate error:', err);
      return res.status(502).json({ error: '图像生成服务暂时不可用，请稍后重试' });
    }

    const prediction = await response.json();
    return res.status(200).json({ predictionId: prediction.id });

  } catch (err) {
    console.error('composite handler error:', err);
    return res.status(500).json({ error: '服务器内部错误' });
  }
}
