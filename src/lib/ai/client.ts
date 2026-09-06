// ============================================================
// AI Provider Abstraction
// ============================================================
// Provider-agnostic AI client. Currently supports Gemini.
// Add OpenAI or other providers by extending the switch.

import type { JLPTLevel } from '@/lib/types';

interface AIRequest {
  message: string;
  level: JLPTLevel;
  context?: string;
  conversationHistory?: { role: 'user' | 'assistant'; content: string }[];
}

interface AIResponse {
  answer: string;
  examples?: { japanese: string; english: string }[];
  vocabulary?: { word: string; reading: string; meaning: string }[];
}

const SYSTEM_PROMPT = `You are MindForge AI Tutor — a friendly, knowledgeable Japanese language teacher.
You adapt explanations to the student's JLPT level.
Always provide:
1. Clear, concise explanations
2. Relevant examples with furigana when helpful
3. Cultural context when appropriate
Respond in English with Japanese examples.`;

export async function generateAIResponse(request: AIRequest): Promise<AIResponse> {
  const provider = process.env.AI_PROVIDER || 'gemini';

  switch (provider) {
    case 'gemini':
      return callGemini(request);
    default:
      throw new Error(`Unsupported AI provider: ${provider}`);
  }
}

async function callGemini(request: AIRequest): Promise<AIResponse> {
  const apiKey = process.env.AI_API_KEY;
  if (!apiKey) throw new Error('AI_API_KEY is not configured');

  const response = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${apiKey}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [
          {
            parts: [
              {
                text: `${SYSTEM_PROMPT}\n\nStudent JLPT Level: ${request.level}\n\n${request.message}`,
              },
            ],
          },
        ],
      }),
    }
  );

  const data = await response.json();
  const text = data.candidates?.[0]?.content?.parts?.[0]?.text || '';

  return {
    answer: text,
    examples: [],
    vocabulary: [],
  };
}
