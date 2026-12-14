import { config } from '../config/env.js'
import { AppError } from '../utils/errors.js'

export const isAiProviderConfigured = () => {
  return Boolean(config.ai?.apiKey)
}

export const generateAiCompletion = async ({ systemPrompt, userMessage }) => {
  const provider = config.ai?.provider || 'gemini'
  const apiKey = config.ai?.apiKey || ''
  const model = config.ai?.model || 'gemini-2.0-flash'

  if (!apiKey) {
    throw new AppError(
      'AI Coach provider credentials are not configured on the server (AI_API_KEY missing).',
      503,
      'AI_PROVIDER_NOT_CONFIGURED'
    )
  }

  if (provider === 'openai') {
    let response
    try {
      response = await fetch('https://api.openai.com/v1/chat/completions', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${apiKey}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          model: model || 'gpt-4o-mini',
          temperature: 0.4,
          max_tokens: 500,
          messages: [
            { role: 'system', content: systemPrompt },
            { role: 'user', content: userMessage }
          ]
        })
      })
    } catch {
      throw new AppError('Unable to reach AI provider.', 502, 'AI_PROVIDER_UNREACHABLE')
    }

    const data = await response.json().catch(() => ({}))
    if (!response.ok) {
      throw new AppError(
        data?.error?.message || 'AI provider returned an error.',
        502,
        'AI_PROVIDER_ERROR'
      )
    }

    const replyText = data?.choices?.[0]?.message?.content?.trim()
    if (!replyText) {
      throw new AppError('AI provider returned an empty response.', 502, 'AI_PROVIDER_EMPTY')
    }

    return {
      provider: 'openai',
      model: data.model || model,
      reply: replyText,
      promptTokens: Number(data?.usage?.prompt_tokens) || 0,
      completionTokens: Number(data?.usage?.completion_tokens) || 0
    }
  }

  // Default: Google Gemini REST API
  let response
  try {
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
      model
    )}:generateContent?key=${encodeURIComponent(apiKey)}`

    response = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: systemPrompt }] },
        contents: [{ role: 'user', parts: [{ text: userMessage }] }],
        generationConfig: {
          temperature: 0.4,
          maxOutputTokens: 500
        }
      })
    })
  } catch {
    throw new AppError('Unable to reach AI provider.', 502, 'AI_PROVIDER_UNREACHABLE')
  }

  const data = await response.json().catch(() => ({}))
  if (!response.ok) {
    throw new AppError(
      data?.error?.message || 'AI provider returned an error.',
      502,
      'AI_PROVIDER_ERROR'
    )
  }

  const replyText = data?.candidates?.[0]?.content?.parts?.[0]?.text?.trim()
  if (!replyText) {
    throw new AppError('AI provider returned an empty response.', 502, 'AI_PROVIDER_EMPTY')
  }

  return {
    provider: 'gemini',
    model,
    reply: replyText,
    promptTokens: Number(data?.usageMetadata?.promptTokenCount) || 0,
    completionTokens: Number(data?.usageMetadata?.candidatesTokenCount) || 0
  }
}

export default {
  isAiProviderConfigured,
  generateAiCompletion
}
