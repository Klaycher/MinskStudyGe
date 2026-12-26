// MinskGe — Бесплатный посредник для Gemini API (Текст + Живая озвучка со стилями и запасным голосом)
// Как обновить (1 минута):
// 1. Откройте ваш Worker на dash.cloudflare.com -> Edit code
// 2. Замените весь код на этот и нажмите Deploy
// 3. Секрет GEMINI_API_KEY уже сохранён — менять его не нужно!

const GEMINI_TEXT_MODEL = 'gemini-3.5-flash-lite';
const GEMINI_TTS_MODEL = 'gemini-3.8-flash-tts';
const ALLOWED_VOICES = new Set(['Kore', 'Aoede', 'Puck', 'Charon', 'Fenrir', 'Leda', 'Zephyr', 'Orus']);

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
};

function jsonResp(obj, status = 200) {
  return new Response(JSON.stringify(obj), {
    status,
    headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' },
  });
}

function stripCombiningStress(str) {
  return String(str || '').replace(/\u0301/g, '');
}

function splitTextForFallbackTts(text, maxLen = 175) {
  const cleaned = stripCombiningStress(text).replace(/\s+/g, ' ').trim();
  if (!cleaned) return [];
  const sentences = cleaned.split(/(?<=[.!?…;])\s+/);
  const chunks = [];
  let cur = '';

  const pushWordByWord = (piece) => {
    const words = piece.split(/\s+/);
    let buf = '';
    for (const w of words) {
      if (!w) continue;
      if (w.length > maxLen) {
        if (buf) {
          chunks.push(buf);
          buf = '';
        }
        for (let i = 0; i < w.length; i += maxLen) {
          chunks.push(w.slice(i, i + maxLen));
        }
        continue;
      }
      const next = buf ? `${buf} ${w}` : w;
      if (next.length <= maxLen) {
        buf = next;
      } else {
        if (buf) chunks.push(buf);
        buf = w;
      }
    }
    if (buf) chunks.push(buf);
  };

  for (const s of sentences) {
    if (!s) continue;
    if (s.length > maxLen) {
      if (cur) {
        chunks.push(cur);
        cur = '';
      }
      const subParts = s.split(/(?<=,)\s+/);
      for (const sp of subParts) {
        if (sp.length <= maxLen) {
          const next = cur ? `${cur} ${sp}` : sp;
          if (next.length <= maxLen) {
            cur = next;
          } else {
            if (cur) chunks.push(cur);
            cur = sp;
          }
        } else {
          if (cur) {
            chunks.push(cur);
            cur = '';
          }
          pushWordByWord(sp);
        }
      }
      continue;
    }
    const next = cur ? `${cur} ${s}` : s;
    if (next.length <= maxLen) {
      cur = next;
    } else {
      if (cur) chunks.push(cur);
      cur = s;
    }
  }
  if (cur) chunks.push(cur);
  return chunks.slice(0, 6);
}

function bytesToBase64(bytes) {
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const sub = bytes.subarray(i, i + chunkSize);
    binary += String.fromCharCode.apply(null, sub);
  }
  return btoa(binary);
}

async function synthesizeFallbackRuTts(text) {
  const chunks = splitTextForFallbackTts(text, 175);
  if (!chunks.length) return null;

  const buffers = await Promise.all(
    chunks.map(async (chunk) => {
      const url = `https://translate.googleapis.com/translate_tts?ie=UTF-8&tl=ru&client=gtx&q=${encodeURIComponent(chunk)}`;
      const r = await fetch(url, {
        headers: {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
          'Referer': 'https://translate.google.com/',
        },
      });
      if (!r.ok) throw new Error(`Fallback TTS HTTP ${r.status}`);
      return new Uint8Array(await r.arrayBuffer());
    })
  );

  let totalLen = 0;
  for (const b of buffers) totalLen += b.length;
  if (!totalLen) return null;

  const combined = new Uint8Array(totalLen);
  let offset = 0;
  for (const b of buffers) {
    combined.set(b, offset);
    offset += b.length;
  }

  return {
    audioBase64: bytesToBase64(combined),
    mimeType: 'audio/mpeg',
    provider: 'fallback',
  };
}

