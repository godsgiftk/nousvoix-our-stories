import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  BookOpen,
  CheckCircle2,
  HardDriveDownload,
  Headphones,
  Lock,
  Pause,
  Play,
  Trash2,
  Volume2,
} from 'lucide-react';
import { TTS_VOICES, type AccessMode, type Book, type BookChapter, type OfflineVaultEntry, type TtsVoiceId, type UserProfile, type UserUnlock } from '../types/platform';
import { loadBookChapters } from '../lib/storeService';
import { getOfflineEntry, removeOfflineEntry, saveOfflineEntry } from '../lib/offlineVault';

interface ReaderAudioViewProps {
  books: Book[];
  selectedBook: Book;
  initialMode: AccessMode;
  profile: UserProfile | null;
  unlocks: Record<string, UserUnlock>;
  offlineEntries: Record<string, OfflineVaultEntry>;
  onSelectBook: (book: Book) => void;
  onBackToLibrary: () => void;
  onUnlockBook: (book: Book, mode: AccessMode) => Promise<void>;
  onOfflineUpdated: () => Promise<void>;
  onRequireAuth: () => void;
}

type StudioSectionTab = 'written' | 'audio' | 'metadata';

export const ReaderAudioView: React.FC<ReaderAudioViewProps> = ({
  books,
  selectedBook,
  initialMode,
  profile,
  unlocks,
  offlineEntries,
  onSelectBook,
  onBackToLibrary,
  onUnlockBook,
  onOfflineUpdated,
  onRequireAuth,
}) => {
  const [sectionTab, setSectionTab] = useState<StudioSectionTab>(
    initialMode === 'audio' ? 'audio' : 'written'
  );
  const [chapters, setChapters] = useState<BookChapter[]>(selectedBook.chapters ?? []);
  const [loadingChapters, setLoadingChapters] = useState(false);
  const [activeChapterIdx, setActiveChapterIdx] = useState(0);
  const [showOriginalComparison, setShowOriginalComparison] = useState(false);

  const [selectedVoice, setSelectedVoice] = useState<TtsVoiceId>('Charon');
  const [audioByChapter, setAudioByChapter] = useState<Record<string, { base64: string; voice: string }>>({});
  const [generatingTts, setGeneratingTts] = useState(false);
  const [ttsError, setTtsError] = useState<string | null>(null);
  const [playbackRate, setPlaybackRate] = useState(1);
  const [isPlaying, setIsPlaying] = useState(false);

  const [unlockingMode, setUnlockingMode] = useState<AccessMode | null>(null);
  const [actionMessage, setActionMessage] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [savingOffline, setSavingOffline] = useState(false);

  const audioRef = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    setSectionTab(initialMode === 'audio' ? 'audio' : 'written');
  }, [initialMode, selectedBook.bookId]);

  useEffect(() => {
    let cancelled = false;
    async function hydrateChapters() {
      setActiveChapterIdx(0);
      setActionError(null);
      setActionMessage(null);
      setTtsError(null);
      setIsPlaying(false);

      if (selectedBook.chapters && selectedBook.chapters.length > 0) {
        setChapters(selectedBook.chapters);
      } else {
        setLoadingChapters(true);
        try {
          const loaded = await loadBookChapters(selectedBook.bookId);
          if (!cancelled) {
            setChapters(loaded);
          }
        } catch (err) {
          if (!cancelled) {
            setActionError(err instanceof Error ? err.message : 'Unable to load chapters.');
          }
        } finally {
          if (!cancelled) setLoadingChapters(false);
        }
      }

      if (profile?.uid) {
        try {
          const offline = await getOfflineEntry(profile.uid, selectedBook.bookId);
          if (!cancelled && offline) {
            const restored: Record<string, { base64: string; voice: string }> = {};
            offline.chapters.forEach((ch) => {
              if (ch.audioBase64) {
                restored[ch.chapterId] = {
                  base64: ch.audioBase64,
                  voice: ch.voiceName || 'Charon',
                };
              }
            });
            setAudioByChapter((prev) => ({ ...restored, ...prev }));
          }
        } catch {
          // Non-fatal if IndexedDB unavailable
        }
      }
    }
    void hydrateChapters();
    return () => {
      cancelled = true;
    };
  }, [selectedBook, profile?.uid]);

  const activeChapter = chapters[activeChapterIdx];
  const userUnlock = unlocks[selectedBook.bookId];
  const hasFullRead = Boolean(userUnlock) || selectedBook.authorId === profile?.uid;
  const hasFullAudio =
    userUnlock?.accessMode === 'audio' || selectedBook.authorId === profile?.uid;
  const isChapterPreview = (activeChapter?.chapterNumber ?? 1) === 1;
  const canReadCurrent = isChapterPreview || hasFullRead;
  const canListenCurrent = isChapterPreview || hasFullAudio;
  const isSavedOffline = Boolean(offlineEntries[selectedBook.bookId]);

  const currentAudioData = activeChapter ? audioByChapter[activeChapter.id] : undefined;
  const audioSrc = useMemo(() => {
    if (!currentAudioData?.base64) return undefined;
    return `data:audio/wav;base64,${currentAudioData.base64}`;
  }, [currentAudioData]);

  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.playbackRate = playbackRate;
    }
  }, [playbackRate, audioSrc]);

  async function handleUnlock(mode: AccessMode) {
    if (!profile) {
      onRequireAuth();
      return;
    }
    setActionError(null);
    setActionMessage(null);
    setUnlockingMode(mode);
    try {
      await onUnlockBook(selectedBook, mode);
      setActionMessage(
        mode === 'audio'
          ? `Full Audio + Voice Script & E-Book unlocked for "${selectedBook.title}".`
          : `Full E-Book unlocked for "${selectedBook.title}".`
      );
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Unable to complete unlock.');
    } finally {
      setUnlockingMode(null);
    }
  }

  async function handleGenerateTts() {
    if (!activeChapter) return;
    if (!canListenCurrent) {
      setTtsError('Unlock audio access first to narrate Chapters 2 and beyond.');
      return;
    }
    setGeneratingTts(true);
    setTtsError(null);
    try {
      const res = await fetch('/api/tts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          actorScript: activeChapter.actorScript,
          voiceName: selectedVoice,
          toneStyle: activeChapter.deliveryStyleSummary,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Voice generation failed.');
      }
      setAudioByChapter((prev) => ({
        ...prev,
        [activeChapter.id]: {
          base64: data.audioBase64,
          voice: data.voiceName,
        },
      }));
      setActionMessage(`AI narration ready using ${data.voiceName}.`);
    } catch (err) {
      setTtsError(err instanceof Error ? err.message : 'Failed to generate AI narration.');
    } finally {
      setGeneratingTts(false);
    }
  }

  async function handleSaveOffline() {
    if (!profile) {
      onRequireAuth();
      return;
    }
    if (!hasFullRead && !hasFullAudio) {
      setActionError('Please unlock this edition with tokens before saving to your Offline Vault.');
      return;
    }
    setSavingOffline(true);
    setActionError(null);
    try {
      const entry: OfflineVaultEntry = {
        key: `${profile.uid}:${selectedBook.bookId}`,
        uid: profile.uid,
        bookId: selectedBook.bookId,
        title: selectedBook.title,
        authorName: selectedBook.authorName,
        regionalCadence: selectedBook.regionalCadence,
        accessMode: hasFullAudio ? 'audio' : 'read',
        savedAt: new Date().toISOString(),
        chapters: chapters.map((ch) => ({
          chapterId: ch.id,
          chapterNumber: ch.chapterNumber,
          title: ch.title,
          writtenAdaptation: ch.writtenAdaptation,
          actorScript: ch.actorScript,
          audioBase64: hasFullAudio ? audioByChapter[ch.id]?.base64 : undefined,
          voiceName: hasFullAudio ? audioByChapter[ch.id]?.voice : undefined,
        })),
      };
      await saveOfflineEntry(entry);
      await onOfflineUpdated();
      setActionMessage(
        hasFullAudio
          ? 'Edition prose and generated WAV audio saved to your Offline Vault.'
          : 'Edition prose saved to your Offline Vault.'
      );
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Could not save offline copy.');
    } finally {
      setSavingOffline(false);
    }
  }

  async function handleRemoveOffline() {
    if (!profile) return;
    await removeOfflineEntry(profile.uid, selectedBook.bookId);
    await onOfflineUpdated();
    setActionMessage('Removed from Offline Vault.');
  }

  function togglePlayPause() {
    const el = audioRef.current;
    if (!el) return;
    if (el.paused) {
      void el.play();
    } else {
      el.pause();
    }
  }

  return (
    <div className="max-w-6xl mx-auto px-6 py-8 space-y-8">
      {/* Top Breadcrumb + Quick Edition Switcher */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 border-b border-[#E2DACB] pb-5">
        <button
          type="button"
          onClick={onBackToLibrary}
          className="inline-flex items-center gap-2 text-xs font-medium text-[#575049] hover:text-[#1C1917] transition-colors cursor-pointer self-start"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Anthology
        </button>

        <div className="flex items-center gap-3">
          <label htmlFor="edition-switcher" className="text-xs text-[#787066] whitespace-nowrap">
            Switch Edition:
          </label>
          <select
            id="edition-switcher"
            value={selectedBook.bookId}
            onChange={(e) => {
              const found = books.find((b) => b.bookId === e.target.value);
              if (found) onSelectBook(found);
            }}
            className="text-xs bg-white border border-[#D6CEBE] rounded-md px-3 py-1.5 text-[#1C1917] focus:outline-none focus:border-[#14532D]"
          >
            {books.map((b) => (
              <option key={b.bookId} value={b.bookId}>
                {b.title} ({b.regionalCadence})
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Edition Header */}
      <header className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start border-b border-[#E2DACB] pb-8">
        <div className="lg:col-span-8 space-y-3">
          <div className="flex flex-wrap items-center gap-2 text-xs text-[#787066]">
            <span className="uppercase tracking-widest text-[#92400E] font-medium">
              {selectedBook.genre}
            </span>
            <span aria-hidden="true">·</span>
            <span>{selectedBook.regionalCadence}</span>
            <span aria-hidden="true">·</span>
            <span>
              Original: {selectedBook.originalLanguage || 'Source language'} · Secondary: {selectedBook.language}
            </span>
            {isSavedOffline && (
              <>
                <span aria-hidden="true">·</span>
                <span className="text-[#14532D] font-medium">Offline Ready</span>
              </>
            )}
          </div>
          <h1 className="font-display text-3xl lg:text-4xl font-medium text-[#1C1917] [text-wrap:balance]">
            {selectedBook.title}
          </h1>
          <p className="text-sm text-[#575049]">
            By {selectedBook.authorName} · {selectedBook.chapterCount} Chapters ·{' '}
            <span className="font-mono-tabular">{selectedBook.wordCount}</span> words
          </p>
          <p className="font-prose text-base text-[#575049] leading-relaxed max-w-2xl">
            {selectedBook.synopsis}
          </p>
        </div>

        {/* Access & Offline Controls */}
        <div className="lg:col-span-4 bg-white border border-[#E2DACB] p-5 space-y-4">
          <div className="flex items-center justify-between text-xs">
            <span className="text-[#787066] uppercase tracking-wider">Entitlement Status</span>
            <span className="font-mono-tabular font-medium text-[#14532D]">
              {hasFullAudio
                ? 'Full Read & Audio'
                : hasFullRead
                  ? 'Full Read Only'
                  : 'Chapter 1 Preview'}
            </span>
          </div>

          <div className="space-y-2">
            {!hasFullRead && (
              <button
                type="button"
                disabled={unlockingMode !== null}
                onClick={() => void handleUnlock('read')}
                className="w-full flex items-center justify-between px-4 py-2.5 text-xs font-medium bg-[#14532D] text-white rounded-md hover:bg-[#0F3F22] disabled:opacity-60 transition-colors cursor-pointer"
              >
                <span className="inline-flex items-center gap-2">
                  <BookOpen className="w-3.5 h-3.5" />
                  {unlockingMode === 'read' ? 'Unlocking...' : 'Unlock Full E-Book'}
                </span>
                <span className="font-mono-tabular">{selectedBook.readTokenCost} tokens</span>
              </button>
            )}

            {!hasFullAudio && (
              <button
                type="button"
                disabled={unlockingMode !== null}
                onClick={() => void handleUnlock('audio')}
                className="w-full flex items-center justify-between px-4 py-2.5 text-xs font-medium border border-[#92400E] bg-[#FBF9F5] text-[#92400E] rounded-md hover:bg-[#F3EFE6] disabled:opacity-60 transition-colors cursor-pointer"
              >
                <span className="inline-flex items-center gap-2">
                  <Headphones className="w-3.5 h-3.5" />
                  {unlockingMode === 'audio' ? 'Unlocking...' : 'Unlock Full Audio (2x)'}
                </span>
                <span className="font-mono-tabular">{selectedBook.audioTokenCost} tokens</span>
              </button>
            )}

            {(hasFullRead || hasFullAudio) && (
              <div className="flex items-center gap-2 pt-1">
                <button
                  type="button"
                  disabled={savingOffline}
                  onClick={() => void handleSaveOffline()}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium border border-[#D6CEBE] bg-[#F3EFE6] text-[#1C1917] rounded-md hover:bg-[#EBE6DF] transition-colors cursor-pointer"
                >
                  <HardDriveDownload className="w-3.5 h-3.5" />
                  {savingOffline
                    ? 'Saving...'
                    : isSavedOffline
                      ? 'Update Offline Copy'
                      : 'Save for Offline'}
                </button>
                {isSavedOffline && (
                  <button
                    type="button"
                    onClick={() => void handleRemoveOffline()}
                    title="Remove offline copy"
                    className="p-2 border border-[#E2DACB] text-[#787066] hover:text-[#991B1B] rounded-md cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            )}
          </div>

          <p className="text-[11px] text-[#787066] leading-snug">
            Audio carries 2x token weight for voice production. Writers receive 70% of unlocked tokens.
          </p>
        </div>
      </header>

      {(actionMessage || actionError) && (
        <div
          className={`p-3.5 border text-xs flex items-center justify-between gap-4 ${
            actionError
              ? 'bg-[#FEF2F2] border-[#FECACA] text-[#991B1B]'
              : 'bg-[#F0FDF4] border-[#BBF7D0] text-[#14532D]'
          }`}
        >
          <span>{actionError ?? actionMessage}</span>
          <button
            type="button"
            onClick={() => {
              setActionError(null);
              setActionMessage(null);
            }}
            className="underline cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Chapter Timeline + 3-Section Mode Switcher */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div className="flex flex-wrap items-center gap-2">
          {chapters.map((ch, idx) => {
            const active = idx === activeChapterIdx;
            const locked = ch.chapterNumber > 1 && !hasFullRead && !hasFullAudio;
            return (
              <button
                key={ch.id}
                type="button"
                onClick={() => setActiveChapterIdx(idx)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'bg-[#1C1917] text-white border-[#1C1917]'
                    : 'bg-white text-[#575049] border-[#E2DACB] hover:border-[#1C1917]'
                }`}
              >
                <span className="font-mono-tabular">0{ch.chapterNumber}</span>
                <span>{ch.title}</span>
                {locked && <Lock className="w-3 h-3 opacity-75" />}
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-1 p-1 bg-[#F3EFE6] border border-[#E2DACB] rounded-md self-start">
          <button
            type="button"
            onClick={() => setSectionTab('written')}
            className={`px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap cursor-pointer ${
              sectionTab === 'written' ? 'bg-white text-[#1C1917]' : 'text-[#575049]'
            }`}
          >
            1. Written Adaptation
          </button>
          <button
            type="button"
            onClick={() => setSectionTab('audio')}
            className={`px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap cursor-pointer ${
              sectionTab === 'audio' ? 'bg-white text-[#1C1917]' : 'text-[#575049]'
            }`}
          >
            2. Audio &amp; Actor Script
          </button>
          <button
            type="button"
            onClick={() => setSectionTab('metadata')}
            className={`px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap cursor-pointer ${
              sectionTab === 'metadata' ? 'bg-white text-[#1C1917]' : 'text-[#575049]'
            }`}
          >
            3. Token Metadata
          </button>
        </div>
      </div>

      {/* Main Content Area */}
      {loadingChapters ? (
        <div className="border border-[#E2DACB] bg-white p-12 text-center text-sm text-[#575049]">
          Loading manuscript chapters...
        </div>
      ) : !activeChapter ? (
        <div className="border border-[#E2DACB] bg-white p-12 text-center text-sm text-[#575049]">
          No chapters available for this edition.
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
          {/* Primary Reading / Audio Column */}
          <div className="lg:col-span-8 bg-white border border-[#E2DACB] p-7 lg:p-10">
            {sectionTab === 'written' && (
              <div className="space-y-6">
                <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#E2DACB] pb-4">
                  <div>
                    <p className="text-xs uppercase tracking-widest text-[#787066]">
                      {selectedBook.language} · secondary language
                    </p>
                    <h2 className="font-display text-2xl font-medium text-[#1C1917] mt-1">
                      Chapter {activeChapter.chapterNumber}: {activeChapter.title}
                    </h2>
                  </div>

                  <button
                    type="button"
                    onClick={() => setShowOriginalComparison((v) => !v)}
                    className="text-xs font-medium text-[#14532D] underline underline-offset-4 cursor-pointer"
                  >
                    {showOriginalComparison
                      ? 'Hide Original Language'
                      : `Show Original ${selectedBook.originalLanguage || 'Language'}`}
                  </button>
                </div>

                {!canReadCurrent ? (
                  <div className="py-10 text-center space-y-4">
                    <Lock className="w-6 h-6 text-[#92400E] mx-auto" />
                    <h3 className="font-display text-xl text-[#1C1917]">
                      Unlock Chapter {activeChapter.chapterNumber} to continue reading
                    </h3>
                    <p className="text-sm text-[#575049] max-w-md mx-auto">
                      Chapter 1 is open to preview. Unlock the complete edition for{' '}
                      <span className="font-mono-tabular font-medium">
                        {selectedBook.readTokenCost} tokens
                      </span>{' '}
                      (including offline reading).
                    </p>
                    <button
                      type="button"
                      onClick={() => void handleUnlock('read')}
                      className="px-5 py-2.5 text-xs font-medium bg-[#14532D] text-white rounded-md hover:bg-[#0F3F22] cursor-pointer"
                    >
                      Unlock Full E-Book ({selectedBook.readTokenCost} tokens)
                    </button>
                  </div>
                ) : (
                  <div className={showOriginalComparison ? 'grid grid-cols-1 md:grid-cols-2 gap-8' : ''}>
                    <div className="max-w-prose space-y-5">
                      {activeChapter.writtenAdaptation.split(/\n\n+/).map((para, i) => (
                        <p
                          key={i}
                          className={`font-prose text-[17px] text-[#1C1917] leading-[1.8] ${
                            i === 0 ? 'editorial-dropcap' : ''
                          }`}
                        >
                          {para}
                        </p>
                      ))}
                    </div>

                    {showOriginalComparison && (
                      <div className="border-t md:border-t-0 md:border-l border-[#E2DACB] pt-6 md:pt-0 md:pl-8 space-y-4">
                        <p className="text-xs uppercase tracking-widest text-[#787066]">
                          Original Language · {selectedBook.originalLanguage || 'Source Manuscript'}
                        </p>
                        {activeChapter.originalText.split(/\n\n+/).map((para, i) => (
                          <p
                            key={i}
                            className="font-prose text-[15px] text-[#575049] leading-[1.75]"
                          >
                            {para}
                          </p>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}

            {sectionTab === 'audio' && (
              <div className="space-y-6">
                <div className="border-b border-[#E2DACB] pb-4 space-y-2">
                  <p className="text-xs uppercase tracking-widest text-[#92400E]">
                    TTS / Voice Actor Script (Audio Version)
                  </p>
                  <h2 className="font-display text-2xl font-medium text-[#1C1917]">
                    Chapter {activeChapter.chapterNumber}: {activeChapter.title}
                  </h2>
                  <p className="text-xs text-[#575049]">{activeChapter.deliveryStyleSummary}</p>
                </div>

                {!canListenCurrent ? (
                  <div className="py-10 text-center space-y-4">
                    <Lock className="w-6 h-6 text-[#92400E] mx-auto" />
                    <h3 className="font-display text-xl text-[#1C1917]">
                      Unlock Audio Mode for Chapter {activeChapter.chapterNumber}
                    </h3>
                    <p className="text-sm text-[#575049] max-w-md mx-auto">
                      Audio editions carry 2x token weight for studio voice generation and offline WAV
                      downloads. Unlock full audio for{' '}
                      <span className="font-mono-tabular font-medium">
                        {selectedBook.audioTokenCost} tokens
                      </span>
                      .
                    </p>
                    <button
                      type="button"
                      onClick={() => void handleUnlock('audio')}
                      className="px-5 py-2.5 text-xs font-medium bg-[#92400E] text-white rounded-md hover:bg-[#78350F] cursor-pointer"
                    >
                      Unlock Full Audio ({selectedBook.audioTokenCost} tokens)
                    </button>
                  </div>
                ) : (
                  <>
                    {/* AI Audio Player Bar */}
                    <div className="bg-[#F3EFE6] border border-[#E2DACB] p-5 space-y-4">
                      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                        <div className="flex items-center gap-3">
                          <label htmlFor="voice-select" className="text-xs font-medium text-[#1C1917]">
                            Narrator Voice:
                          </label>
                          <select
                            id="voice-select"
                            value={selectedVoice}
                            onChange={(e) => setSelectedVoice(e.target.value as TtsVoiceId)}
                            className="text-xs bg-white border border-[#D6CEBE] rounded px-2.5 py-1.5 text-[#1C1917]"
                          >
                            {TTS_VOICES.map((v) => (
                              <option key={v.id} value={v.id}>
                                {v.label}
                              </option>
                            ))}
                          </select>
                        </div>

                        <button
                          type="button"
                          disabled={generatingTts}
                          onClick={() => void handleGenerateTts()}
                          className="inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-medium bg-[#14532D] text-white rounded-md hover:bg-[#0F3F22] disabled:opacity-60 transition-colors cursor-pointer"
                        >
                          <Volume2 className="w-3.5 h-3.5" />
                          {generatingTts
                            ? 'Synthesizing CamPE Audio...'
                            : audioSrc
                              ? 'Regenerate AI Audio'
                              : 'Generate AI Narration'}
                        </button>
                      </div>

                      {ttsError && (
                        <p className="text-xs text-[#991B1B] bg-[#FEF2F2] border border-[#FECACA] p-2.5">
                          {ttsError}
                        </p>
                      )}

                      {audioSrc && (
                        <div className="pt-2 border-t border-[#E2DACB] space-y-3">
                          <div className="flex items-center justify-between gap-4">
                            <button
                              type="button"
                              onClick={togglePlayPause}
                              className="inline-flex items-center gap-2 px-3.5 py-1.5 text-xs font-medium bg-[#1C1917] text-white rounded cursor-pointer"
                            >
                              {isPlaying ? (
                                <>
                                  <Pause className="w-3.5 h-3.5" /> Pause
                                </>
                              ) : (
                                <>
                                  <Play className="w-3.5 h-3.5" /> Play Narration
                                </>
                              )}
                            </button>

                            <div className="flex items-center gap-1.5">
                              {[0.85, 1, 1.15].map((rate) => (
                                <button
                                  key={rate}
                                  type="button"
                                  onClick={() => setPlaybackRate(rate)}
                                  className={`px-2 py-1 text-[11px] font-mono-tabular rounded border cursor-pointer ${
                                    playbackRate === rate
                                      ? 'bg-white border-[#1C1917] text-[#1C1917]'
                                      : 'border-transparent text-[#575049]'
                                  }`}
                                >
                                  {rate}x
                                </button>
                              ))}
                            </div>
                          </div>

                          <audio
                            ref={audioRef}
                            controls
                            src={audioSrc}
                            onPlay={() => setIsPlaying(true)}
                            onPause={() => setIsPlaying(false)}
                            onEnded={() => setIsPlaying(false)}
                            className="w-full h-10"
                          />
                        </div>
                      )}
                    </div>

                    {/* Annotated Voice Actor Script */}
                    <div className="space-y-4">
                      <p className="text-xs uppercase tracking-wider text-[#787066]">
                        Annotated Voice Actor &amp; Prosody Script
                      </p>
                      <div className="font-prose text-[16px] leading-[1.9] text-[#1C1917] max-w-prose">
                        <AnnotatedScriptText text={activeChapter.actorScript} />
                      </div>
                    </div>
                  </>
                )}
              </div>
            )}

            {sectionTab === 'metadata' && (
              <div className="space-y-6">
                <div className="border-b border-[#E2DACB] pb-4">
                  <p className="text-xs uppercase tracking-widest text-[#787066]">
                    Token &amp; Access Metadata
                  </p>
                  <h2 className="font-display text-2xl font-medium text-[#1C1917] mt-1">
                    Edition Ledger &amp; Language Parameters
                  </h2>
                </div>

                <dl className="divide-y divide-[#E2DACB] text-sm">
                  <div className="py-3 flex justify-between gap-4">
                    <dt className="text-[#575049]">Chapter Length</dt>
                    <dd className="font-mono-tabular text-[#1C1917]">
                      {activeChapter.wordCount} words (Edition total: {selectedBook.wordCount} words /{' '}
                      {selectedBook.chapterCount} chapters)
                    </dd>
                  </div>
                  <div className="py-3 flex justify-between gap-4">
                    <dt className="text-[#575049]">Target Language &amp; Cadence</dt>
                    <dd className="text-[#1C1917]">
                      {selectedBook.language} · {selectedBook.regionalCadence}
                    </dd>
                  </div>
                  <div className="py-3 flex justify-between gap-4">
                    <dt className="text-[#575049]">Reading Token Cost</dt>
                    <dd className="font-mono-tabular text-[#1C1917]">
                      {selectedBook.readTokenCost} tokens (1 token = ~5 chapters / 2,500 words)
                    </dd>
                  </div>
                  <div className="py-3 flex justify-between gap-4">
                    <dt className="text-[#575049]">Audio Token Cost (2x Scale)</dt>
                    <dd className="font-mono-tabular text-[#92400E]">
                      {selectedBook.audioTokenCost} tokens (double reading weight)
                    </dd>
                  </div>
                  <div className="py-3 flex justify-between gap-4">
                    <dt className="text-[#575049]">Creator Revenue Share</dt>
                    <dd className="font-mono-tabular text-[#14532D]">
                      70% credited to author ({selectedBook.authorName})
                    </dd>
                  </div>
                  <div className="py-3 flex justify-between gap-4">
                    <dt className="text-[#575049]">Editorial Safety Clearance</dt>
                    <dd className="inline-flex items-center gap-1.5 text-[#14532D]">
                      <CheckCircle2 className="w-4 h-4" />
                      Verified family-friendly local literature
                    </dd>
                  </div>
                </dl>
              </div>
            )}
          </div>

          {/* Margin Notes Sidebar */}
          <aside className="lg:col-span-4 space-y-6">
            <div className="bg-[#F3EFE6] border border-[#E2DACB] p-6 space-y-3">
              <p className="text-xs uppercase tracking-widest text-[#92400E] font-medium">
                Localization Notes
              </p>
              <p className="font-prose text-sm text-[#1C1917] leading-relaxed">
                {activeChapter.culturalNotes}
              </p>
            </div>

            <div className="bg-white border border-[#E2DACB] p-6 space-y-3">
              <p className="text-xs uppercase tracking-widest text-[#787066] font-medium">
                CamPE Production Standard
              </p>
              <p className="text-xs text-[#575049] leading-relaxed">
                Adapted for natural Anglophone Cameroonian rhythm using authentic tense markers (di,
                don, bin) and regional proverbs, free of foreign Pidgin phrasing.
              </p>
            </div>
          </aside>
        </div>
      )}
    </div>
  );
};

const AnnotatedScriptText: React.FC<{ text: string }> = ({ text }) => {
  const tokens = text.split(/(\[[^\]]+\])/g);
  return (
    <p className="whitespace-pre-line">
      {tokens.map((part, idx) => {
        if (part.startsWith('[') && part.endsWith(']')) {
          return (
            <span key={idx} className="font-ui text-xs font-medium text-[#92400E] mx-1">
              {part}
            </span>
          );
        }
        return <span key={idx}>{part}</span>;
      })}
    </p>
  );
};
