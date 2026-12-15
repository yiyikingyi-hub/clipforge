/**
 * OpenAI-compatible LLM & TTS Client (Zero Dependencies).
 * Works with OpenAI, DeepSeek, Qwen, SiliconFlow, OpenRouter, or local Ollama endpoints.
 * Credentials are strictly supplied via environment variables or runtime options (never hardcoded).
 */

import fs from 'node:fs/promises';
import path from 'node:path';

/**
 * Resolve LLM configuration from explicit options or environment variables.
 * @param {{ apiKey?: string, baseUrl?: string, model?: string, ttsModel?: string, ttsVoice?: string }} [options]
 */
export function resolveAiConfig(options = {}) {
  const apiKey = options.apiKey || process.env.CLIPFORGE_API_KEY || process.env.OPENAI_API_KEY || '';
  const baseUrl = (
    options.baseUrl ||
    process.env.CLIPFORGE_BASE_URL ||
    process.env.OPENAI_BASE_URL ||
    'https://api.openai.com/v1'
  ).replace(/\/+$/, '');
  const model = options.model || process.env.CLIPFORGE_MODEL || process.env.OPENAI_MODEL || 'gpt-4o-mini';
  const ttsModel = options.ttsModel || process.env.CLIPFORGE_TTS_MODEL || 'tts-1';
  const ttsVoice = options.ttsVoice || process.env.CLIPFORGE_TTS_VOICE || 'alloy';

  return {
    enabled: Boolean(apiKey),
    apiKey,
    baseUrl,
    model,
    ttsModel,
    ttsVoice
  };
}

/**
 * Extract JSON object from a model text response (handles ```json fences).
 * @param {string} raw
 */
export function parseJsonFromModel(raw) {
  const trimmed = String(raw || '').trim();
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fenced ? fenced[1].trim() : trimmed;
  const start = candidate.indexOf('{');
  const end = candidate.lastIndexOf('}');
  if (start === -1 || end === -1 || end <= start) {
    throw new Error('Model response did not contain a valid JSON object.');
  }
  return JSON.parse(candidate.slice(start, end + 1));
}

/**
 * Request structured JSON storyboard from any OpenAI-compatible Chat Completions endpoint.
 * @param {{
 *   systemPrompt: string,
 *   userPrompt: string,
 *   config?: object,
 *   timeoutMs?: number
 * }} params
 */
export async function requestStructuredJson(params) {
  const cfg = resolveAiConfig(params.config);
  if (!cfg.enabled) {
    throw new Error('AI API key is not configured (set CLIPFORGE_API_KEY or OPENAI_API_KEY).');
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), params.timeoutMs ?? 45000);

  try {
    const res = await fetch(`${cfg.baseUrl}/chat/completions`, {
      method: 'POST',
      signal: controller.signal,
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${cfg.apiKey}`
      },
      body: JSON.stringify({
        model: cfg.model,
        temperature: 0.55,
        response_format: { type: 'json_object' },
        messages: [
          { role: 'system', content: params.systemPrompt },
          { role: 'user', content: params.userPrompt }
        ]
      })
    });

    if (!res.ok) {
      const errBody = await res.text().catch(() => '');
      throw new Error(`LLM API returned HTTP ${res.status}: ${errBody.slice(0, 240)}`);
    }

    const payload = await res.json();
    const content = payload.choices?.[0]?.message?.content;
    if (!content) {
      throw new Error('LLM API returned empty message content.');
    }

    return parseJsonFromModel(content);
  } finally {
    clearTimeout(timeout);
  }
}

/**
 * Synthesize spoken voiceover via an OpenAI-compatible /audio/speech endpoint.
 * @param {{ text: string, outputPath: string, config?: object, speed?: number }} params
 * @returns {Promise<{ outputPath: string, bytes: number }>}
 */
export async function synthesizeVoiceover(params) {
  const cfg = resolveAiConfig(params.config);
  if (!cfg.enabled) {
    throw new Error('TTS requires CLIPFORGE_API_KEY or OPENAI_API_KEY.');
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 45000);

  try {
    const res = await fetch(`${cfg.baseUrl}/audio/speech`, {
      method: 'POST',
      signal: controller.signal,
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${cfg.apiKey}`
      },
      body: JSON.stringify({
        model: cfg.ttsModel,
        voice: cfg.ttsVoice,
        input: params.text,
        speed: params.speed ?? 1.05,
        response_format: 'mp3'
      })
    });

    if (!res.ok) {
      const errBody = await res.text().catch(() => '');
      throw new Error(`TTS API returned HTTP ${res.status}: ${errBody.slice(0, 240)}`);
    }

    const arrayBuf = await res.arrayBuffer();
    const buf = Buffer.from(arrayBuf);
    await fs.mkdir(path.dirname(params.outputPath), { recursive: true });
    await fs.writeFile(params.outputPath, buf);
    return { outputPath: params.outputPath, bytes: buf.length };
  } finally {
    clearTimeout(timeout);
  }
}