export default {
  async fetch(request, env) {
    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: CORS_HEADERS });
    }
    if (request.method !== 'POST') {
      return jsonResp({ error: 'Method not allowed' }, 405);
    }

    try {
      const body = await request.json();

      // Режим 1: Озвучка (Gemini 3.8 Flash TTS со стилем -> при лимите автопереключение на бесплатный русский голос)
      if (body && body.action === 'tts') {
        const text = String(body.text || '').trim().slice(0, 750);
        if (!text) return jsonResp({ error: 'Пустой текст для озвучки' }, 400);
        const rawVoice = String(body.voice || 'Kore').trim();
        const voiceName = ALLOWED_VOICES.has(rawVoice) ? rawVoice : 'Kore';
        const style = String(body.style || '').trim();

        let geminiPrompt = text;
        if (style === 'tour') {
          geminiPrompt = `Прочитай тепло, выразительно и с живыми паузами, как увлекательный минский экскурсовод на прогулке:\n${text}`;
        } else if (style === 'chat') {
          geminiPrompt = `Прочитай бодро, дружелюбно и естественно, как живой собеседник:\n${text}`;
        }

        let lastErr = '';
        if (env.GEMINI_API_KEY) {
          try {
            const ttsUrl = `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_TTS_MODEL}:generateContent?key=${encodeURIComponent(env.GEMINI_API_KEY)}`;
            const resp = await fetch(ttsUrl, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                contents: [{ role: 'user', parts: [{ text: geminiPrompt }] }],
                generationConfig: {
                  responseModalities: ['AUDIO'],
                  speechConfig: {
                    voiceConfig: {
                      prebuiltVoiceConfig: { voiceName },
                    },
                  },
                },
              }),
            });

            if (resp.ok) {
              const data = await resp.json();
              const parts = data?.candidates?.[0]?.content?.parts || [];
              const audioPart = parts.find((p) => p && p.inlineData && p.inlineData.data);
              if (audioPart) {
                return jsonResp({
                  audioBase64: audioPart.inlineData.data,
                  mimeType: audioPart.inlineData.mimeType || 'audio/wav',
                  provider: 'gemini',
                });
              }
            } else {
              const errData = await resp.json().catch(() => ({}));
              lastErr = (errData && errData.error && errData.error.message) || `Gemini TTS HTTP ${resp.status}`;
            }
          } catch (e) {
            lastErr = String(e && e.message ? e.message : 'Gemini TTS error');
          }
        }

        // Автоматический запасной бесплатный русский голос (без суточного лимита Gemini)
        try {
          const fallbackAudio = await synthesizeFallbackRuTts(text);
          if (fallbackAudio && fallbackAudio.audioBase64) {
            return jsonResp(fallbackAudio);
          }
        } catch (fbErr) {
          lastErr = lastErr || String(fbErr && fbErr.message ? fbErr.message : 'Fallback TTS error');
        }

        return jsonResp({ error: lastErr || 'Не удалось озвучить текст' }, 502);
      }

      // Режим 2: Обычный текстовый запрос (ИИ-тренер, гид, загадки, экскурсии)
      if (!env.GEMINI_API_KEY) {
        return jsonResp({ error: 'Секрет GEMINI_API_KEY не задан в настройках Cloudflare' }, 500);
      }

      const prompt = String(body.prompt || '').trim().slice(0, 4000);
      if (!prompt) {
        return jsonResp({ error: 'Пустой запрос' }, 400);
      }

      const apiUrl = `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_TEXT_MODEL}:generateContent?key=${encodeURIComponent(env.GEMINI_API_KEY)}`;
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
        return jsonResp({ error: msg }, resp.status);
      }

      const text = (data?.candidates?.[0]?.content?.parts || [])
        .map((p) => p.text || '')
        .join('')
        .trim();

      return jsonResp({ text });
    } catch (err) {
      return jsonResp({ error: 'Ошибка обработки запроса' }, 500);
    }
  },
};
