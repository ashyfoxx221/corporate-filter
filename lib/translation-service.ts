import { getInsforgeServerClient, createInsforgeServerClient } from '@/lib/insforge';

export interface TranslationRecord {
  id: string;
  user_id: string;
  original_text: string;
  translated_text: string;
  tone: string;
  created_at: string;
}

type InsforgeClient = ReturnType<typeof createInsforgeServerClient>;

function getClient(accessToken?: string | null): InsforgeClient {
  if (accessToken) {
    return createInsforgeServerClient({ accessToken });
  }
  return getInsforgeServerClient();
}

function assertNoDatabaseError(
  error: { message?: string } | null,
  fallbackMessage: string,
) {
  if (error) {
    throw new Error(error.message ?? fallbackMessage);
  }
}

export async function saveTranslation(
  userId: string,
  originalText: string,
  translatedText: string,
  tone: string,
): Promise<TranslationRecord> {
  const insforge = getClient();

  const { data, error } = await insforge.database
    .from('translations')
    .insert([
      {
        user_id: userId,
        original_text: originalText,
        translated_text: translatedText,
        tone,
      },
    ])
    .select('id, user_id, original_text, translated_text, tone, created_at');

  assertNoDatabaseError(error, 'Unable to save the translation.');

  const created = (data as TranslationRecord[] | null)?.[0];
  if (!created) {
    throw new Error('The translation was not saved.');
  }

  return created;
}

export async function listRecentTranslations(
  userId: string,
  limit = 20,
): Promise<TranslationRecord[]> {
  const insforge = getClient();

  const { data, error } = await insforge.database
    .from('translations')
    .select('id, user_id, original_text, translated_text, tone, created_at')
    .eq('user_id', userId)
    .order('created_at', { ascending: false })
    .limit(limit);

  assertNoDatabaseError(error, 'Unable to load recent translations.');

  return (data as TranslationRecord[]) ?? [];
}