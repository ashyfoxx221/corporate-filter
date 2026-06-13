'use client';

import { useState, useEffect, useCallback, useRef } from 'react';
import {
  ChevronsUpDown,
  ClipboardCopy,
  ClipboardCheck,
  History,
  Loader2,
  LogOut,
  Menu,
  MessageSquarePlus,
  Moon,
  Sparkles,
  SunMedium,
  UserRound,
} from 'lucide-react';
import Link from 'next/link';
import { useTheme } from 'next-themes';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { cn } from '@/lib/utils';
import { signOut } from '@/lib/auth-actions';
import type { AuthViewer } from '@/lib/types';

interface TranslationRecord {
  id: string;
  user_id: string;
  original_text: string;
  translated_text: string;
  tone: string;
  created_at: string;
}

const TONE_OPTIONS = [
  'Polite Professional',
  'Subtly Passive Aggressive',
  'Malicious Compliance',
] as const;

function ThemeToggle() {
  const { theme, setTheme } = useTheme();

  return (
    <Button
      aria-label="Toggle theme"
      className="relative"
      size="icon"
      type="button"
      variant="ghost"
      onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
    >
      <SunMedium className="size-4 scale-100 rotate-0 transition-all dark:scale-0 dark:-rotate-90" />
      <Moon className="absolute size-4 scale-0 rotate-90 transition-all dark:scale-100 dark:rotate-0" />
    </Button>
  );
}

function InsforgeBadge() {
  const { resolvedTheme } = useTheme();
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  const badgeSrc =
    mounted && resolvedTheme === 'dark'
      ? 'https://insforge.dev/badge-made-with-insforge-dark.svg'
      : 'https://insforge.dev/badge-made-with-insforge.svg';

  return (
    <a
      href="https://insforge.dev"
      target="_blank"
      rel="noreferrer noopener"
      className="inline-flex items-center"
    >
      <img
        src={badgeSrc}
        alt="Made with InsForge"
        className="h-8 w-auto rounded-md"
      />
    </a>
  );
}

