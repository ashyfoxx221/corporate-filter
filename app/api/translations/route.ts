import { NextRequest, NextResponse } from 'next/server';
import { getCurrentViewer } from '@/lib/auth-state';
import { listRecentTranslations } from '@/lib/translation-service';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const userId = searchParams.get('userId');

    let currentUserId = userId || 'anonymous';
    if (!userId) {
      try {
        const viewer = await getCurrentViewer();
        if (viewer?.isAuthenticated && viewer.id) {
          currentUserId = viewer.id;
        }
      } catch {
        // fall back to anonymous
      }
    }

    const translations = await listRecentTranslations(currentUserId, 20);
    return NextResponse.json(translations);
  } catch (error) {
    const message =
      error instanceof Error ? error.message : 'Unable to load translations.';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}