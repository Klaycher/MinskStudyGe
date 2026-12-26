// MinskGe — Посредник для Gemini API + 3-уровневая озвучка (Gemini -> SpeechifyAI Simba 3.5 [полный минский IPA-словарь] -> запасной голос)
// Секреты в Cloudflare (Settings -> Variables and Secrets):
// 1. GEMINI_API_KEY (обязательно — для текста и голоса Gemini)
// 2. SPEECHIFY_API_KEY (по желанию — бесплатный ключ с platform.speechify.ai для красивого русского нейроголоса)

const GEMINI_TEXT_MODEL = 'gemini-3.5-flash-lite';
const GEMINI_TTS_MODEL = 'gemini-3.8-flash-tts';
const ALLOWED_VOICES = new Set(['Kore', 'Aoede', 'Puck', 'Charon', 'Fenrir', 'Leda', 'Zephyr', 'Orus']);

// Официальные нативные русские (ru-RU) голоса SpeechifyAI Simba 3.5
const SPEECHIFY_API_BASE = 'https://eu.api.speechify.ai';
const SPEECHIFY_RU_VOICE_MAP = {
  Kore: 'vasilisa',   // Василиса (женский, ru-RU)
  Aoede: 'vasilisa',  // Василиса (женский, ru-RU)
  Leda: 'vasilisa',
  Zephyr: 'vasilisa',
  Puck: 'savva',      // Алексей / savva (мужской, ru-RU)
  Charon: 'tikhon',   // Владимир / tikhon (мужской, ru-RU)
  Fenrir: 'tikhon',   // Владимир / tikhon (мужской, ru-RU)
  Orus: 'savva',
};

