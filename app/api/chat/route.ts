import { NextRequest, NextResponse } from 'next/server';
import { toolDefinitions, executeTool } from '@/lib/tools';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

interface Message {
  role: 'user' | 'assistant' | 'system';
  content: string;
}

export async function POST(req: NextRequest) {
  try {
    const { messages } = await req.json();

    const encoder = new TextEncoder();
    const stream = new TransformStream();
    const writer = stream.writable.getWriter();

    // Start the async processing
    processChat(messages, writer, encoder).catch(console.error);

    return new Response(stream.readable, {
      headers: {
        'Content-Type': 'text/event-stream',
        'Cache-Control': 'no-cache',
        'Connection': 'keep-alive',
      },
    });
  } catch (error: any) {
    console.error('Chat API error:', error);
    return NextResponse.json(
      { error: error.message || 'Internal server error' },
      { status: 500 }
    );
  }
}

async function processChat(
  messages: Message[],
  writer: WritableStreamDefaultWriter,
  encoder: TextEncoder
) {
  const apiKey = process.env.OPENDOOR_API_KEY;
  const apiUrl = 'https://api.moonshot.cn/v1/chat/completions';

  try {
    // Send initial thinking event
    await sendEvent(writer, encoder, {
      type: 'thinking',
      data: { content: 'Analyzing your request...' },
    });

    const response = await fetch(apiUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model: 'moonshot-v1-auto',
        messages,
        tools: toolDefinitions,
        temperature: 0.7,
        stream: true,
      }),
    });

    if (!response.ok) {
      throw new Error(`API request failed: ${response.statusText}`);
    }

    const reader = response.body?.getReader();
    if (!reader) {
      throw new Error('No response body');
    }

    const decoder = new TextDecoder();
    let buffer = '';
    let fullContent = '';
    let toolCalls: any[] = [];

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;

      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split('\n');
      buffer = lines.pop() || '';

      for (const line of lines) {
        if (line.trim() === '' || line.trim() === 'data: [DONE]') continue;
        if (!line.startsWith('data: ')) continue;

        try {
          const json = JSON.parse(line.substring(6));
          const delta = json.choices?.[0]?.delta;

          if (!delta) continue;

          // Handle thinking/reasoning tokens
          if (delta.reasoning_content) {
            await sendEvent(writer, encoder, {
              type: 'thinking',
              data: { content: delta.reasoning_content },
            });
          }

          // Handle content
          if (delta.content) {
            fullContent += delta.content;
            await sendEvent(writer, encoder, {
              type: 'content',
              data: { content: delta.content },
            });
          }

          // Handle tool calls
          if (delta.tool_calls) {
            for (const toolCall of delta.tool_calls) {
              const index = toolCall.index;

              if (!toolCalls[index]) {
                toolCalls[index] = {
                  id: toolCall.id || `tool_${index}`,
                  name: '',
                  arguments: '',
                };
              }

              if (toolCall.function?.name) {
                toolCalls[index].name = toolCall.function.name;
              }

              if (toolCall.function?.arguments) {
                toolCalls[index].arguments += toolCall.function.arguments;
              }

              // If we have complete tool call info, execute it
              if (toolCalls[index].name && toolCalls[index].arguments) {
                try {
                  const args = JSON.parse(toolCalls[index].arguments);

                  await sendEvent(writer, encoder, {
                    type: 'tool_call',
                    data: {
                      id: toolCalls[index].id,
                      name: toolCalls[index].name,
                      arguments: args,
                    },
                  });

                  // Execute the tool
                  const result = await executeTool(toolCalls[index].name, args);

                  await sendEvent(writer, encoder, {
                    type: 'tool_result',
                    data: {
                      id: toolCalls[index].id,
                      name: toolCalls[index].name,
                      result,
                    },
                  });

                  // Clear this tool call so we don't process it again
                  toolCalls[index].processed = true;
                } catch (e) {
                  console.error('Tool execution error:', e);
                }
              }
            }
          }
        } catch (e) {
          console.error('Parse error:', e);
        }
      }
    }

    await sendEvent(writer, encoder, { type: 'done', data: {} });
  } catch (error: any) {
    await sendEvent(writer, encoder, {
      type: 'error',
      data: { error: error.message },
    });
  } finally {
    await writer.close();
  }
}

async function sendEvent(
  writer: WritableStreamDefaultWriter,
  encoder: TextEncoder,
  event: any
) {
  const data = `data: ${JSON.stringify(event)}\n\n`;
  await writer.write(encoder.encode(data));
}
