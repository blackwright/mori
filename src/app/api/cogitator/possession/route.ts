import { type PossessionExchange } from '@/app/cogitator/possession';
import { getAnthropic } from '@/utils/anthropic';
import type { AnthropicLanguageModelOptions } from '@ai-sdk/anthropic';
import { generateText, jsonSchema, Output, type UIMessage } from 'ai';
import { NextResponse } from 'next/server';
import SYSTEM_PROMPT from './prompt.txt';

export const maxDuration = 30;

const exchangeSchema = jsonSchema<PossessionExchange>({
  type: 'object',
  properties: {
    user: { type: 'string' },
    cogitator: { type: 'string' },
  },
  required: ['user', 'cogitator'],
  additionalProperties: false,
});

/**
 * Flattens the chat into a plain transcript. Sending it as text, rather than
 * replaying the original messages, keeps this request independent of the chat
 * route's system prompt and thinking blocks.
 */
function toTranscript(messages: UIMessage[]): string {
  return messages
    .map((message) => {
      const text = message.parts
        .map((part) => (part.type === 'text' ? part.text : ''))
        .join('')
        .replace(/^␁\d\s?/, '')
        .trim();

      if (!text) {
        return null;
      }

      return `${message.role === 'user' ? 'INQUISITOR' : 'COGITATOR'}: ${text}`;
    })
    .filter(Boolean)
    .join('\n\n');
}

export async function POST(req: Request) {
  const { messages }: { messages: UIMessage[] } = await req.json();

  try {
    const { output } = await generateText({
      model: getAnthropic()('claude-haiku-5-5'),
      system: SYSTEM_PROMPT,
      messages: [
        {
          role: 'user',
          content: `<transcript>\n${toTranscript(messages)}\n</transcript>\n\nWrite the final scene.`,
        },
      ],
      output: Output.array({ element: exchangeSchema }),
      providerOptions: {
        anthropic: { effort: 'low' } satisfies AnthropicLanguageModelOptions,
      },
    });

    return NextResponse.json(output);
  } catch (e) {
    return NextResponse.json(
      e instanceof Error ? e.message : 'An unexpected error occurred',
      { status: 500 },
    );
  }
}