// Полный фонетический словарь минских названий для Speechify Simba 3.5
// Строго допустимые IPA-фонемы (ɡ = U+0261, ˈ = U+02C8 перед ударной гласной)
const SPEECHIFY_MINSK_PRONUNCIATIONS = [
  // Аббревиатуры
  { text: 'МКАД', alias: 'эмкад' },
  { text: 'МТЗ', alias: 'эм тэ зэ' },
  { text: 'МАЗ', alias: 'маз' },
  { text: 'БСМП', alias: 'бэ эс эм пэ' },
  { text: 'РНПЦ', alias: 'эр эн пэ цэ' },
  { text: 'ГКБ', alias: 'гэ ка бэ' },

  // Районы
  { text: 'Фрунзенский', ipa: 'f r ˈu n z e n s k i j' },
  { text: 'Фрунзенского', ipa: 'f r ˈu n z e n s k ə v ə' },
  { text: 'Фрунзенском', ipa: 'f r ˈu n z e n s k ə m' },
  { text: 'Фрунзенская', ipa: 'f r ˈu n z e n s k ə j ə' },
  { text: 'Заводской', ipa: 'z ə v a t s k ˈo j' },
  { text: 'Заводского', ipa: 'z ə v a t s k ˈo v ə' },
  { text: 'Первомайский', ipa: 'p e r v a m ˈa j s k i j' },
  { text: 'Первомайская', ipa: 'p e r v a m ˈa j s k ə j ə' },
  { text: 'Партизанский', ipa: 'p ə r t i z ˈa n s k i j' },
  { text: 'Партизанская', ipa: 'p ə r t i z ˈa n s k ə j ə' },

  // Микрорайоны и исторические местности
  { text: 'Уручье', ipa: 'u r ˈu t ɕ j e' },
  { text: 'Уручья', ipa: 'u r ˈu t ɕ j a' },
  { text: 'Веснянка', ipa: 'v e s n ˈa n k ə' },
  { text: 'Веснянке', ipa: 'v e s n ˈa n k e' },
  { text: 'Лебяжий', ipa: 'l e b ˈa ʐ ɨ j' },
  { text: 'Лебяжьем', ipa: 'l e b ˈa ʐ j e m' },
  { text: 'Каменная', ipa: 'k ˈa m e n ə j ə' },
  { text: 'Каменную', ipa: 'k ˈa m e n u j u' },
  { text: 'Каменной', ipa: 'k ˈa m e n ə j' },
  { text: 'Горка', ipa: 'ɡ ˈo r k ə' },
  { text: 'Горку', ipa: 'ɡ ˈo r k u' },
  { text: 'Горке', ipa: 'ɡ ˈo r k e' },
  { text: 'Горки', ipa: 'ɡ ˈo r k i' },
  { text: 'Кунцевщина', ipa: 'k u n t s ˈe f ɕ i n ə' },
  { text: 'Кунцевщину', ipa: 'k u n t s ˈe f ɕ i n u' },
  { text: 'Кунцевщине', ipa: 'k u n t s ˈe f ɕ i n e' },
  { text: 'Сухарево', ipa: 's ˈu x ə r e v ə' },
  { text: 'Сухареве', ipa: 's ˈu x ə r e v e' },
  { text: 'Малиновка', ipa: 'm a l ˈi n ə f k ə' },
  { text: 'Малиновке', ipa: 'm a l ˈi n ə f k e' },
  { text: 'Малиновки', ipa: 'm a l ˈi n ə f k i' },
  { text: 'Брилевичи', ipa: 'b r i l ˈe v i t ɕ i' },
  { text: 'Брилевичах', ipa: 'b r i l ˈe v i t ɕ ə x' },
  { text: 'Грушевка', ipa: 'ɡ r ˈu ʂ ɨ f k ə' },
  { text: 'Грушевке', ipa: 'ɡ r ˈu ʂ ɨ f k e' },
  { text: 'Грушевки', ipa: 'ɡ r ˈu ʂ ɨ f k i' },
  { text: 'Грушевский', ipa: 'ɡ r ˈu ʂ ɨ f s k i j' },
  { text: 'Курасовщина', ipa: 'k u r a s ˈo f ɕ i n ə' },
  { text: 'Курасовщине', ipa: 'k u r a s ˈo f ɕ i n e' },
  { text: 'Лошица', ipa: 'l ˈo ʂ ɨ t s ə' },
  { text: 'Лошице', ipa: 'l ˈo ʂ ɨ t s e' },
  { text: 'Лошицы', ipa: 'l ˈo ʂ ɨ t s ɨ' },
  { text: 'Лошицкий', ipa: 'l ˈo ʂ ɨ t s k i j' },
  { text: 'Серебрянка', ipa: 's e r e b r ˈa n k ə' },
  { text: 'Серебрянке', ipa: 's e r e b r ˈa n k e' },
  { text: 'Чижовка', ipa: 't ɕ i ʐ ˈo f k ə' },
  { text: 'Чижовке', ipa: 't ɕ i ʐ ˈo f k e' },
  { text: 'Чижовское', ipa: 't ɕ i ʐ ˈo f s k ə j e' },
  { text: 'Шабаны', ipa: 'ʂ ə b a n ˈɨ' },
  { text: 'Шабанах', ipa: 'ʂ ə b a n ˈa x' },
  { text: 'Ангарская', ipa: 'a n ɡ ˈa r s k ə j ə' },
  { text: 'Ангарской', ipa: 'a n ɡ ˈa r s k ə j' },
  { text: 'Дражня', ipa: 'd r ˈa ʐ n a' },
  { text: 'Дражне', ipa: 'd r ˈa ʐ n e' },
  { text: 'Степянка', ipa: 's t e p ˈa n k ə' },
  { text: 'Степянке', ipa: 's t e p ˈa n k e' },
  { text: 'Слепянка', ipa: 's l e p ˈa n k ə' },
  { text: 'Слепянке', ipa: 's l e p ˈa n k e' },
  { text: 'Слепянская', ipa: 's l e p ˈa n s k ə j ə' },
  { text: 'Масюковщина', ipa: 'm a s u k ˈo f ɕ i n ə' },
  { text: 'Масюковщине', ipa: 'm a s u k ˈo f ɕ i n e' },
  { text: 'Михалово', ipa: 'm i x ˈa l ə v ə' },
  { text: 'Михалове', ipa: 'm i x ˈa l ə v e' },
  { text: 'Петровщина', ipa: 'p e t r ˈo f ɕ i n ə' },
  { text: 'Петровщине', ipa: 'p e t r ˈo f ɕ i n e' },
  { text: 'Петровщину', ipa: 'p e t r ˈo f ɕ i n u' },
  { text: 'Домбровка', ipa: 'd a m b r ˈo f k ə' },
  { text: 'Домбровки', ipa: 'd a m b r ˈo f k i' },
  { text: 'Домбровке', ipa: 'd a m b r ˈo f k e' },
  { text: 'Медвежино', ipa: 'm e d v ˈe ʐ ɨ n ə' },
  { text: 'Медвежине', ipa: 'm e d v ˈe ʐ ɨ n e' },
  { text: 'Харьковская', ipa: 'x ˈa r k ə f s k ə j ə' },
  { text: 'Харьковской', ipa: 'x ˈa r k ə f s k ə j' },
  { text: 'Комаровка', ipa: 'k ə m a r ˈo f k ə' },
  { text: 'Комаровке', ipa: 'k ə m a r ˈo f k e' },
  { text: 'Комаровский', ipa: 'k ə m a r ˈo f s k i j' },
  { text: 'Осмоловка', ipa: 'ɐ s m a l ˈo f k ə' },
  { text: 'Осмоловке', ipa: 'ɐ s m a l ˈo f k e' },
  { text: 'Новинки', ipa: 'n a v ˈi n k i' },
  { text: 'Новинках', ipa: 'n a v ˈi n k ə x' },
  { text: 'Ржавец', ipa: 'r ʐ ˈa v e t s' },
  { text: 'Ржавце', ipa: 'r ʐ ˈa f t s e' },
  { text: 'Серова', ipa: 's e r ˈo v ə' },
  { text: 'Чкаловский', ipa: 't ɕ k ˈa l ə f s k i j' },
  { text: 'Чкалова', ipa: 't ɕ k ˈa l ə v ə' },
  { text: 'Цнянское', ipa: 't s n ˈa n s k ə j e' },
  { text: 'Дрозды', ipa: 'd r a z d ˈɨ' },
  { text: 'Дроздах', ipa: 'd r a z d ˈa x' },
  { text: 'Тростенец', ipa: 't r ə s t e n ˈe t s' },
  { text: 'Тивали', ipa: 't ˈi v ə l i' },
  { text: 'Свислочь', ipa: 's v ˈi s l ə t ɕ' },
  { text: 'Свислочи', ipa: 's v ˈi s l ə t ɕ i' },

  // Улицы, проспекты, тракты, площади
  { text: 'Немига', ipa: 'n e m ˈi ɡ ə' },
  { text: 'Немиге', ipa: 'n e m ˈi ɡ e' },
  { text: 'Немиги', ipa: 'n e m ˈi ɡ i' },
  { text: 'Немигой', ipa: 'n e m ˈi ɡ ə j' },
  { text: 'Притыцкого', ipa: 'p r i t ˈɨ t s k ə v ə' },
  { text: 'Дзержинского', ipa: 'd z e r ʐ ˈɨ n s k ə v ə' },
  { text: 'Рокоссовского', ipa: 'r ə k a s ˈo f s k ə v ə' },
  { text: 'Машерова', ipa: 'm a ʂ ˈe r ə v ə' },
  { text: 'Жукова', ipa: 'ʐ ˈu k ə v ə' },
  { text: 'Пушкина', ipa: 'p ˈu ʂ k i n ə' },
  { text: 'Богдановича', ipa: 'b ə ɡ d a n ˈo v i t ɕ ə' },
  { text: 'Якуба', ipa: 'j a k ˈu b ə' },
  { text: 'Коласа', ipa: 'k ˈo l ə s ə' },
  { text: 'Сурганова', ipa: 's u r ɡ ˈa n ə v ə' },
  { text: 'Орловская', ipa: 'ɐ r l ˈo f s k ə j ə' },
  { text: 'Орловской', ipa: 'ɐ r l ˈo f s k ə j' },
  { text: 'Тимирязева', ipa: 't i m i r ˈa z e v ə' },
  { text: 'Кальварийская', ipa: 'k ə l v a r ˈi j s k ə j ə' },
  { text: 'Кальварийской', ipa: 'k ə l v a r ˈi j s k ə j' },
  { text: 'Маяковского', ipa: 'm ə j a k ˈo f s k ə v ə' },
  { text: 'Кижеватова', ipa: 'k i ʐ e v ˈa t ə v ə' },
  { text: 'Ванеева', ipa: 'v a n ˈe j e v ə' },
  { text: 'Денисовская', ipa: 'd e n ˈi s ə f s k ə j ə' },
  { text: 'Денисовской', ipa: 'd e n ˈi s ə f s k ə j' },
  { text: 'Ташкентская', ipa: 't a ʂ k ˈe n t s k ə j ə' },
  { text: 'Ташкентской', ipa: 't a ʂ k ˈe n t s k ə j' },
  { text: 'Радиальная', ipa: 'r ə d i ˈa l n ə j ə' },
  { text: 'Радиальной', ipa: 'r ə d i ˈa l n ə j' },
  { text: 'Свердлова', ipa: 's v e r d l ˈo v ə' },
  { text: 'Долгобродская', ipa: 'd ə l ɡ a b r ˈo t s k ə j ə' },
  { text: 'Долгобродской', ipa: 'd ə l ɡ a b r ˈo t s k ə j' },
  { text: 'Козлова', ipa: 'k a z l ˈo v ə' },
  { text: 'Шаранговича', ipa: 'ʂ ə r a n ɡ ˈo v i t ɕ ə' },
  { text: 'Горецкого', ipa: 'ɡ a r ˈe t s k ə v ə' },
  { text: 'Логойский', ipa: 'l a ɡ ˈo j s k i j' },
  { text: 'Логойского', ipa: 'l a ɡ ˈo j s k ə v ə' },
  { text: 'Долгиновский', ipa: 'd a l ɡ ˈi n ə f s k i j' },
  { text: 'Долгиновского', ipa: 'd a l ɡ ˈi n ə f s k ə v ə' },
  { text: 'Борисовский', ipa: 'b a r ˈi s ə f s k i j' },
  { text: 'Борисовского', ipa: 'b a r ˈi s ə f s k ə v ə' },
  { text: 'Казинца', ipa: 'k ə z i n t s ˈa' },
  { text: 'Филимонова', ipa: 'f i l i m ˈo n ə v ə' },
  { text: 'Аэродромная', ipa: 'a e r a d r ˈo m n ə j ə' },
  { text: 'Аэродромной', ipa: 'a e r a d r ˈo m n ə j' },
  { text: 'Беды', ipa: 'b e d ˈɨ' },
  { text: 'Куйбышева', ipa: 'k ˈu j b ɨ ʂ ɨ v ə' },
  { text: 'Хоружей', ipa: 'x a r ˈu ʐ ɨ j' },
  { text: 'Матусевича', ipa: 'm ə t u s ˈe v i t ɕ ə' },
  { text: 'Ольшевского', ipa: 'a l ʂ ˈe f s k ə v ə' },
  { text: 'Пономаренко', ipa: 'p ə n ə m a r ˈe n k ə' },
  { text: 'Гурского', ipa: 'ɡ ˈu r s k ə v ə' },
  { text: 'Есенина', ipa: 'j e s ˈe n i n ə' },
  { text: 'Плеханова', ipa: 'p l e x ˈa n ə v ə' },
  { text: 'Уборевича', ipa: 'u b a r ˈe v i t ɕ ə' },
  { text: 'Калиновского', ipa: 'k ə l i n ˈo f s k ə v ə' },
  { text: 'Каменногорская', ipa: 'k ə m e n a ɡ ˈo r s k ə j ə' },
  { text: 'Каменногорской', ipa: 'k ə m e n a ɡ ˈo r s k ə j' },
  { text: 'Бангалор', ipa: 'b ə n ɡ a l ˈo r' },
  { text: 'Калинина', ipa: 'k a l ˈi n i n ə' },
  { text: 'Франтишка', ipa: 'f r a n t ˈi ʂ k ə' },
  { text: 'Богушевича', ipa: 'b ə ɡ u ʂ ˈe v i t ɕ ə' },
  { text: 'Мясникова', ipa: 'm a s n i k ˈo v ə' },
  { text: 'Запорожская', ipa: 'z ə p a r ˈo ʂ s k ə j ə' },
  { text: 'Запорожской', ipa: 'z ə p a r ˈo ʂ s k ə j' },
  { text: 'Привокзальная', ipa: 'p r i v a k z ˈa l n ə j ə' },
  { text: 'Привокзальной', ipa: 'p r i v a k z ˈa l n ə j' },
  { text: 'Брыля', ipa: 'b r ˈɨ l a' },
  { text: 'Янки', ipa: 'j ˈa n k i' },

  // Станции метро и знаковые названия
  { text: 'Челюскинцев', ipa: 't ɕ e l ˈu s k i n t s ɨ f' },
  { text: 'Купаловская', ipa: 'k u p ˈa l ə f s k ə j ə' },
  { text: 'Купаловской', ipa: 'k u p ˈa l ə f s k ə j' },
  { text: 'Пролетарская', ipa: 'p r ə l e t ˈa r s k ə j ə' },
  { text: 'Могилёвская', ipa: 'm ə ɡ i l ˈo f s k ə j ə' },
  { text: 'Могилевская', ipa: 'm ə ɡ i l ˈo f s k ə j ə' },
  { text: 'Зеленолужская', ipa: 'z e l e n a l ˈu ʂ s k ə j ə' },
  { text: 'Ковальская', ipa: 'k a v ˈa l s k ə j ə' },
  { text: 'Неморшанский', ipa: 'n e m a r ʂ ˈa n s k i j' },
  { text: 'Слуцкий', ipa: 's l ˈu t s k i j' },
  { text: 'Гостинец', ipa: 'ɡ a s t ˈi n e t s' },
];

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

