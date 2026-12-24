// MinskGe — Бесплатный посредник для Gemini API на Cloudflare Workers
// Как настроить (5 минут):
// 1. Зайдите на dash.cloudflare.com -> Workers & Pages -> Create -> Create Worker
// 2. Вставьте этот код и нажмите Deploy
// 3. В настройках Worker откройте Settings -> Variables and Secrets -> Add -> Type: Secret
//    Имя: GEMINI_API_KEY   |   Значение: ваш ключ из Google AI Studio
// 4. Скопируйте адрес Worker (https://....workers.dev) и вставьте его в настройках MinskGe

const GEMINI_MODEL = 'gemini-3.5-flash-lite';

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
};

export default {
  async fetch(request, env) {
    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: CORS_HEADERS });
    }
    if (request.method !== 'POST') {
      return new Response(JSON.stringify({ error: 'Method not allowed' }), {
        status: 405,
        headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' },
      });
    }
    if (!env.GEMINI_API_KEY) {
      return new Response(JSON.stringify({ error: 'Секрет GEMINI_API_KEY не задан в настройках Cloudflare' }), {
        status: 500,
        headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' },
      });
    }

    try {
      const body = await request.json();
      const prompt = String(body.prompt || '').trim().slice(0, 4000);
      if (!prompt) {
        return new Response(JSON.stringify({ error: 'Пустой запрос' }), {
          status: 400,
          headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' },
        });
      }

      const apiUrl = `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent?key=${encodeURIComponent(env.GEMINI_API_KEY)}`;
      const resp = await fetch(apiUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ role: 'user', parts: [{ text: prompt }] }],
          generationConfig: { temperature: 0.7, maxOutputTokens: 700 },
        }),
      });

      const data = await resp.json();
      if (!resp.ok) {
        const msg = (data && data.error && data.error.message) || `Gemini HTTP ${resp.status}`;
        return new Response(JSON.stringify({ error: msg }), {
          status: resp.status,
          headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' },
        });
      }

      const text = (data?.candidates?.[0]?.content?.parts || [])
        .map((p) => p.text || '')
        .join('')
        .trim();

      return new Response(JSON.stringify({ text }), {
        status: 200,
        headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' },
      });
    } catch (err) {
      return new Response(JSON.stringify({ error: 'Ошибка обработки запроса' }), {
        status: 500,
        headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' },
      });
    }
  },
};
