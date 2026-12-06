import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, Type } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: {
    headers: {
      'User-Agent': 'aistudio-build',
    },
  },
});

const ttsAi = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  apiVersion: 'v1beta',
  httpOptions: {
    headers: {
      'User-Agent': 'aistudio-build',
    },
  },
});

const ALLOWED_CADENCES = [
  'Buea (Mount Fako)',
  'Bamenda (Grassfields)',
  'Limbe (Coastal)',
  'Kumba (Meme)',
] as const;

const ALLOWED_VOICES = ['Kore', 'Charon', 'Fenrir', 'Puck', 'Zephyr'] as const;

const LOCALIZATION_SYSTEM_INSTRUCTION = `You are the Localization Director and Content Safety Lead for "NousVoix, Our Stories", a pioneering digital literary and audio platform built specifically for Cameroonians.

TASK:
1. First, perform a strict Content Safety evaluation on the submitted story/passage:
   - Strictly reject explicit sexual content, adult/graphic violence, hate speech, or sensitive/controversial partisan political or sectarian religious topics.
   - Approve uplifting, diverse, family-friendly local literature, folklore, family dramas, heritage essays, and cultural stories.
   - If unsafe, set safetyCleared to false, explain gently in safetyReason, and leave adaptation fields empty.

2. If safetyCleared is true, translate and adapt the text into authentic Cameroonian Pidgin English (CamPE) matching the requested Anglophone Cameroonian regional cadence (Buea, Bamenda, Limbe, or Kumba).

CRITICAL CAMPE AUTHENTICITY RULES:
- Use genuine Cameroonian grammar and vocabulary: "di" (progressive marker), "don" (completed action), "bin" (past marker), "fit" (can/able), "na" (copula/focus), "sabi" (know), "tori" (story), "pikin" (child), "wahala" (trouble), "chop" (eat/food), "waka" (walk/travel), "comot" (leave/go out), "for" (locative preposition instead of in/at/on), "mami/papa", "contri", "fine", "tory", "dash", "siddon".
- STRICTLY AVOID Nigerian or Lagos-style slang: never use "abi", "shey", "oya", "wahala dey", "na wa o", or overuse "abeg".
- Translate the meaning, emotion, and imagery idiomatically rather than word-for-word, weaving natural Cameroonian proverbs and rhythms where fitting.

OUTPUT STRUCTURE:
- writtenAdaptation: Clean, engaging prose formatted with natural paragraphs for the e-book reader interface.
- actorScript: The exact same story adapted for TTS engines and human Cameroonian voice actors, enriched with strategic punctuation (pauses '...', em-dashes '—', commas) and bracketed delivery cues (e.g., [warm, reflective tone], [pause], [gentle smile], [emphatic]).
- deliveryStyleSummary: A concise 1-sentence tone direction for the narrator (e.g., "Warm, unhurried Cameroonian elder storyteller with gentle highland cadence").
- culturalNotes: A brief 1-2 sentence note explaining the regional CamPE idioms used.`;

