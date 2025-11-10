export interface ToolCall {
  id: string;
  name: string;
  arguments: any;
  result?: any;
  status: 'pending' | 'running' | 'completed' | 'error';
  timestamp: number;
}

export interface ThinkingChunk {
  id: string;
  content: string;
  timestamp: number;
}

export interface Metrics {
  thinkingTokens: number;
  inputTokens: number;
  outputTokens: number;
  toolCalls: number;
  elapsedTime: number;
}

export interface StreamMessage {
  type: 'thinking' | 'tool_call' | 'tool_result' | 'content' | 'error' | 'done';
  data?: any;
}

export interface ChatMessage {
  role: 'user' | 'assistant';
  content: string;
}