function formatTimestamp(value: string) {
  const date = new Date(value);
  return date.toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function getViewerDisplayName(viewer: AuthViewer) {
  if (viewer.name) return viewer.name;
  if (viewer.email) return viewer.email;
  return 'Visitor';
}

function getViewerInitials(viewer: AuthViewer) {
  const label = viewer.name || viewer.email || 'Visitor';
  const parts = label.trim().split(/\s+/).filter(Boolean);

  if (parts.length === 0) return 'V';

  if (parts.length === 1) {
    return parts[0].slice(0, 2).toUpperCase();
  }

  return `${parts[0][0] ?? ''}${parts[1][0] ?? ''}`.toUpperCase();
}

function CopiedCheck({ copied }: { copied: boolean }) {
  if (copied) {
    return <ClipboardCheck className="size-4 text-green-500" />;
  }
  return <ClipboardCopy className="size-4" />;
}

export function CorporateFilter({ initialViewer }: { initialViewer: AuthViewer }) {
  const [inputText, setInputText] = useState('');
  const [selectedTone, setSelectedTone] = useState<string>(TONE_OPTIONS[0]);
  const [isTranslating, setIsTranslating] = useState(false);
  const [translatedText, setTranslatedText] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [translations, setTranslations] = useState<TranslationRecord[]>([]);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [accountMenuOpen, setAccountMenuOpen] = useState(false);
  const [copiedIndex, setCopiedIndex] = useState<number | null>(null);
  const accountMenuRef = useRef<HTMLDivElement | null>(null);

  const ownerParams = initialViewer.isAuthenticated && initialViewer.id
    ? { queryParam: `userId=${encodeURIComponent(initialViewer.id)}`, bodyField: { userId: initialViewer.id } }
    : null;

  const fetchTranslations = useCallback(async () => {
    if (!ownerParams) return;
    try {
      const response = await fetch(`/api/translations?${ownerParams.queryParam}`, {
        cache: 'no-store',
      });
      if (response.ok) {
        const data = (await response.json()) as TranslationRecord[];
        setTranslations(data);
      }
    } catch {
      // silently fail
    }
  }, [ownerParams?.queryParam]);

  useEffect(() => {
    void fetchTranslations();
  }, [fetchTranslations]);

  useEffect(() => {
    if (!accountMenuOpen) return;

    const handlePointerDown = (event: PointerEvent) => {
      const target = event.target;
      if (!(target instanceof Node)) return;
      if (!accountMenuRef.current?.contains(target)) {
        setAccountMenuOpen(false);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setAccountMenuOpen(false);
      }
    };

    window.addEventListener('pointerdown', handlePointerDown);
    window.addEventListener('keydown', handleKeyDown);

    return () => {
      window.removeEventListener('pointerdown', handlePointerDown);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [accountMenuOpen]);

  async function handleTranslate() {
    const trimmed = inputText.trim();
    if (!trimmed || isTranslating) return;

    setIsTranslating(true);
    setError(null);
    setTranslatedText(null);

    try {
      const response = await fetch('/api/translate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text: trimmed,
          tone: selectedTone,
          userId: ownerParams?.bodyField.userId,
        }),
      });

      if (!response.ok) {
        const body = (await response.json()) as { error?: string };
        throw new Error(body.error ?? 'Translation failed.');
      }

      const data = (await response.json()) as {
        original: string;
        translated: string;
        tone: string;
      };

      setTranslatedText(data.translated);

      // Refresh translations list
      void fetchTranslations();
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Translation failed.';
      setError(message);
    } finally {
      setIsTranslating(false);
    }
  }

  function handleCopy(text: string, index: number) {
    void navigator.clipboard.writeText(text);
    setCopiedIndex(index);
    setTimeout(() => setCopiedIndex(null), 2000);
  }

  function handleKeyDown(event: React.KeyboardEvent) {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault();
      void handleTranslate();
    }
  }

  const isAuthenticated = initialViewer.isAuthenticated;
  const isInputDisabled = !isAuthenticated;
  const translateTooltip = !isAuthenticated
    ? 'Sign in to use the Corporate Filter'
    : isTranslating
      ? 'Translating...'
      : !inputText.trim()
        ? 'Enter text to translate'
        : undefined;
  const translateDisabled = isInputDisabled || isTranslating || !inputText.trim();

  function clearOutput() {
    setTranslatedText(null);
    setError(null);
  }

  return (
    <main className="flex h-dvh bg-background text-foreground">
      {/* Sidebar */}
      <aside
        className={cn(
          'fixed inset-y-0 left-0 z-30 flex w-64 flex-col border-r bg-sidebar transition-transform md:static md:translate-x-0',
          sidebarOpen ? 'translate-x-0' : '-translate-x-full',
        )}
      >
        <div className="flex items-center justify-between px-3 py-3">
          <button
            className="flex items-center gap-2 rounded-md px-2 py-1 font-semibold text-lg hover:bg-muted"
            type="button"
          >
            <Sparkles className="size-5 shrink-0" />
            Corporate Filter
          </button>
          <div className="flex items-center gap-1">
            <Button
              className="md:hidden"
              size="icon"
              type="button"
              variant="ghost"
              onClick={() => {
                setSidebarOpen(false);
                setAccountMenuOpen(false);
              }}
            >
              <Menu className="size-4" />
            </Button>
          </div>
        </div>

        <div className="px-3 pb-3">
          <Button
            className="w-full justify-start"
            type="button"
            variant="outline"
            onClick={clearOutput}
          >
            <MessageSquarePlus className="size-4" />
            New Translation
          </Button>
        </div>

        <div className="flex-1 overflow-y-auto px-2 pb-2">
          <div className="px-2 py-2 text-muted-foreground text-xs uppercase tracking-wider">
            Recent Filters
          </div>
          {translations.length === 0 ? (
            <div className="rounded-lg px-3 py-2 text-muted-foreground text-sm">
              Your filtered translations will appear here.
            </div>
          ) : (
            <div className="space-y-1">
              {translations.map((t) => (
                <div
                  key={t.id}
                  className="w-full rounded-lg px-2 py-2 text-left text-sm transition-colors hover:bg-muted cursor-pointer"
                  onClick={() => setInputText(t.original_text)}
                >
                  <div className="truncate font-medium">{t.original_text}</div>
                  <div className="flex items-center gap-2 truncate text-muted-foreground text-xs">
                    <span className="inline-block max-w-[100px] truncate">{t.tone}</span>
                    <span>&middot;</span>
                    <span>{formatTimestamp(t.created_at)}</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="px-3 pb-3 pt-2">
          {initialViewer.isAuthenticated ? (
            <div ref={accountMenuRef} className="relative">
              {accountMenuOpen ? (
                <div className="absolute inset-x-0 bottom-[calc(100%+0.75rem)] z-20 rounded-2xl border bg-popover p-2 text-popover-foreground shadow-xl ring-1 ring-black/5 backdrop-blur">
                  <div className="rounded-xl px-3 py-2">
                    <div className="truncate font-medium text-sm">{getViewerDisplayName(initialViewer)}</div>
                    {initialViewer.email ? (
                      <div className="mt-0.5 truncate text-muted-foreground text-xs">{initialViewer.email}</div>
                    ) : null}
                  </div>
                  <div className="mx-1 my-1 h-px bg-border" />
                  <form action={signOut}>
                    <button
                      className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-sm transition-colors hover:bg-accent"
                      type="submit"
                    >
                      <LogOut className="size-4" />
                      Log out
                    </button>
                  </form>
                </div>
              ) : null}

              <button
                aria-expanded={accountMenuOpen}
                aria-haspopup="menu"
                className="flex w-full items-center gap-3 rounded-2xl border bg-background/90 px-3 py-3 text-left shadow-sm ring-1 ring-black/5 backdrop-blur transition hover:bg-accent"
                type="button"
                onClick={() => setAccountMenuOpen((current) => !current)}
              >
                {initialViewer.avatarUrl ? (
                  <img
                    src={initialViewer.avatarUrl}
                    alt={getViewerDisplayName(initialViewer)}
                    className="size-10 rounded-full object-cover"
                  />
                ) : (
                  <div className="flex size-10 shrink-0 items-center justify-center rounded-full bg-muted font-medium text-sm text-foreground">
                    {getViewerInitials(initialViewer)}
                  </div>
                )}
                <div className="min-w-0 flex-1">
                  <div className="truncate font-medium text-sm">{getViewerDisplayName(initialViewer)}</div>
                  <div className="truncate text-muted-foreground text-xs">{initialViewer.email ?? 'Signed in'}</div>
                </div>
                <div className="flex shrink-0 items-center">
                  <ChevronsUpDown className="size-4 text-muted-foreground" />
                </div>
              </button>
            </div>
          ) : (
            <Link
              className="flex w-full items-center gap-3 rounded-2xl border bg-background/90 px-3 py-3 text-left shadow-sm ring-1 ring-black/5 backdrop-blur transition hover:bg-accent"
              href="/auth/sign-in"
            >
              <div className="flex size-10 shrink-0 items-center justify-center rounded-full bg-muted text-foreground">
                <UserRound className="size-4" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="truncate font-medium text-sm">Sign in</div>
              </div>
            </Link>
          )}
        </div>
      </aside>

      {sidebarOpen ? (
        <button
          aria-label="Close sidebar overlay"
          className="fixed inset-0 z-20 bg-black/20 md:hidden"
          type="button"
          onClick={() => {
            setSidebarOpen(false);
            setAccountMenuOpen(false);
          }}
        />
      ) : null}

      {/* Main Content */}
      <section className="flex min-w-0 flex-1 flex-col bg-background">
        <header className="sticky top-0 z-10 flex items-center gap-2 bg-background px-2 py-1.5 md:px-4">
          <Button
            className="md:hidden"
            size="icon"
            type="button"
            variant="outline"
            onClick={() => setSidebarOpen(true)}
          >
            <Menu className="size-4" />
          </Button>
          <div className="ml-auto flex items-center gap-2">
            <ThemeToggle />
            <InsforgeBadge />
          </div>
        </header>

        <div className="flex-1 overflow-y-auto">
          <div className="mx-auto flex min-h-full max-w-6xl flex-col px-4 py-6 md:px-6">
            {/* Title */}
            <div className="mb-8 text-center">
              <h1 className="text-3xl font-bold tracking-tight md:text-4xl">
                Corporate Filter
              </h1>
              <p className="mt-2 text-muted-foreground">
                Transform everyday messages into polished corporate communication
              </p>
            </div>

            {/* Split UI: Input side + Output side */}
            <div className="grid flex-1 grid-cols-1 gap-6 md:grid-cols-2">
              {/* Left: Input */}
              <div className="flex flex-col gap-4">
                <div className="rounded-xl border bg-card p-4 shadow-sm">
                  <label
                    htmlFor="input-text"
                    className="mb-2 block font-medium text-sm"
                  >
                    What you actually want to say
                  </label>
                  <Textarea
                    id="input-text"
                    className="min-h-[180px] resize-y text-base leading-relaxed"
                    placeholder={isAuthenticated ? "Type what you're really thinking..." : 'Sign in to use the Corporate Filter'}
                    value={inputText}
                    onChange={(e) => setInputText(e.target.value)}
                    onKeyDown={handleKeyDown}
                    disabled={isInputDisabled}
                  />
                  {!isAuthenticated ? (
                    <p className="mt-3 text-muted-foreground text-xs">
                      Authentication required to securely log your translations to your personal history wall.
                    </p>
                  ) : null}
                </div>

                <div className="flex items-center gap-3">
                  <div className="relative flex-1">
                    <select
                      className="h-10 w-full appearance-none rounded-lg border bg-background px-3 pr-9 text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                      value={selectedTone}
                      onChange={(e) => setSelectedTone(e.target.value)}
                    >
                      {TONE_OPTIONS.map((tone) => (
                        <option key={tone} value={tone}>
                          {tone}
                        </option>
                      ))}
                    </select>
                    <ChevronsUpDown className="pointer-events-none absolute top-1/2 right-3 size-4 -translate-y-1/2 text-muted-foreground" />
                  </div>

                  {isAuthenticated ? (
                    <Button
                      className="h-10 gap-2 px-6"
                      disabled={translateDisabled}
                      title={translateTooltip}
                      type="button"
                      onClick={handleTranslate}
                    >
                      {isTranslating ? (
                        <Loader2 className="size-4 animate-spin" />
                      ) : (
                        <Sparkles className="size-4" />
                      )}
                      <span>Filter My Text</span>
                    </Button>
                  ) : (
                    <Link
                      href="/auth/sign-in"
                      className="inline-flex h-10 flex-1 items-center justify-center gap-2 whitespace-nowrap rounded-lg bg-foreground px-6 text-sm font-medium text-background shadow-sm transition-colors hover:bg-foreground/90 md:flex-none"
                    >
                      <UserRound className="size-4" />
                      Sign In to Filter Text
                    </Link>
                  )}
                </div>

                {/* Quick tips */}
                <div className="rounded-lg border bg-muted/50 px-4 py-3">
                  <p className="font-medium text-xs text-muted-foreground uppercase tracking-wider">
                    Example
                  </p>
                  <p className="mt-1 text-muted-foreground text-sm italic">
                    "I can't come to the meeting, I'm too busy with actual work"
                  </p>
                  <button
                    type="button"
                    className="mt-2 text-xs text-primary hover:underline"
                    onClick={() =>
                      setInputText(
                        "I can't come to the meeting, I'm too busy with actual work",
                      )
                    }
                  >
                    Try this example
                  </button>
                </div>
              </div>

              {/* Right: Output */}
              <div className="flex flex-col gap-4">
                <div className="rounded-xl border bg-card p-4 shadow-sm min-h-[300px]">
                  <div className="mb-3 flex items-center justify-between">
                    <label className="block font-medium text-sm">
                      Translated Output
                    </label>
                    {translatedText && (
                      <Button
                        size="sm"
                        variant="ghost"
                        className="h-8 gap-1.5 text-xs"
                        onClick={() => handleCopy(translatedText, 0)}
                      >
                        <CopiedCheck copied={copiedIndex === 0} />
                        {copiedIndex === 0 ? 'Copied!' : 'Copy'}
                      </Button>
                    )}
                  </div>

                  {isTranslating ? (
                    <div className="flex min-h-[200px] items-center justify-center">
                      <div className="flex flex-col items-center gap-3 text-muted-foreground">
                        <Loader2 className="size-6 animate-spin" />
                        <span className="text-sm">Translating through corporate channels...</span>
                      </div>
                    </div>
                  ) : error ? (
                    <div className="flex min-h-[200px] items-center justify-center">
                      <div className="rounded-lg border border-destructive/50 bg-destructive/10 px-4 py-3 text-destructive text-sm">
                        {error}
                      </div>
                    </div>
                  ) : translatedText ? (
                    <div className="whitespace-pre-wrap text-sm leading-7">
                      <div className="mb-2 inline-block rounded-md bg-primary/10 px-2 py-0.5 text-primary text-xs font-medium">
                        {selectedTone}
                      </div>
                      <div className="mt-2">{translatedText}</div>
                    </div>
                  ) : (
                    <div className="flex min-h-[200px] items-center justify-center">
                      <div className="flex flex-col items-center gap-2 text-center text-muted-foreground">
                        <Sparkles className="size-8 opacity-40" />
                        <span className="text-sm">
                          Your corporate translation will appear here
                        </span>
                      </div>
                    </div>
                  )}
                </div>

                {/* Tone descriptions */}
                <div className="rounded-lg border bg-muted/50 px-4 py-3">
                  <p className="font-medium text-xs text-muted-foreground uppercase tracking-wider">
                    Tone Guide
                  </p>
                  <ul className="mt-2 space-y-1 text-muted-foreground text-xs">
                    <li>
                      <span className="font-medium text-foreground">Polite Professional</span>
                      {' — '}Diplomatic, formal, and business-appropriate
                    </li>
                    <li>
                      <span className="font-medium text-foreground">Subtly Passive Aggressive</span>
                      {' — '}Polite on the surface, pointed underneath
                    </li>
                    <li>
                      <span className="font-medium text-foreground">Malicious Compliance</span>
                      {' — '}Technically correct, hilariously destructive
                    </li>
                  </ul>
                </div>
              </div>
            </div>

            {/* Recent Filters Wall */}
            <div className="mt-10">
              <div className="mb-4 flex items-center gap-2">
                <History className="size-5 text-muted-foreground" />
                <h2 className="font-semibold text-lg">Recent Filters</h2>
              </div>

              {translations.length === 0 ? (
                <div className="rounded-xl border border-dashed px-6 py-12 text-center text-muted-foreground">
                  <History className="mx-auto mb-2 size-6 opacity-40" />
                  <p className="text-sm">
                    No translations yet. Start typing and hit Translate!
                  </p>
                </div>
              ) : (
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                  {translations.map((t, idx) => (
                    <div
                      key={t.id}
                      className="group relative rounded-xl border bg-card p-4 shadow-sm transition-all hover:shadow-md"
                    >
                      <div className="mb-1.5 flex items-center justify-between">
                        <span className="inline-block rounded-md bg-primary/10 px-2 py-0.5 text-primary text-xs font-medium">
                          {t.tone}
                        </span>
                        <span className="text-muted-foreground text-xs">
                          {formatTimestamp(t.created_at)}
                        </span>
                      </div>
                      <p className="mb-1 text-muted-foreground text-xs line-clamp-1">
                        Original: {t.original_text}
                      </p>
                      <p className="text-sm leading-relaxed line-clamp-3">
                        {t.translated_text}
                      </p>
                      <button
                        type="button"
                        className="absolute top-2 right-2 rounded-md p-1.5 opacity-0 transition-opacity hover:bg-muted group-hover:opacity-100"
                        onClick={() => handleCopy(t.translated_text, idx + 1)}
                      >
                        <CopiedCheck copied={copiedIndex === idx + 1} />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Floating Translate button for mobile */}
        <div className="sticky bottom-0 z-10 border-t bg-background p-3 md:hidden">
          <div className="flex gap-2">
            <div className="relative flex-1">
              <select
                className="h-10 w-full appearance-none rounded-lg border bg-background px-3 pr-9 text-sm"
                value={selectedTone}
                onChange={(e) => setSelectedTone(e.target.value)}
              >
                {TONE_OPTIONS.map((tone) => (
                  <option key={tone} value={tone}>
                    {tone}
                  </option>
                ))}
              </select>
              <ChevronsUpDown className="pointer-events-none absolute top-1/2 right-3 size-4 -translate-y-1/2 text-muted-foreground" />
            </div>
                {isAuthenticated ? (
                  <Button
                    className="h-10 gap-2 px-4"
                    disabled={translateDisabled}
                    title={translateTooltip}
                    type="button"
                    onClick={handleTranslate}
                  >
                    {isTranslating ? (
                      <Loader2 className="size-4 animate-spin" />
                    ) : (
                      <Sparkles className="size-4" />
                    )}
                    <span>Go</span>
                  </Button>
                ) : (
                  <Link
                    href="/auth/sign-in"
                    className="inline-flex h-10 flex-1 items-center justify-center gap-2 whitespace-nowrap rounded-lg bg-foreground px-4 text-sm font-medium text-background shadow-sm transition-colors hover:bg-foreground/90"
                  >
                    <UserRound className="size-4" />
                    Sign In
                  </Link>
                )}
          </div>
        </div>
      </section>
    </main>
  );
}