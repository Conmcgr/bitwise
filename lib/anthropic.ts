import Anthropic from '@anthropic-ai/sdk'

export const anthropic = new Anthropic({
  apiKey: process.env.ANTHROPIC_API_KEY!
})

export const MODEL = 'claude-sonnet-4-6'

export async function generateWithRetry<T>(
  fn: () => Promise<T>,
  retries = 3,
  delayMs = 1000
): Promise<T> {
  for (let i = 0; i < retries; i++) {
    try {
      return await fn()
    } catch (err) {
      if (i === retries - 1) throw err
      const isRetryable =
        err instanceof Anthropic.APIError &&
        (err.status === 429 || err.status >= 500)
      if (!isRetryable) throw err
      await new Promise(r => setTimeout(r, delayMs * Math.pow(2, i)))
    }
  }
  throw new Error('Max retries exceeded')
}
