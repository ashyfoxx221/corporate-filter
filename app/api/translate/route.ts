import { NextRequest, NextResponse } from 'next/server';
import { createAIProvider } from '@/lib/ai';
import { DEFAULT_SYSTEM_PROMPT, getConfiguredModel } from '@/lib/insforge';
import { getInsforgeServerClient } from '@/lib/insforge';
import { getCurrentViewer } from '@/lib/auth-state';
import { saveTranslation } from '@/lib/translation-service';

export const dynamic = 'force-dynamic';

const TONE_SYSTEM_PROMPTS: Record<string, string> = {
  'Polite Professional':
    'You are a corporate communication expert. Rewrite the given text into a polite, professional, and diplomatic corporate version. Use formal language, positive framing, and business-appropriate terminology. Make it sound like it came from a polished HR manual or a seasoned executive. Keep the core message intact but dress it up in professional courtesy.',
  'Subtly Passive Aggressive':
    'You are a master of subtle passive-aggressive corporate communication. Rewrite the given text to sound professional on the surface but carry a thinly veiled tone of frustration, condescension, or annoyance underneath. Use phrases like "as per my previous email", "per our conversation", "moving forward", "I trust this clarifies", and "just to circle back". The recipient should feel subtly called out but unable to prove it. Keep it witty and clever.',
  'Malicious Compliance':
    'You are an expert in malicious compliance. Rewrite the given text so that the writer follows instructions to the absolute letter while completely undermining the original intent. Use overly literal interpretations, excessive detail, unnecessary bureaucracy, and corporate jargon. The result should be technically correct but impractical, ironic, or hilariously bureaucratic. Think "weaponized corporate process" — requests for additional approvals, impossible timelines, ridiculous paperwork, or following rules so strictly that nothing gets done efficiently.',
};

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as {
      text: string;
      tone: string;
      userId?: string;
    };

    const { text, tone, userId } = body;

    if (!text?.trim()) {
      return NextResponse.json(
        { error: 'Text is required.' },
        { status: 400 },
      );
    }

    if (!tone || !TONE_SYSTEM_PROMPTS[tone]) {
      return NextResponse.json(
        { error: `Invalid tone. Use one of: ${Object.keys(TONE_SYSTEM_PROMPTS).join(', ')}` },
        { status: 400 },
      );
    }

    // Try to get viewer for auth context
    let currentUserId = userId || 'anonymous';
    if (!userId) {
      try {
        const viewer = await getCurrentViewer();
        if (viewer?.isAuthenticated && viewer.id) {
          currentUserId = viewer.id;
        }
      } catch {
        // Fall back to anonymous
      }
    }

    const model = getConfiguredModel();
    const insforgeClient = getInsforgeServerClient();
    const provider = await createAIProvider(insforgeClient);

    const systemPrompt = `${DEFAULT_SYSTEM_PROMPT}\n\n${TONE_SYSTEM_PROMPTS[tone]}\n\nIMPORTANT: Respond with ONLY the rewritten text. Do not include any explanations, prefixes, or meta-commentary. Just output the translated version directly.`;

    const stream = await provider.streamCompletion({
      model,
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: text },
      ],
    });

    let translatedText = '';
    for await (const delta of stream) {
      translatedText += delta;
    }

    if (!translatedText.trim()) {
      throw new Error('The AI provider returned an empty response.');
    }

    // Save to database (fire-and-forget to not block response)
    saveTranslation(currentUserId, text, translatedText, tone).catch((err) => {
      console.error('Failed to save translation:', err);
    });

    return NextResponse.json({
      original: text,
      translated: translatedText,
      tone,
    });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : 'Unable to complete the translation.';

    return NextResponse.json({ error: message }, { status: 500 });
  }
}