function pickSpeechifyPronunciations(cleanText) {
  const matched = [];
  for (const entry of SPEECHIFY_MINSK_PRONUNCIATIONS) {
    const escaped = entry.text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const rx = new RegExp(`(?<![а-яёa-z])${escaped}(?![а-яёa-z])`, 'i');
    if (rx.test(cleanText)) {
      matched.push(entry);
    }
  }
  return matched;
}

async function synthesizeSpeechifyTts(text, apiKey, geminiVoiceName) {
  const cleanText = stripCombiningStress(text).trim();
  if (!cleanText) return null;

  const voiceId = SPEECHIFY_RU_VOICE_MAP[geminiVoiceName] || 'vasilisa';
  const pronunciations = pickSpeechifyPronunciations(cleanText);

  const callSpeechify = async (withPron) => {
    const payload = {
      input: cleanText,
      voice_id: voiceId,
      language: 'ru-RU',
      model: 'simba-3.5',
      audio_format: 'mp3',
    };
    if (withPron && pronunciations.length) {
      payload.pronunciations = pronunciations;
    }
    return fetch(`${SPEECHIFY_API_BASE}/v1/audio/speech`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
    });
  };

  let resp = await callSpeechify(true);
  let pronNote = pronunciations.length ? `словарь: ${pronunciations.length} слов` : 'без словаря';

  if (resp.status === 400 && pronunciations.length) {
    const err400 = await resp.text().catch(() => '');
    pronNote = `словарь отклонён (${err400.slice(0, 60)})`;
    resp = await callSpeechify(false);
  }

  if (!resp.ok) {
    const errText = await resp.text().catch(() => '');
    throw new Error(`Speechify HTTP ${resp.status}: ${errText.slice(0, 120)}`);
  }

  const data = await resp.json();
  if (!data || !data.audio_data) throw new Error('Speechify не вернул аудио');

  const appliedWords = pronunciations.length ? `\n[Словарь произношения: ${pronunciations.map((p) => p.text).join(', ')}]` : '';
  return {
    audioBase64: data.audio_data,
    mimeType: 'audio/mpeg',
    provider: 'speechify',
    voiceUsed: `${voiceId}, ${pronNote}`,
    sentText: cleanText + appliedWords,
  };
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
    voiceUsed: 'google-translate',
    sentText: chunks.join(' '),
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

      // Режим 1: Озвучка (1. Gemini 3.8 Flash TTS -> 2. SpeechifyAI Simba 3.5 + IPA-словарь -> 3. Запасной голос)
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

        // Уровень 1: Студийный голос Gemini 3.8 Flash TTS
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
                  voiceUsed: voiceName,
                  sentText: geminiPrompt,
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

        // Уровень 2: Нативный русский нейроголос SpeechifyAI + полный фонетический словарь минских названий
        if (env.SPEECHIFY_API_KEY) {
          try {
            const speechifyAudio = await synthesizeSpeechifyTts(text, env.SPEECHIFY_API_KEY, voiceName);
            if (speechifyAudio && speechifyAudio.audioBase64) {
              return jsonResp(speechifyAudio);
            }
          } catch (spErr) {
            lastErr = String(spErr && spErr.message ? spErr.message : lastErr || 'Speechify TTS error');
          }
        }

        // Уровень 3: Крайний резерв — бесплатный русский голос (без ключей и лимитов)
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
