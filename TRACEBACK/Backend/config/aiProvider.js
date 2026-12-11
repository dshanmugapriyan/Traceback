const { isPlaceholder } = require('./env');

function getAIConfig() {
  const apiKey = process.env.AI_API_KEY;
  const model = process.env.AI_MODEL;
  const baseUrl = process.env.AI_BASE_URL;

  const configured = !isPlaceholder(apiKey);
  return {
    configured,
    apiKey: configured ? apiKey.trim() : '',
    model: isPlaceholder(model) ? 'gpt-4o-mini' : model.trim(),
    baseUrl: isPlaceholder(baseUrl)
      ? 'https://api.openai.com/v1'
      : baseUrl.trim().replace(/\/+$/, ''),
  };
}

/**
 * Invokes an OpenAI-compatible Chat Completions API strictly from the backend.
 * Accepts an optional fetchImpl override for unit testing with mocked providers.
 */
async function callAIProvider(
  { systemPrompt, userPrompt, temperature = 0.2, maxTokens = 1600, responseFormatJson = true },
  deps = {}
) {
  const config = getAIConfig();
  if (!config.configured) {
    return {
      ok: false,
      fallbackRequired: true,
      reason: 'AI_API_KEY is not configured in Backend/.env.',
      model: config.model,
    };
  }

  const fetchImpl = deps.fetch || globalThis.fetch;
  if (typeof fetchImpl !== 'function') {
    return {
      ok: false,
      fallbackRequired: true,
      reason: 'HTTP fetch client is unavailable in the current Node runtime.',
      model: config.model,
    };
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 30000);

  try {
    const endpoint = `${config.baseUrl}/chat/completions`;
    const body = {
      model: config.model,
      temperature,
      max_tokens: maxTokens,
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userPrompt },
      ],
    };

    if (responseFormatJson) {
      body.response_format = { type: 'json_object' };
    }

    const headers = {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${config.apiKey}`,
    };

    if (config.baseUrl.includes('openrouter.ai')) {
      headers['HTTP-Referer'] = process.env.FRONTEND_URL || 'http://localhost:5173';
      headers['X-Title'] = 'TRACEBACK';
    }

    let response = await fetchImpl(endpoint, {
      method: 'POST',
      headers,
      body: JSON.stringify(body),
      signal: controller.signal,
    });

    // Some OpenRouter models do not support response_format; retry once without it on HTTP 400
    if (response.status === 400 && body.response_format) {
      delete body.response_format;
      response = await fetchImpl(endpoint, {
        method: 'POST',
        headers,
        body: JSON.stringify(body),
        signal: controller.signal,
      });
    }

    if (!response.ok) {
      const errorText = await response.text().catch(() => '');
      return {
        ok: false,
        fallbackRequired: true,
        reason: `AI provider returned HTTP ${response.status}: ${errorText.slice(0, 200)}`,
        model: config.model,
      };
    }

    const data = await response.json();
    const content = data?.choices?.[0]?.message?.content;
    if (!content) {
      return {
        ok: false,
        fallbackRequired: true,
        reason: 'AI provider returned an empty completion payload.',
        model: config.model,
      };
    }

    return {
      ok: true,
      fallbackRequired: false,
      content,
      model: data?.model || config.model,
      usage: data?.usage || null,
    };
  } catch (error) {
    return {
      ok: false,
      fallbackRequired: true,
      reason:
        error.name === 'AbortError'
          ? 'AI provider request timed out after 30s.'
          : `AI provider request failed: ${error.message}`,
      model: config.model,
    };
  } finally {
    clearTimeout(timeout);
  }
}

module.exports = {
  getAIConfig,
  callAIProvider,
};