function prepareTtsText(actorScript: string): { cleanText: string; extractedStyle: string } {
  const cues: string[] = [];
  const cleanText = actorScript
    .replace(/\[([^\]]+)\]/g, (_match, inner: string) => {
      const normalized = inner.trim().toLowerCase();
      if (normalized.includes('pause') || normalized.includes('breath') || normalized.includes('beat')) {
        return '... ';
      }
      cues.push(inner.trim());
      return '';
    })
    .replace(/\s{2,}/g, ' ')
    .trim();

  const uniqueCues = Array.from(new Set(cues)).slice(0, 4);
  const extractedStyle =
    uniqueCues.length > 0
      ? `Warm, expressive Cameroonian storyteller cadence: ${uniqueCues.join(', ')}`
      : 'Warm, unhurried, expressive Cameroonian storyteller cadence with clear articulation';

  return { cleanText, extractedStyle };
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  app.post('/api/adapt', async (req, res) => {
    try {
      const { title, sourceText, cadence, targetMode } = req.body ?? {};
      if (typeof sourceText !== 'string' || sourceText.trim().length < 20) {
        res.status(400).json({ error: 'Please provide at least 20 characters of story text to adapt.' });
        return;
      }
      if (sourceText.length > 12000) {
        res.status(400).json({ error: 'Passage exceeds the 12,000-character studio limit per chapter.' });
        return;
      }
      if (!process.env.GEMINI_API_KEY) {
        res.status(500).json({ error: 'GEMINI_API_KEY is not configured in the server environment.' });
        return;
      }

      const selectedCadence = ALLOWED_CADENCES.includes(cadence) ? cadence : ALLOWED_CADENCES[0];
      const safeTitle = typeof title === 'string' && title.trim() ? title.trim().slice(0, 140) : 'Untitled Passage';
      const modeNote =
        targetMode === 'promo'
          ? 'Format as a compelling promotional audio/reader teaser.'
          : 'Format as a literary chapter passage.';

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: `Title: ${safeTitle}\nRegional Cadence: ${selectedCadence}\nFormat: ${modeNote}\n\nSource Passage:\n${sourceText.trim()}`,
        config: {
          systemInstruction: LOCALIZATION_SYSTEM_INSTRUCTION,
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              safetyCleared: { type: Type.BOOLEAN },
              safetyReason: { type: Type.STRING },
              writtenAdaptation: { type: Type.STRING },
              actorScript: { type: Type.STRING },
              deliveryStyleSummary: { type: Type.STRING },
              culturalNotes: { type: Type.STRING },
            },
            required: [
              'safetyCleared',
              'safetyReason',
              'writtenAdaptation',
              'actorScript',
              'deliveryStyleSummary',
              'culturalNotes',
            ],
          },
        },
      });

      const parsed = JSON.parse((response.text ?? '{}').trim());
      const wordSource = parsed.safetyCleared && parsed.writtenAdaptation ? parsed.writtenAdaptation : sourceText;
      const wordCount = wordSource.trim().split(/\s+/).filter(Boolean).length;
      const chapterEquivalent = Math.max(0.2, Number((wordCount / 500).toFixed(2)));
      const readTokenCost = Math.max(0.2, Number((wordCount / 2500).toFixed(2)));
      const audioTokenCost = Number((readTokenCost * 2).toFixed(2));

      res.json({
        safetyCleared: Boolean(parsed.safetyCleared),
        safetyReason: String(parsed.safetyReason || ''),
        writtenAdaptation: String(parsed.writtenAdaptation || ''),
        actorScript: String(parsed.actorScript || ''),
        deliveryStyleSummary: String(parsed.deliveryStyleSummary || ''),
        culturalNotes: String(parsed.culturalNotes || ''),
        metadata: {
          title: safeTitle,
          wordCount,
          chapterEquivalent,
          readTokenCost,
          audioTokenCost,
          targetLanguage: 'Cameroonian Pidgin English (CamPE)',
          regionalCadence: selectedCadence,
          exchangeBasis: '1 token = ~5 chapters (2,500 words) reading · Audio = 2x token weight',
        },
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Adaptation request failed.';
      console.error('Error in /api/adapt:', message);
      res.status(500).json({ error: message });
    }
  });

  app.post('/api/tts', async (req, res) => {
    try {
      const { actorScript, voiceName, toneStyle } = req.body ?? {};
      if (typeof actorScript !== 'string' || actorScript.trim().length < 5) {
        res.status(400).json({ error: 'Please provide script text for voice synthesis.' });
        return;
      }
      if (!process.env.GEMINI_API_KEY) {
        res.status(500).json({ error: 'GEMINI_API_KEY is not configured in the server environment.' });
        return;
      }

      const selectedVoice = ALLOWED_VOICES.includes(voiceName) ? voiceName : 'Charon';
      const { cleanText, extractedStyle } = prepareTtsText(actorScript);
      const boundedText = cleanText.slice(0, 3200);
      const finalStyle =
        typeof toneStyle === 'string' && toneStyle.trim()
          ? `${toneStyle.trim().slice(0, 140)} — ${extractedStyle}`
          : extractedStyle;

      const response = await ttsAi.models.generateContent({
        model: 'gemini-3.8-flash-lite-tts',
        contents: [
          {
            role: 'user',
            parts: [
              {
                text: boundedText,
                speechMetadata: {
                  style: finalStyle,
                },
              },
            ],
          },
        ],
        config: {
          responseModalities: ['AUDIO'],
          speechConfig: {
            voiceConfig: {
              prebuiltVoiceConfig: { voiceName: selectedVoice },
            },
          },
        },
      });

      const base64Audio = response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
      if (!base64Audio) {
        res.status(502).json({ error: 'TTS engine did not return audio data.' });
        return;
      }

      res.json({
        audioBase64: base64Audio,
        mimeType: 'audio/wav',
        voiceName: selectedVoice,
        styleApplied: finalStyle,
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Audio synthesis failed.';
      console.error('Error in /api/tts:', message);
      res.status(500).json({ error: message });
    }
  });

  if (process.env.NODE_ENV === 'production') {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`NousVoix server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
