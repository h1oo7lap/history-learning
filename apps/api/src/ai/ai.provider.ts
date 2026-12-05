export interface AiChatParams {
  systemPrompt: string;
  history?: Array<{ role: 'user' | 'model'; content: string }>;
  userMessage: string;
}

export interface GroundedAnswer {
  answer: string;
  sources: Array<{ title: string; uri: string; index: number }>;
  searchQueries: string[];
  searchEntryPoint?: string;
  supports?: unknown;
}

export interface AiProvider {
  searchHistory?(question: string, grade?: number): Promise<GroundedAnswer>;
  chat(params: AiChatParams): Promise<string>;
}

export const AI_PROVIDER = Symbol('AI_PROVIDER');
