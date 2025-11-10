'use client';

import { useState, useRef, useEffect } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';

interface ToolCall {
  id: string;
  name: string;
  arguments: any;
  result?: any;
  status: 'pending' | 'running' | 'completed' | 'error';
  timestamp: number;
}

interface ThinkingChunk {
  id: string;
  content: string;
  timestamp: number;
}

const EXAMPLE_PROMPTS = [
  "Research Notion, Obsidian, and Roam Research. Find pricing, create a comparison chart, and generate a PDF report.",
  "Analyze the top 3 AI coding assistants. Research pricing and features, create visualizations, and export a PDF.",
  "Research cloud storage providers. Find pricing tiers, calculate cost per GB, create a chart, and generate a PDF decision matrix."
];

export default function Home() {
  const [query, setQuery] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [thinking, setThinking] = useState<ThinkingChunk[]>([]);
  const [toolCalls, setToolCalls] = useState<ToolCall[]>([]);
  const [results, setResults] = useState<string>('');
  const [metrics, setMetrics] = useState({
    thinkingTokens: 0,
    inputTokens: 0,
    outputTokens: 0,
    toolCalls: 0,
    elapsedTime: 0,
  });

  const thinkingRef = useRef<HTMLDivElement>(null);
  const toolCallsRef = useRef<HTMLDivElement>(null);
  const resultsRef = useRef<HTMLDivElement>(null);
  const startTimeRef = useRef<number>(0);
  const intervalRef = useRef<NodeJS.Timeout | null>(null);

  useEffect(() => {
    // Auto-scroll to bottom when content updates
    if (thinkingRef.current) {
      thinkingRef.current.scrollTop = thinkingRef.current.scrollHeight;
    }
    if (toolCallsRef.current) {
      toolCallsRef.current.scrollTop = toolCallsRef.current.scrollHeight;
    }
    if (resultsRef.current) {
      resultsRef.current.scrollTop = resultsRef.current.scrollHeight;
    }
  }, [thinking, toolCalls, results]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!query.trim() || isLoading) return;

    // Reset state
    setIsLoading(true);
    setThinking([]);
    setToolCalls([]);
    setResults('');
    setMetrics({
      thinkingTokens: 0,
      inputTokens: 0,
      outputTokens: 0,
      toolCalls: 0,
      elapsedTime: 0,
    });

    startTimeRef.current = Date.now();

    // Start elapsed time counter
    intervalRef.current = setInterval(() => {
      setMetrics((prev) => ({
        ...prev,
        elapsedTime: Math.floor((Date.now() - startTimeRef.current) / 1000),
      }));
    }, 1000);

    try {
      const response = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          messages: [{ role: 'user', content: query }],
        }),
      });

      if (!response.ok) {
        throw new Error('Failed to get response');
      }

      const reader = response.body?.getReader();
      if (!reader) throw new Error('No response body');

      const decoder = new TextDecoder();
      let buffer = '';

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n\n');
        buffer = lines.pop() || '';

        for (const line of lines) {
          if (!line.trim() || !line.startsWith('data: ')) continue;

          try {
            const event = JSON.parse(line.substring(6));

            switch (event.type) {
              case 'thinking':
                setThinking((prev) => [
                  ...prev,
                  {
                    id: Date.now().toString(),
                    content: event.data.content,
                    timestamp: Date.now(),
                  },
                ]);
                setMetrics((prev) => ({
                  ...prev,
                  thinkingTokens: prev.thinkingTokens + event.data.content.length,
                }));
                break;

              case 'tool_call':
                setToolCalls((prev) => {
                  const existing = prev.find((t) => t.id === event.data.id);
                  if (existing) return prev;

                  return [
                    ...prev,
                    {
                      id: event.data.id,
                      name: event.data.name,
                      arguments: event.data.arguments,
                      status: 'running',
                      timestamp: Date.now(),
                    },
                  ];
                });
                setMetrics((prev) => ({
                  ...prev,
                  toolCalls: prev.toolCalls + 1,
                }));
                break;

              case 'tool_result':
                setToolCalls((prev) =>
                  prev.map((t) =>
                    t.id === event.data.id
                      ? { ...t, result: event.data.result, status: 'completed' }
                      : t
                  )
                );
                break;

              case 'content':
                setResults((prev) => prev + event.data.content);
                setMetrics((prev) => ({
                  ...prev,
                  outputTokens: prev.outputTokens + event.data.content.length,
                }));
                break;

              case 'done':
                if (intervalRef.current) {
                  clearInterval(intervalRef.current);
                }
                setIsLoading(false);
                break;

              case 'error':
                console.error('Stream error:', event.data.error);
                setResults((prev) => prev + '\n\nError: ' + event.data.error);
                if (intervalRef.current) {
                  clearInterval(intervalRef.current);
                }
                setIsLoading(false);
                break;
            }
          } catch (e) {
            console.error('Parse error:', e);
          }
        }
      }
    } catch (error: any) {
      console.error('Error:', error);
      setResults('Error: ' + error.message);
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
      }
      setIsLoading(false);
    }
  };

  const handleExampleClick = (prompt: string) => {
    setQuery(prompt);
  };

  return (
    <main className="min-h-screen bg-gradient-to-br from-slate-50 to-slate-100 p-8">
      <div className="max-w-7xl mx-auto">
        {/* Header */}
        <div className="mb-8">
          <h1 className="text-4xl font-bold text-slate-900 mb-2">
            Kimi K2 Thinking Demo
          </h1>
          <p className="text-slate-600">
            Extended reasoning and multi-tool capabilities demonstration
          </p>
        </div>

        {/* Input Area */}
        <div className="bg-white rounded-lg shadow-md p-6 mb-6">
          <form onSubmit={handleSubmit} className="mb-4">
            <div className="flex gap-4">
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Enter your research query..."
                className="flex-1 px-4 py-3 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 text-slate-900"
                disabled={isLoading}
              />
              <button
                type="submit"
                disabled={isLoading || !query.trim()}
                className="px-6 py-3 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:bg-slate-300 disabled:cursor-not-allowed font-medium transition-colors"
              >
                {isLoading ? 'Processing...' : 'Research'}
              </button>
            </div>
          </form>

          {/* Example Prompts */}
          <div className="space-y-2">
            <p className="text-sm font-medium text-slate-700">Example queries:</p>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              {EXAMPLE_PROMPTS.map((prompt, idx) => (
                <button
                  key={idx}
                  onClick={() => handleExampleClick(prompt)}
                  disabled={isLoading}
                  className="text-left text-sm p-3 bg-slate-50 hover:bg-slate-100 rounded-lg border border-slate-200 transition-colors disabled:opacity-50 disabled:cursor-not-allowed text-slate-700"
                >
                  {prompt}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Metrics Panel */}
        <div className="bg-white rounded-lg shadow-md p-6 mb-6">
          <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
            <div className="text-center">
              <div className="text-2xl font-bold text-blue-600">
                {metrics.thinkingTokens}
              </div>
              <div className="text-sm text-slate-600">Thinking Tokens</div>
            </div>
            <div className="text-center">
              <div className="text-2xl font-bold text-green-600">
                {metrics.toolCalls}
              </div>
              <div className="text-sm text-slate-600">Tool Calls</div>
            </div>
            <div className="text-center">
              <div className="text-2xl font-bold text-purple-600">
                {metrics.elapsedTime}s
              </div>
              <div className="text-sm text-slate-600">Elapsed Time</div>
            </div>
            <div className="text-center">
              <div className="text-2xl font-bold text-orange-600">
                {metrics.inputTokens}
              </div>
              <div className="text-sm text-slate-600">Input Tokens</div>
            </div>
            <div className="text-center">
              <div className="text-2xl font-bold text-pink-600">
                {metrics.outputTokens}
              </div>
              <div className="text-sm text-slate-600">Output Tokens</div>
            </div>
          </div>
        </div>

        {/* Three-column Layout */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Thinking Column */}
          <div className="bg-white rounded-lg shadow-md overflow-hidden">
            <div className="bg-blue-600 text-white px-4 py-3 font-medium">
              Thinking Process
            </div>
            <div
              ref={thinkingRef}
              className="h-[600px] overflow-y-auto p-4 custom-scrollbar"
            >
              {thinking.length === 0 ? (
                <p className="text-slate-400 text-sm">
                  Thinking process will appear here...
                </p>
              ) : (
                <div className="space-y-2">
                  {thinking.map((chunk) => (
                    <div
                      key={chunk.id}
                      className="text-sm text-slate-700 bg-slate-50 p-2 rounded"
                    >
                      {chunk.content}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Tool Calls Column */}
          <div className="bg-white rounded-lg shadow-md overflow-hidden">
            <div className="bg-green-600 text-white px-4 py-3 font-medium">
              Tool Calls
            </div>
            <div
              ref={toolCallsRef}
              className="h-[600px] overflow-y-auto p-4 custom-scrollbar"
            >
              {toolCalls.length === 0 ? (
                <p className="text-slate-400 text-sm">
                  Tool calls will appear here...
                </p>
              ) : (
                <div className="space-y-4">
                  {toolCalls.map((tool) => (
                    <div
                      key={tool.id}
                      className="border border-slate-200 rounded-lg p-3"
                    >
                      <div className="flex items-center justify-between mb-2">
                        <span className="font-medium text-slate-900">
                          {tool.name}
                        </span>
                        <span
                          className={`text-xs px-2 py-1 rounded ${
                            tool.status === 'completed'
                              ? 'bg-green-100 text-green-700'
                              : tool.status === 'running'
                              ? 'bg-yellow-100 text-yellow-700'
                              : 'bg-slate-100 text-slate-700'
                          }`}
                        >
                          {tool.status}
                        </span>
                      </div>
                      <div className="text-xs text-slate-600 mb-2">
                        <strong>Arguments:</strong>
                        <pre className="mt-1 bg-slate-50 p-2 rounded overflow-x-auto">
                          {JSON.stringify(tool.arguments, null, 2)}
                        </pre>
                      </div>
                      {tool.result && (
                        <div className="text-xs text-slate-600">
                          <strong>Result:</strong>
                          <pre className="mt-1 bg-slate-50 p-2 rounded overflow-x-auto">
                            {JSON.stringify(tool.result, null, 2)}
                          </pre>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Results Column */}
          <div className="bg-white rounded-lg shadow-md overflow-hidden">
            <div className="bg-purple-600 text-white px-4 py-3 font-medium">
              Research Report
            </div>
            <div
              ref={resultsRef}
              className="h-[600px] overflow-y-auto p-4 custom-scrollbar"
            >
              {results === '' ? (
                <p className="text-slate-400 text-sm">
                  Research report will appear here...
                </p>
              ) : (
                <div className="prose prose-sm max-w-none text-slate-900">
                  <ReactMarkdown remarkPlugins={[remarkGfm]}>
                    {results}
                  </ReactMarkdown>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </main>
  );
}
