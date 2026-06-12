-- Translations table for the Corporate Filter app
CREATE TABLE IF NOT EXISTS translations (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    user_id TEXT NOT NULL,
    original_text TEXT NOT NULL,
    translated_text TEXT NOT NULL,
    tone TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Index for quickly fetching recent translations per user
CREATE INDEX IF NOT EXISTS idx_translations_user_id_created_at
    ON translations (user_id, created_at DESC);

-- Row-Level Security
ALTER TABLE translations ENABLE ROW LEVEL SECURITY;

-- Users can see their own translations
CREATE POLICY "Users can view their own translations"
    ON translations FOR SELECT
    USING (user_id = current_user_id() OR user_id = 'anonymous');

-- Users can insert their own translations
CREATE POLICY "Users can insert their own translations"
    ON translations FOR INSERT
    WITH CHECK (user_id = current_user_id() OR user_id = 'anonymous');