import React, { useMemo, useState } from 'react';
import { BookOpen, Headphones, HardDriveDownload, Sparkles } from 'lucide-react';
import { HERO_BANNER_IMAGE } from '../data/curatedCatalog';
import type { Book, OfflineVaultEntry, UserProfile, UserUnlock } from '../types/platform';

interface LibraryViewProps {
  books: Book[];
  profile: UserProfile | null;
  unlocks: Record<string, UserUnlock>;
  offlineEntries: Record<string, OfflineVaultEntry>;
  onOpenBook: (book: Book, initialView: 'read' | 'audio') => void;
  onGoToStudio: () => void;
  onGoToWallet: () => void;
}

type FilterOption = 'all' | 'buea' | 'bamenda' | 'limbe' | 'kumba' | 'offline';

const FILTER_TABS: { id: FilterOption; label: string }[] = [
  { id: 'all', label: 'All Editions' },
  { id: 'buea', label: 'Buea' },
  { id: 'bamenda', label: 'Bamenda' },
  { id: 'limbe', label: 'Limbe' },
  { id: 'kumba', label: 'Kumba' },
  { id: 'offline', label: 'Offline Vault' },
];

export const LibraryView: React.FC<LibraryViewProps> = ({
  books,
  profile,
  unlocks,
  offlineEntries,
  onOpenBook,
  onGoToStudio,
  onGoToWallet,
}) => {
  const [activeFilter, setActiveFilter] = useState<FilterOption>('all');
  const [heroImgFailed, setHeroImgFailed] = useState(false);

  const filteredBooks = useMemo(() => {
    return books.filter((book) => {
      if (activeFilter === 'all') return true;
      if (activeFilter === 'offline') return Boolean(offlineEntries[book.bookId]);
      return book.regionalCadence.toLowerCase().includes(activeFilter);
    });
  }, [books, activeFilter, offlineEntries]);

  const leadBook = filteredBooks[0] ?? books[0];
  const secondaryBooks = filteredBooks.slice(1);

  return (
    <div className="max-w-6xl mx-auto px-6 py-10 space-y-12">
      {/* Hero Split */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch border-b border-[#E2DACB] pb-10">
        <div className="lg:col-span-6 flex flex-col justify-between space-y-6">
          <div className="space-y-4">
            <p className="text-xs uppercase tracking-widest text-[#92400E] font-medium">
              NousVoix, Our Stories · Cameroonian Literary Press
            </p>
            <h1 className="font-display text-4xl lg:text-5xl font-medium tracking-tight text-[#1C1917] leading-[1.12] [text-wrap:balance]">
              Stories from Buea to Bamenda, told in our own voice.
            </h1>
            <p className="font-prose text-base lg:text-lg text-[#575049] leading-relaxed max-w-xl">
              Discover uplifting Cameroonian books adapted into authentic Cameroonian Pidgin
              English, paired with prosody-crafted voice actor scripts, AI narration, and
              token-governed offline listening.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-4 pt-2">
            <button
              type="button"
              onClick={() => leadBook && onOpenBook(leadBook, 'read')}
              className="px-5 py-2.5 text-sm font-medium bg-[#14532D] text-white rounded-md hover:bg-[#0F3F22] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Read Lead Edition
            </button>
            <button
              type="button"
              onClick={onGoToStudio}
              className="px-5 py-2.5 text-sm font-medium border border-[#D6CEBE] bg-[#F3EFE6] text-[#1C1917] rounded-md hover:bg-[#EBE6DF] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Open Writer Studio
            </button>
          </div>
        </div>

        <div className="lg:col-span-6">
          <div className="h-full min-h-[260px] max-h-[380px] w-full overflow-hidden border border-[#E2DACB] bg-[#EBE6DF]">
            {!heroImgFailed ? (
              <img
                src={HERO_BANNER_IMAGE}
                alt="Golden hour over Mount Cameroon highlands and Buea rooftops"
                referrerPolicy="no-referrer"
                onError={() => setHeroImgFailed(true)}
                className="w-full h-full object-cover"
              />
            ) : (
              <div className="w-full h-full flex flex-col items-center justify-center p-8 text-center bg-[#EBE6DF]">
                <Sparkles className="w-6 h-6 text-[#92400E] mb-2" />
                <p className="font-display text-lg text-[#1C1917]">NousVoix, Our Stories</p>
                <p className="text-xs text-[#575049]">Mount Fako Literary Dispatch</p>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Operational Utility Strip (Single-row metrics below Hero Split) */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-6 border-b border-[#E2DACB] pb-8">
        <div>
          <p className="text-xs uppercase tracking-wider text-[#787066]">Monthly Free Grant</p>
          <p className="font-mono-tabular text-xl font-medium text-[#1C1917] mt-1">
            5.00 Tokens
          </p>
          <p className="text-xs text-[#575049] mt-0.5">Every reader starts free</p>
        </div>
        <div>
          <p className="text-xs uppercase tracking-wider text-[#787066]">Reading Exchange Rate</p>
          <p className="font-mono-tabular text-xl font-medium text-[#1C1917] mt-1">
            1 Token = 5 Chapters
          </p>
          <p className="text-xs text-[#575049] mt-0.5">Approx. 2,500 words per token</p>
        </div>
        <div>
          <p className="text-xs uppercase tracking-wider text-[#787066]">Audio Production Weight</p>
          <p className="font-mono-tabular text-xl font-medium text-[#1C1917] mt-1">
            2x Read Cost
          </p>
          <p className="text-xs text-[#575049] mt-0.5">Includes AI WAV &amp; actor script</p>
        </div>
        <div>
          <p className="text-xs uppercase tracking-wider text-[#787066]">Your Wallet Balance</p>
          <div className="flex items-baseline gap-3 mt-1">
            <p className="font-mono-tabular text-xl font-medium text-[#14532D]">
              {profile ? `${profile.tokenBalance.toFixed(2)} Tokens` : 'Sign in for 5'}
            </p>
            <button
              type="button"
              onClick={onGoToWallet}
              className="text-xs font-medium text-[#92400E] underline underline-offset-4 hover:text-[#1C1917] cursor-pointer"
            >
              Manage
            </button>
          </div>
          <p className="text-xs text-[#575049] mt-0.5">MTN MoMo &amp; Orange Money ready</p>
        </div>
      </section>

      {/* Catalog Filter Bar */}
      <section className="space-y-8">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h2 className="font-display text-2xl font-medium text-[#1C1917]">
              Curated Anthology &amp; Community Press
            </h2>
            <p className="text-sm text-[#575049] mt-1">
              Chapter 1 of every edition is open to preview before unlocking full offline &amp; audio access.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-1 p-1 bg-[#F3EFE6] border border-[#E2DACB] rounded-md">
            {FILTER_TABS.map((tab) => {
              const active = activeFilter === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveFilter(tab.id)}
                  className={`px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? 'bg-white text-[#1C1917] shadow-xs'
                      : 'text-[#575049] hover:text-[#1C1917]'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
        </div>

        {filteredBooks.length === 0 ? (
          <div className="border border-[#E2DACB] bg-white p-10 text-center space-y-3">
            <HardDriveDownload className="w-6 h-6 text-[#787066] mx-auto" />
            <p className="font-display text-lg text-[#1C1917]">No editions in this shelf yet</p>
            <p className="text-sm text-[#575049] max-w-md mx-auto">
              Unlock an edition for reading or audio and save it for offline access, or switch back to All Editions.
            </p>
            <button
              type="button"
              onClick={() => setActiveFilter('all')}
              className="px-4 py-2 text-xs font-medium bg-[#14532D] text-white rounded-md cursor-pointer"
            >
              Show All Editions
            </button>
          </div>
        ) : (
          <div className="space-y-10">
            {/* Lead Story Feature */}
            {leadBook && (
              <BookLeadCard
                book={leadBook}
                unlock={unlocks[leadBook.bookId]}
                isOffline={Boolean(offlineEntries[leadBook.bookId])}
                onOpenBook={onOpenBook}
              />
            )}

            {/* Secondary Grid */}
            {secondaryBooks.length > 0 && (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8 pt-2">
                {secondaryBooks.map((book) => (
                  <BookGridCard
                    key={book.bookId}
                    book={book}
                    unlock={unlocks[book.bookId]}
                    isOffline={Boolean(offlineEntries[book.bookId])}
                    onOpenBook={onOpenBook}
                  />
                ))}
              </div>
            )}
          </div>
        )}
      </section>
    </div>
  );
};

interface CardProps {
  book: Book;
  unlock?: UserUnlock;
  isOffline: boolean;
  onOpenBook: (book: Book, initialView: 'read' | 'audio') => void;
}

const BookLeadCard: React.FC<CardProps> = ({ book, unlock, isOffline, onOpenBook }) => {
  const [imgErr, setImgErr] = useState(false);

  return (
    <article className="grid grid-cols-1 md:grid-cols-12 gap-8 bg-white border border-[#E2DACB] p-6 lg:p-8 items-stretch">
      <div className="md:col-span-4 lg:col-span-3">
        <div className="aspect-[3/4] w-full overflow-hidden border border-[#E2DACB] bg-[#F3EFE6]">
          {!imgErr ? (
            <img
              src={book.coverUrl}
              alt={`Cover artwork for ${book.title}`}
              referrerPolicy="no-referrer"
              onError={() => setImgErr(true)}
              className="w-full h-full object-cover"
            />
          ) : (
            <div className="w-full h-full flex items-center justify-center p-4 text-center">
              <span className="font-display text-base text-[#1C1917]">{book.title}</span>
            </div>
          )}
        </div>
      </div>

      <div className="md:col-span-8 lg:col-span-9 flex flex-col justify-between space-y-5">
        <div className="space-y-3">
          <div className="flex flex-wrap items-center gap-2 text-xs text-[#787066]">
            <span className="uppercase tracking-wider text-[#92400E] font-medium">
              Featured Edition
            </span>
            <span aria-hidden="true">·</span>
            <span>{book.genre}</span>
            <span aria-hidden="true">·</span>
            <span>{book.regionalCadence}</span>
            {isOffline && (
              <>
                <span aria-hidden="true">·</span>
                <span className="text-[#14532D] font-medium">Saved Offline</span>
              </>
            )}
          </div>

          <h3 className="font-display text-3xl font-medium text-[#1C1917] [text-wrap:balance]">
            {book.title}
          </h3>
          <p className="text-sm text-[#575049]">By {book.authorName}</p>
          <p className="font-prose text-base text-[#575049] leading-relaxed max-w-2xl">
            {book.synopsis}
          </p>
        </div>

        <div className="pt-4 border-t border-[#E2DACB] flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-3 text-xs text-[#575049] font-mono-tabular">
            <span>{book.chapterCount} Chapters</span>
            <span aria-hidden="true">·</span>
            <span>{book.wordCount} Words</span>
            <span aria-hidden="true">·</span>
            <span>
              {unlock
                ? unlock.accessMode === 'audio'
                  ? 'Full Read & Audio Unlocked'
                  : 'Full Read Unlocked'
                : `Read ${book.readTokenCost} tok · Audio ${book.audioTokenCost} tok`}
            </span>
          </div>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => onOpenBook(book, 'read')}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium bg-[#14532D] text-white rounded-md hover:bg-[#0F3F22] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <BookOpen className="w-3.5 h-3.5" />
              Read Edition
            </button>
            <button
              type="button"
              onClick={() => onOpenBook(book, 'audio')}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium border border-[#D6CEBE] bg-[#F3EFE6] text-[#1C1917] rounded-md hover:bg-[#EBE6DF] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Headphones className="w-3.5 h-3.5" />
              Listen &amp; Script
            </button>
          </div>
        </div>
      </div>
    </article>
  );
};

const BookGridCard: React.FC<CardProps> = ({ book, unlock, isOffline, onOpenBook }) => {
  const [imgErr, setImgErr] = useState(false);

  return (
    <article className="flex flex-col justify-between bg-white border border-[#E2DACB] p-5 space-y-5">
      <div className="space-y-4">
        <div className="aspect-[3/4] w-full overflow-hidden border border-[#E2DACB] bg-[#F3EFE6]">
          {!imgErr ? (
            <img
              src={book.coverUrl}
              alt={`Cover artwork for ${book.title}`}
              referrerPolicy="no-referrer"
              onError={() => setImgErr(true)}
              className="w-full h-full object-cover"
            />
          ) : (
            <div className="w-full h-full flex items-center justify-center p-4 text-center">
              <span className="font-display text-base text-[#1C1917]">{book.title}</span>
            </div>
          )}
        </div>

        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-1.5 text-xs text-[#787066]">
            <span>{book.genre}</span>
            <span aria-hidden="true">·</span>
            <span>{book.regionalCadence}</span>
            {isOffline && (
              <>
                <span aria-hidden="true">·</span>
                <span className="text-[#14532D] font-medium">Offline</span>
              </>
            )}
          </div>

          <h3 className="font-display text-xl font-medium text-[#1C1917] leading-snug">
            {book.title}
          </h3>
          <p className="text-xs text-[#575049]">By {book.authorName}</p>
          <p className="font-prose text-sm text-[#575049] leading-relaxed line-clamp-3">
            {book.synopsis}
          </p>
        </div>
      </div>

      <div className="pt-4 border-t border-[#E2DACB] space-y-3">
        <div className="text-xs text-[#575049] font-mono-tabular">
          {unlock
            ? unlock.accessMode === 'audio'
              ? 'Read + Audio Unlocked'
              : `Read Unlocked · Audio ${book.audioTokenCost} tok`
            : `Read ${book.readTokenCost} tok · Audio ${book.audioTokenCost} tok`}
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => onOpenBook(book, 'read')}
            className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium bg-[#14532D] text-white rounded-md hover:bg-[#0F3F22] transition-colors whitespace-nowrap cursor-pointer"
          >
            <BookOpen className="w-3.5 h-3.5" />
            Read
          </button>
          <button
            type="button"
            onClick={() => onOpenBook(book, 'audio')}
            className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium border border-[#D6CEBE] bg-[#F3EFE6] text-[#1C1917] rounded-md hover:bg-[#EBE6DF] transition-colors whitespace-nowrap cursor-pointer"
          >
            <Headphones className="w-3.5 h-3.5" />
            Listen
          </button>
        </div>
      </div>
    </article>
  );
};
