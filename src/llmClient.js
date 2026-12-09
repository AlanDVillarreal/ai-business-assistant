// src/llmClient.js
import OpenAI from 'openai';
import Ajv from 'ajv';

const client = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
const ajv = new Ajv({ allErrors: true, strict: false });

const DEFAULT_MODEL = process.env.LLM_MODEL || 'gpt-4o-mini';

const JSON_SYSTEM_HINT =
  'Responde SIEMPRE con un único objeto JSON válido. ' +
  'No uses Markdown, ni bloques de código, ni texto adicional.';

export async function runPrompt(prompt, {
  system,
  model = DEFAULT_MODEL,
  temperature = 0,
  jsonSchema,
  schemaName = 'Response',
  maxRetries = 2,
} = {}) {
  const finalSystem = [system, jsonSchema ? JSON_SYSTEM_HINT : null]
    .filter(Boolean)
    .join('\n\n');

  const messages = [];
  if (finalSystem) messages.push({ role: 'system', content: finalSystem });
  messages.push({ role: 'user', content: prompt });

  const responseFormat = jsonSchema ? { type: 'json_object' } : undefined;

  const startedAt = Date.now();
  let lastError;

  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      const response = await client.chat.completions.create({
        model,
        temperature,
        messages,
        response_format: responseFormat,
      });

      const text = response.choices[0]?.message?.content?.trim() ?? '';
      const usage = response.usage ?? {};
      const latencyMs = Date.now() - startedAt;

      if (!jsonSchema) {
        return { text, json: null, usage, latencyMs, attempts: attempt + 1 };
      }

      const json = JSON.parse(text);
      const validate = ajv.compile(jsonSchema);
      if (!validate(json)) {
        throw new Error(
          `JSON inválido contra "${schemaName}": ` +
          ajv.errorsText(validate.errors, { separator: ' | ' }),
        );
      }

      return { text, json, usage, latencyMs, attempts: attempt + 1 };
    } catch (err) {
      lastError = err;
      if (attempt === maxRetries) break;
    }
  }

  throw lastError;
}