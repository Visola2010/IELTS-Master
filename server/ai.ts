import fs from 'node:fs';
import { db } from './db.js';
import { decryptSecret } from './auth.js';

export type AiProvider = 'gemini' | 'openai';

export class AiNotConfiguredError extends Error {
  public readonly code = 'AI_NOT_CONFIGURED';
  public readonly status = 503;
  constructor(message?: string) {
    super(
      message ||
        'No AI API key is configured. Connect a Google Gemini API key (GEMINI_API_KEY) or OpenAI API key (OPENAI_API_KEY) in Settings -> AI Integration or in your server .env file.'
    );
  }
}

export class AiUnavailableError extends Error {
  public readonly code = 'AI_SERVICE_UNAVAILABLE';
  public readonly status = 502;
  constructor(message: string) {
    super(message);
  }
}

export interface ResolvedAiConfig {
  provider: AiProvider;
  apiKey: string;
  model: string;
  source: 'user' | 'env';
}

export interface AiConfigStatus {
  configured: boolean;
  provider: AiProvider;
  model: string;
  source: 'user' | 'env' | 'none';
  envGeminiAvailable: boolean;
  envOpenAiAvailable: boolean;
  instructions: string;
}

export function resolveAiConfig(userId: number): ResolvedAiConfig | null {
  const row = db
    .prepare(`SELECT provider, api_key_encrypted, model FROM user_ai_settings WHERE user_id = ?`)
    .get(userId) as { provider: string; api_key_encrypted: string; model: string } | undefined;

  if (row && row.api_key_encrypted) {
    const key = decryptSecret(row.api_key_encrypted);
    if (key) {
      const provider: AiProvider = row.provider === 'openai' ? 'openai' : 'gemini';
      const defaultModel = provider === 'openai' ? 'gpt-4o-mini' : 'gemini-2.5-flash';
      return {
        provider,
        apiKey: key,
        model: row.model || defaultModel,
        source: 'user',
      };
    }
  }

  const preferredProvider = row?.provider === 'openai' ? 'openai' : 'gemini';

  if (preferredProvider === 'openai' && process.env.OPENAI_API_KEY) {
    return {
      provider: 'openai',
      apiKey: process.env.OPENAI_API_KEY,
      model: row?.model || process.env.OPENAI_MODEL || 'gpt-4o-mini',
      source: 'env',
    };
  }

  if (process.env.GEMINI_API_KEY) {
    return {
      provider: 'gemini',
      apiKey: process.env.GEMINI_API_KEY,
      model: row?.model || process.env.GEMINI_MODEL || 'gemini-2.5-flash',
      source: 'env',
    };
  }

  if (process.env.OPENAI_API_KEY) {
    return {
      provider: 'openai',
      apiKey: process.env.OPENAI_API_KEY,
      model: row?.model || process.env.OPENAI_MODEL || 'gpt-4o-mini',
      source: 'env',
    };
  }

  return null;
}

export function getAiConfigStatus(userId: number): AiConfigStatus {
  const resolved = resolveAiConfig(userId);
  const envGeminiAvailable = Boolean(process.env.GEMINI_API_KEY);
  const envOpenAiAvailable = Boolean(process.env.OPENAI_API_KEY);

  if (!resolved) {
    return {
      configured: false,
      provider: 'gemini',
      model: 'gemini-2.5-flash',
      source: 'none',
      envGeminiAvailable,
      envOpenAiAvailable,
      instructions:
        'Connect either a Google Gemini API key or an OpenAI API key in Settings -> AI Integration (or set GEMINI_API_KEY / OPENAI_API_KEY in .env) to enable live AI Writing evaluation, AI Coach, Speaking assessment, and AI practice generation.',
    };
  }

  return {
    configured: true,
    provider: resolved.provider,
    model: resolved.model,
    source: resolved.source,
    envGeminiAvailable,
    envOpenAiAvailable,
    instructions: `Connected via ${resolved.source === 'user' ? 'your saved personal API key' : 'server .env configuration'} (${resolved.provider} · ${resolved.model}).`,
  };
}

function extractJsonBlock(raw: string): string {
  const trimmed = raw.trim();
  if (trimmed.startsWith('{') || trimmed.startsWith('[')) return trimmed;
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fenced && fenced[1]) return fenced[1].trim();
  const firstBrace = trimmed.indexOf('{');
  const lastBrace = trimmed.lastIndexOf('}');
  if (firstBrace !== -1 && lastBrace > firstBrace) {
    return trimmed.slice(firstBrace, lastBrace + 1);
  }
  return trimmed;
}

