import { NextRequest, NextResponse } from 'next/server';
import { toolDefinitions, executeTool } from '@/lib/tools';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

// Maximum number of tool-calling iterations to prevent infinite loops
const MAX_ITERATIONS = 5;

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
  const apiKey = process.env.OPENROUTER_API_KEY;
  const apiUrl = 'https://openrouter.ai/api/v1/chat/completions';

  try {
    // Send initial thinking event
    await sendEvent(writer, encoder, {
      type: 'thinking',
      data: { content: 'Analyzing your request...' },
    });

    let conversationHistory = [...messages];
    let iteration = 0;

    // Loop until no more tool calls or max iterations reached
    while (iteration < MAX_ITERATIONS) {
      iteration++;

      // Make API call
      const response = await fetch(apiUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${apiKey}`,
          'HTTP-Referer': process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000',
          'X-Title': 'Kimi K2 Thinking Demo',
        },
        body: JSON.stringify({
          model: 'moonshotai/kimi-k2-thinking',
          messages: conversationHistory,
          tools: toolDefinitions,
          temperature: 0.7,
          stream: true,
          reasoning: { enabled: true },
        }),
      });

      if (!response.ok) {
        const errorBody = await response.text();
        console.error('API Error Response:', errorBody);
        throw new Error(`API request failed (${response.status}): ${response.statusText} - ${errorBody}`);
      }

      const reader = response.body?.getReader();
      if (!reader) {
        throw new Error('No response body');
      }

      const decoder = new TextDecoder();
      let buffer = '';
      let content = '';
      let collectedToolCalls: any[] = [];

      // Process stream - collect thinking, content, and tool calls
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
            const thinkingContent = delta.reasoning_content || delta.reasoning || delta.thoughts;
            if (thinkingContent && thinkingContent.trim()) {
              await sendEvent(writer, encoder, {
                type: 'thinking',
                data: { content: thinkingContent },
              });
            }

            // Handle content
            if (delta.content && delta.content.trim()) {
              content += delta.content;
            }

            // Collect tool calls
            if (delta.tool_calls) {
              for (const toolCall of delta.tool_calls) {
                const index = toolCall.index;

                if (!collectedToolCalls[index]) {
                  collectedToolCalls[index] = {
                    id: toolCall.id || `tool_${index}`,
                    type: 'function',
                    function: {
                      name: '',
                      arguments: '',
                    },
                  };
                }

                if (toolCall.function?.name) {
                  collectedToolCalls[index].function.name = toolCall.function.name;
                }

                if (toolCall.function?.arguments) {
                  collectedToolCalls[index].function.arguments += toolCall.function.arguments;
                }
              }
            }
          } catch (e) {
            console.error('Parse error in stream:', e);
          }
        }
      }

      // Filter out empty tool calls
      const validToolCalls = collectedToolCalls.filter(t => t && t.function.name);

      // If no tool calls, this is the final response - stream content and exit
      if (validToolCalls.length === 0) {
        if (content) {
          await sendEvent(writer, encoder, {
            type: 'content',
            data: { content },
          });
        }
        break;
      }

      // Add assistant message with tool calls to conversation history
      conversationHistory.push({
        role: 'assistant',
        content: content || '',
        tool_calls: validToolCalls.map(tc => ({
          id: tc.id,
          type: 'function',
          function: {
            name: tc.function.name,
            arguments: tc.function.arguments,
          },
        })),
      } as any);

      // Execute all collected tools
      const toolResults: any[] = [];
      for (const toolCall of validToolCalls) {
        try {
          const args = JSON.parse(toolCall.function.arguments);

          await sendEvent(writer, encoder, {
            type: 'tool_call',
            data: {
              id: toolCall.id,
              name: toolCall.function.name,
              arguments: args,
            },
          });

          // Execute the tool
          const result = await executeTool(toolCall.function.name, args);

          await sendEvent(writer, encoder, {
            type: 'tool_result',
            data: {
              id: toolCall.id,
              name: toolCall.function.name,
              result,
            },
          });

          toolResults.push({
            tool_call_id: toolCall.id,
            role: 'tool',
            name: toolCall.function.name,
            content: JSON.stringify(result),
          });
        } catch (e) {
          console.error('Tool execution error:', e);
        }
      }

      // Add tool results to conversation history
      conversationHistory.push(...toolResults);

      // Send status for next iteration
      if (iteration < MAX_ITERATIONS) {
        await sendEvent(writer, encoder, {
          type: 'thinking',
          data: { content: `Processing results (iteration ${iteration}/${MAX_ITERATIONS})...` },
        });
      }
    }

    // If we hit max iterations, warn the user
    if (iteration >= MAX_ITERATIONS) {
      await sendEvent(writer, encoder, {
        type: 'thinking',
        data: { content: `Reached maximum iterations (${MAX_ITERATIONS}). Generating final report...` },
      });

      // Make one final call without tools to get the report
      const finalResponse = await fetch(apiUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${apiKey}`,
          'HTTP-Referer': process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000',
          'X-Title': 'Kimi K2 Thinking Demo',
        },
        body: JSON.stringify({
          model: 'moonshotai/kimi-k2-thinking',
          messages: conversationHistory,
          temperature: 0.7,
          stream: true,
          reasoning: { enabled: true },
        }),
      });

      if (finalResponse.ok) {
        const finalReader = finalResponse.body?.getReader();
        if (finalReader) {
          const decoder = new TextDecoder();
          let buffer = '';

          while (true) {
            const { done, value } = await finalReader.read();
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

                const thinkingContent = delta.reasoning_content || delta.reasoning || delta.thoughts;
                if (thinkingContent && thinkingContent.trim()) {
                  await sendEvent(writer, encoder, {
                    type: 'thinking',
                    data: { content: thinkingContent },
                  });
                }

                if (delta.content && delta.content.trim()) {
                  await sendEvent(writer, encoder, {
                    type: 'content',
                    data: { content: delta.content },
                  });
                }
              } catch (e) {
                console.error('Parse error in final stream:', e);
              }
            }
          }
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
