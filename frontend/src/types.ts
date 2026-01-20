export type MessageRole = "user" | "assistant" | "tool";

export type ToolCall = {
  name: string;
  args: Record<string, any>;
  id: string;
};

export type Message = {
  role: MessageRole;
  content: string;
  name?: string;
  tool_calls?: ToolCall[];
  tool_call_id?: string;
};

export interface GraphStep {
  node: string;
  status: 'running' | 'completed';
  timestamp: number;
  details?: string;
}