export async function callAiText(
  userId: number,
  systemPrompt: string,
  userPrompt: string,
  options?: { jsonMode?: boolean; temperature?: number }
): Promise<string> {
  const cfg = resolveAiConfig(userId);
  if (!cfg) {
    throw new AiNotConfiguredError();
  }

  const temperature = options?.temperature ?? 0.3;

  try {
    if (cfg.provider === 'gemini') {
      const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
        cfg.model
      )}:generateContent?key=${encodeURIComponent(cfg.apiKey)}`;

      const body: Record<string, unknown> = {
        systemInstruction: { parts: [{ text: systemPrompt }] },
        contents: [{ role: 'user', parts: [{ text: userPrompt }] }],
        generationConfig: {
          temperature,
          ...(options?.jsonMode ? { responseMimeType: 'application/json' } : {}),
        },
      };

      const resp = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(45000),
      });

      if (!resp.ok) {
        const errText = await resp.text().catch(() => '');
        throw new AiUnavailableError(
          `Gemini API returned HTTP ${resp.status}. Please check your API key, quota, and model name (${cfg.model}). ${errText.slice(0, 220)}`
        );
      }

      const data = (await resp.json()) as {
        candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
      };
      const text = data.candidates?.[0]?.content?.parts?.[0]?.text;
      if (!text) {
        throw new AiUnavailableError('Gemini returned an empty response.');
      }
      return text;
    } else {
      const url = 'https://api.openai.com/v1/chat/completions';
      const body: Record<string, unknown> = {
        model: cfg.model,
        temperature,
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userPrompt },
        ],
        ...(options?.jsonMode ? { response_format: { type: 'json_object' } } : {}),
      };

      const resp = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${cfg.apiKey}`,
        },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(45000),
      });

      if (!resp.ok) {
        const errText = await resp.text().catch(() => '');
        throw new AiUnavailableError(
          `OpenAI API returned HTTP ${resp.status}. Please check your API key, billing, and model name (${cfg.model}). ${errText.slice(0, 220)}`
        );
      }

      const data = (await resp.json()) as {
        choices?: Array<{ message?: { content?: string } }>;
      };
      const text = data.choices?.[0]?.message?.content;
      if (!text) {
        throw new AiUnavailableError('OpenAI returned an empty response.');
      }
      return text;
    }
  } catch (err) {
    if (err instanceof AiNotConfiguredError || err instanceof AiUnavailableError) {
      throw err;
    }
    throw new AiUnavailableError(
      `Could not reach ${cfg.provider.toUpperCase()} AI service: ${
        err instanceof Error ? err.message : String(err)
      }`
    );
  }
}

export async function callAiJson<T>(
  userId: number,
  systemPrompt: string,
  userPrompt: string
): Promise<T> {
  const raw = await callAiText(userId, systemPrompt, userPrompt, {
    jsonMode: true,
    temperature: 0.25,
  });
  try {
    return JSON.parse(extractJsonBlock(raw)) as T;
  } catch {
    throw new AiUnavailableError(
      'The AI provider returned a non-JSON response. Please try again or switch models in Settings.'
    );
  }
}

export async function transcribeAudioWithAi(
  userId: number,
  filePath: string,
  mimeType: string
): Promise<string> {
  const cfg = resolveAiConfig(userId);
  if (!cfg) {
    throw new AiNotConfiguredError(
      'Audio transcription via AI requires a Gemini or OpenAI API key in Settings -> AI Integration (or use live browser Speech Recognition while recording).'
    );
  }

  const audioBuffer = fs.readFileSync(filePath);
  if (audioBuffer.length < 100) {
    throw new AiUnavailableError('Recorded audio file is empty or too short to transcribe.');
  }

  try {
    if (cfg.provider === 'openai') {
      const form = new FormData();
      const blob = new Blob([audioBuffer], { type: mimeType || 'audio/webm' });
      const ext = mimeType.includes('wav') ? 'wav' : mimeType.includes('mp4') ? 'm4a' : 'webm';
      form.append('file', blob, `speaking.${ext}`);
      form.append('model', 'whisper-1');
      form.append('language', 'en');

      const resp = await fetch('https://api.openai.com/v1/audio/transcriptions', {
        method: 'POST',
        headers: { Authorization: `Bearer ${cfg.apiKey}` },
        body: form,
        signal: AbortSignal.timeout(45000),
      });

      if (!resp.ok) {
        const errText = await resp.text().catch(() => '');
        throw new AiUnavailableError(
          `OpenAI Whisper transcription failed (HTTP ${resp.status}): ${errText.slice(0, 200)}`
        );
      }
      const data = (await resp.json()) as { text?: string };
      return (data.text || '').trim();
    } else {
      const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
        cfg.model
      )}:generateContent?key=${encodeURIComponent(cfg.apiKey)}`;
      const base64Audio = audioBuffer.toString('base64');
      const normalizedMime = mimeType.split(';')[0] || 'audio/webm';

      const resp = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [
            {
              role: 'user',
              parts: [
                {
                  text: 'Transcribe this IELTS Speaking audio recording verbatim in English. Preserve natural filler words (such as um, uh, like, you know) and pauses accurately. Return only the transcript text with no commentary.',
                },
                {
                  inlineData: {
                    mimeType: normalizedMime,
                    data: base64Audio,
                  },
                },
              ],
            },
          ],
          generationConfig: { temperature: 0.1 },
        }),
        signal: AbortSignal.timeout(45000),
      });

      if (!resp.ok) {
        const errText = await resp.text().catch(() => '');
        throw new AiUnavailableError(
          `Gemini audio transcription failed (HTTP ${resp.status}): ${errText.slice(0, 200)}`
        );
      }

      const data = (await resp.json()) as {
        candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
      };
      return (data.candidates?.[0]?.content?.parts?.[0]?.text || '').trim();
    }
  } catch (err) {
    if (err instanceof AiNotConfiguredError || err instanceof AiUnavailableError) throw err;
    throw new AiUnavailableError(
      `Audio transcription error: ${err instanceof Error ? err.message : String(err)}`
    );
  }
}
