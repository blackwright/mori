import { getAnthropic } from '@/utils/anthropic';
import type { AnthropicLanguageModelOptions } from '@ai-sdk/anthropic';
import { convertToModelMessages, streamText, type UIMessage } from 'ai';
import { NextResponse } from 'next/server';
import SYSTEM_PROMPT from './prompt.txt';

export const maxDuration = 30;

export async function POST(req: Request) {
  const { messages }: { messages: UIMessage[] } = await req.json();

  try {
    const result = streamText({
      model: getAnthropic()('claude-haiku-5-5'),
      system: SYSTEM_PROMPT,
      messages: await convertToModelMessages(messages),
      providerOptions: {
        anthropic: { effort: 'low' } satisfies AnthropicLanguageModelOptions,
      },
    });

    return result.toUIMessageStreamResponse();
  } catch (e) {
    return NextResponse.json(
      e instanceof Error ? e.message : 'An unexpected error occurred',
      { status: 500 },
    );
  }
}
