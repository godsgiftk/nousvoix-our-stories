import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { BookOpen, Headphones, HardDriveDownload, Search, Sparkles, Star } from 'lucide-react';
import { HERO_BANNER_IMAGE } from '../data/curatedCatalog';
import { loadBookReviews } from '../lib/storeService';
import type { Book, BookReview, OfflineVaultEntry, UserProfile, UserUnlock } from '../types/platform';
import { BookReviewsDialog } from './BookReviewsDialog';

interface LibraryViewProps {
  books: Book[];
  profile: UserProfile | null;
  unlocks: Record<string, UserUnlock>;
  offlineEntries: Record<string, OfflineVaultEntry>;
  onOpenBook: (book: Book, initialView: 'read' | 'audio') => void;
  onRequireAuth: () => void;
  onSaveReview: (book: Book, rating: number, reviewText: string) => Promise<void>;
  onGoToStudio: () => void;
  onGoToWallet: () => void;
}

type FilterOption = 'all' | 'buea' | 'bamenda' | 'limbe' | 'kumba' | 'offline';
type GroupOption = 'none' | 'genre' | 'releaseDate' | 'length' | 'author' | 'rating';

interface BookGroup {
  label: string;
  order: number;
  books: Book[];
}

const FILTER_TABS: { id: FilterOption; label: string }[] = [
  { id: 'all', label: 'All Editions' },
  { id: 'buea', label: 'Buea' },
  { id: 'bamenda', label: 'Bamenda' },
  { id: 'limbe', label: 'Limbe' },
  { id: 'kumba', label: 'Kumba' },
  { id: 'offline', label: 'Offline Vault' },
];

function getBookReleaseDate(book: Book): Date | null {
  const value = book.createdAt;
  if (value instanceof Date) return value;
  if (typeof value === 'string' || typeof value === 'number') {
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? null : date;
  }
  if (value && typeof value === 'object' && 'toDate' in value && typeof value.toDate === 'function') {
    const date = value.toDate();
    return date instanceof Date && !Number.isNaN(date.getTime()) ? date : null;
  }
  return null;
}

function getReviewSummary(reviews: BookReview[] | undefined) {
  if (!reviews?.length) return null;
  return {
    average: reviews.reduce((sum, review) => sum + review.rating, 0) / reviews.length,
    count: reviews.length,
  };
}

export const LibraryView: React.FC<LibraryViewProps> = ({
  books,
  profile,
  unlocks,
  offlineEntries,
  onOpenBook,
  onRequireAuth,
  onSaveReview,
  onGoToStudio,
  onGoToWallet,
}) => {
  const [activeFilter, setActiveFilter] = useState<FilterOption>('all');
  const [searchInput, setSearchInput] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [groupBy, setGroupBy] = useState<GroupOption>('none');
  const [heroImgFailed, setHeroImgFailed] = useState(false);
  const [reviewsByBook, setReviewsByBook] = useState<Record<string, BookReview[]>>({});
  const [reviewBook, setReviewBook] = useState<Book | null>(null);
  const [loadingReviewsFor, setLoadingReviewsFor] = useState<string | null>(null);
  const [reviewError, setReviewError] = useState<string | null>(null);
  const [ratingGroupsLoading, setRatingGroupsLoading] = useState(false);
  const [ratingGroupError, setRatingGroupError] = useState<string | null>(null);
  const reviewsCache = useRef(new Map<string, BookReview[]>());
  const reviewRequests = useRef(new Map<string, Promise<BookReview[]>>());
  const reviewRequestId = useRef(0);

  const fetchReviews = useCallback((bookId: string, force = false): Promise<BookReview[]> => {
    const cached = reviewsCache.current.get(bookId);
    if (!force && cached) return Promise.resolve(cached);
    const pending = reviewRequests.current.get(bookId);
    if (pending) return pending;

    const request = loadBookReviews(bookId)
      .then((reviews) => {
        reviewsCache.current.set(bookId, reviews);
        setReviewsByBook((current) => ({ ...current, [bookId]: reviews }));
        return reviews;
      })
      .finally(() => reviewRequests.current.delete(bookId));
    reviewRequests.current.set(bookId, request);
    return request;
  }, []);

  function openReviews(book: Book) {
    const requestId = ++reviewRequestId.current;
    setReviewBook(book);
    setReviewError(null);
    if (reviewsCache.current.has(book.bookId)) {
      setLoadingReviewsFor(null);
      return;
    }
    setLoadingReviewsFor(book.bookId);
    void fetchReviews(book.bookId)
      .catch((error) => {
        if (requestId === reviewRequestId.current) {
          setReviewError(error instanceof Error ? error.message : 'Unable to load reviews.');
        }
      })
      .finally(() => {
        if (requestId === reviewRequestId.current) setLoadingReviewsFor(null);
      });
  }

  async function handleSaveReview(rating: number, reviewText: string) {
    if (!reviewBook) return;
    await onSaveReview(reviewBook, rating, reviewText);
    await fetchReviews(reviewBook.bookId, true);
  }

  useEffect(() => {
    if (groupBy !== 'rating') return;
    const unloadedBooks = books.filter((book) => !reviewsCache.current.has(book.bookId));
    if (unloadedBooks.length === 0) {
      setRatingGroupsLoading(false);
      setRatingGroupError(null);
      return;
    }
    let active = true;
    setRatingGroupsLoading(true);
    setRatingGroupError(null);
    void Promise.all(unloadedBooks.map((book) => fetchReviews(book.bookId)))
      .catch((error) => {
        if (active) {
          setRatingGroupError(error instanceof Error ? error.message : 'Unable to load book ratings.');
        }
      })
      .finally(() => {
        if (active) setRatingGroupsLoading(false);
      });
    return () => {
      active = false;
    };
  }, [books, fetchReviews, groupBy]);

  const filteredBooks = useMemo(() => {
    return books.filter((book) => {
      const matchesFilter = activeFilter === 'all'
        || (activeFilter === 'offline'
          ? Boolean(offlineEntries[book.bookId])
          : book.regionalCadence.toLowerCase().includes(activeFilter));
      if (!matchesFilter) return false;
      if (!searchQuery) return true;
      const searchableText = [
        book.title,
        book.authorName,
        book.genre,
        book.regionalCadence,
        book.language,
        book.originalLanguage ?? '',
        book.synopsis,
      ].join(' ').toLowerCase();
      return searchableText.includes(searchQuery.toLowerCase());
    });
  }, [books, activeFilter, offlineEntries, searchQuery]);

  const leadBook = filteredBooks[0] ?? books[0];
  const secondaryBooks = filteredBooks.slice(1);
  const recommendedBooks = useMemo(() => {
    const preferredGenres = new Set(profile?.preferredGenres ?? []);
    if (preferredGenres.size === 0) return [];
    return books
      .filter((book) => preferredGenres.has(book.genre))
      .slice(0, 3);
  }, [books, profile?.preferredGenres]);

  const groupedBooks = useMemo(() => {
    const groups = new Map<string, BookGroup>();
    for (const book of filteredBooks) {
      let label = '';
      let order = 0;
      switch (groupBy) {
        case 'genre':
          label = book.genre || 'Uncategorized';
          break;
        case 'releaseDate': {
          const releaseDate = getBookReleaseDate(book);
          label = releaseDate ? `${releaseDate.getFullYear()}` : 'Date not recorded';
          order = releaseDate ? -releaseDate.getFullYear() : Number.MAX_SAFE_INTEGER;
          break;
        }
        case 'length':
          if (book.wordCount < 1000) {
            label = 'Short (under 1,000 words)';
            order = 0;
          } else if (book.wordCount < 5000) {
            label = 'Medium (1,000-4,999 words)';
            order = 1;
          } else {
            label = 'Long (5,000+ words)';
            order = 2;
          }
          break;
        case 'author':
          label = book.authorName || 'Unknown author';
          break;
        case 'rating': {
          const summary = getReviewSummary(reviewsByBook[book.bookId]);
          const roundedRating = summary ? Math.round(summary.average) : 0;
          label = roundedRating
            ? `${roundedRating} star${roundedRating === 1 ? '' : 's'}`
            : 'Not rated';
          order = roundedRating ? 5 - roundedRating : 6;
          break;
        }
        default:
          label = searchQuery ? 'Search results' : 'All books';
      }
      const existing = groups.get(label);
      if (existing) existing.books.push(book);
      else groups.set(label, { label, order, books: [book] });
    }
    return [...groups.values()]
      .sort((a, b) => a.order - b.order || a.label.localeCompare(b.label))
      .map((group) => ({
        ...group,
        books: [...group.books].sort((a, b) => a.title.localeCompare(b.title)),
      }));
  }, [filteredBooks, groupBy, reviewsByBook, searchQuery]);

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
              Start Writing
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
        <div className="space-y-4">
          <div>
            <h2 className="font-display text-2xl font-medium text-[#1C1917]">
              Curated Anthology &amp; Community Press
            </h2>
            <p className="text-sm text-[#575049] mt-1">
              Chapter 1 of every edition is open to preview before unlocking full offline &amp; audio access.
            </p>
          </div>

          <div className="flex flex-col lg:flex-row lg:items-center gap-3">
            <form
              onSubmit={(event) => {
                event.preventDefault();
                setSearchQuery(searchInput.trim());
              }}
              role="search"
              className="flex flex-1 items-center gap-2"
            >
              <label className="flex flex-1 items-center gap-2 px-3 py-2 bg-white border border-[#D6CEBE] rounded-md">
                <Search className="w-4 h-4 text-[#787066] shrink-0" />
                <input
                  type="search"
                  value={searchInput}
                  onChange={(event) => setSearchInput(event.target.value)}
                  placeholder="Search title, author, type..."
                  aria-label="Search books"
                  className="w-full bg-transparent text-sm outline-none"
                />
              </label>
              <button
                type="submit"
                className="px-4 py-2 text-xs font-medium bg-[#14532D] text-white rounded-md hover:bg-[#0F3F22] cursor-pointer"
              >
                Search
              </button>
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => {
                    setSearchInput('');
                    setSearchQuery('');
                  }}
                  className="px-2 py-2 text-xs text-[#575049] underline cursor-pointer"
                >
                  Clear
                </button>
              )}
            </form>

            <label className="flex items-center gap-2 text-xs text-[#575049] whitespace-nowrap">
              <span>Group by</span>
              <select
                value={groupBy}
                onChange={(event) => setGroupBy(event.target.value as GroupOption)}
                className="px-3 py-2 bg-white border border-[#D6CEBE] rounded-md text-sm"
              >
                <option value="none">No grouping</option>
                <option value="genre">Type</option>
                <option value="releaseDate">Release date</option>
                <option value="length">Length</option>
                <option value="author">Author</option>
                <option value="rating">Rating</option>
              </select>
            </label>
          </div>

          <div className="flex flex-wrap items-center gap-1 p-1 bg-[#F3EFE6] border border-[#E2DACB] rounded-md w-fit max-w-full">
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

        {recommendedBooks.length > 0 && activeFilter === 'all' && !searchQuery && (
          <section aria-label="Recommended books" className="space-y-4">
            <div>
              <h3 className="font-display text-xl font-medium text-[#1C1917]">Picked for you</h3>
              <p className="text-sm text-[#575049] mt-1">Based on your preferred book types in Account settings.</p>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
              {recommendedBooks.map((book) => (
                <BookGridCard
                  key={book.bookId}
                  book={book}
                  unlock={unlocks[book.bookId]}
                  isOffline={Boolean(offlineEntries[book.bookId])}
                  reviewSummary={getReviewSummary(reviewsByBook[book.bookId])}
                  onOpenBook={onOpenBook}
                  onReviewBook={openReviews}
                />
              ))}
            </div>
          </section>
        )}

        {filteredBooks.length === 0 ? (
          <div className="border border-[#E2DACB] bg-white p-10 text-center space-y-3">
            <HardDriveDownload className="w-6 h-6 text-[#787066] mx-auto" />
            <p className="font-display text-lg text-[#1C1917]">
              {searchQuery ? 'No books match your search' : 'No editions in this shelf yet'}
            </p>
            <p className="text-sm text-[#575049] max-w-md mx-auto">
              {searchQuery
                ? 'Try another title, author, or type, or clear your search.'
                : 'Unlock an edition for reading or audio and save it for offline access, or switch back to All Editions.'}
            </p>
            <button
              type="button"
              onClick={() => {
                setActiveFilter('all');
                setSearchInput('');
                setSearchQuery('');
              }}
              className="px-4 py-2 text-xs font-medium bg-[#14532D] text-white rounded-md cursor-pointer"
            >
              Show All Books
            </button>
          </div>
        ) : (
          <div className="space-y-10">
            {groupBy === 'rating' && ratingGroupsLoading && (
              <p role="status" className="text-sm text-[#575049]">Loading reader ratings...</p>
            )}
            {ratingGroupError && (
              <p role="alert" className="text-xs text-[#991B1B]">{ratingGroupError}</p>
            )}
            {groupBy === 'none' && !searchQuery ? (
              <>
                {leadBook && (
                  <BookLeadCard
                    book={leadBook}
                    unlock={unlocks[leadBook.bookId]}
                    isOffline={Boolean(offlineEntries[leadBook.bookId])}
                    reviewSummary={getReviewSummary(reviewsByBook[leadBook.bookId])}
                    onOpenBook={onOpenBook}
                    onReviewBook={openReviews}
                  />
                )}
                {secondaryBooks.length > 0 && (
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8 pt-2">
                    {secondaryBooks.map((book) => (
                      <BookGridCard
                        key={book.bookId}
                        book={book}
                        unlock={unlocks[book.bookId]}
                        isOffline={Boolean(offlineEntries[book.bookId])}
                        reviewSummary={getReviewSummary(reviewsByBook[book.bookId])}
                        onOpenBook={onOpenBook}
                        onReviewBook={openReviews}
                      />
                    ))}
                  </div>
                )}
              </>
            ) : (
              groupedBooks.map((group) => (
                <section key={group.label} className="space-y-4">
                  <div className="flex items-baseline justify-between gap-3 border-b border-[#E2DACB] pb-2">
                    <h3 className="font-display text-xl font-medium text-[#1C1917]">{group.label}</h3>
                    <span className="text-xs text-[#787066]">
                      {group.books.length} {group.books.length === 1 ? 'book' : 'books'}
                    </span>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
                    {group.books.map((book) => (
                  <BookGridCard
                    key={book.bookId}
                    book={book}
                    unlock={unlocks[book.bookId]}
                    isOffline={Boolean(offlineEntries[book.bookId])}
                    reviewSummary={getReviewSummary(reviewsByBook[book.bookId])}
                    onOpenBook={onOpenBook}
                    onReviewBook={openReviews}
                  />
                    ))}
                  </div>
                </section>
              ))
            )}
          </div>
        )}
      </section>
      {reviewBook && (
        <BookReviewsDialog
          key={reviewBook.bookId}
          book={reviewBook}
          reviews={reviewsByBook[reviewBook.bookId] ?? []}
          isLoading={loadingReviewsFor === reviewBook.bookId}
          error={reviewError}
          profile={profile}
          onRequireAuth={onRequireAuth}
          onSaveReview={handleSaveReview}
          onClose={() => {
            reviewRequestId.current += 1;
            setReviewBook(null);
            setLoadingReviewsFor(null);
            setReviewError(null);
          }}
        />
      )}
    </div>
  );
};

interface CardProps {
  book: Book;
  unlock?: UserUnlock;
  isOffline: boolean;
  reviewSummary?: { average: number; count: number } | null;
  onOpenBook: (book: Book, initialView: 'read' | 'audio') => void;
  onReviewBook: (book: Book) => void;
}

function RatingSummary({ summary }: { summary?: { average: number; count: number } | null }) {
  if (!summary) return null;
  return (
    <span
      className="inline-flex items-center gap-1 text-xs text-[#92400E]"
      aria-label={`${summary.average.toFixed(1)} out of 5 from ${summary.count} reviews`}
    >
      <Star className="w-3.5 h-3.5" fill="currentColor" />
      {summary.average.toFixed(1)} ({summary.count})
    </span>
  );
}

const BookLeadCard: React.FC<CardProps> = ({
  book,
  unlock,
  isOffline,
  reviewSummary,
  onOpenBook,
  onReviewBook,
}) => {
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
          <RatingSummary summary={reviewSummary} />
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

          <div className="flex flex-wrap items-center gap-3">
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
            <button
              type="button"
              onClick={() => onReviewBook(book)}
              className="px-4 py-2 text-xs font-medium border border-[#D6CEBE] bg-white text-[#1C1917] rounded-md hover:bg-[#F3EFE6] whitespace-nowrap cursor-pointer"
            >
              Rate &amp; Review
            </button>
          </div>
        </div>
      </div>
    </article>
  );
};

const BookGridCard: React.FC<CardProps> = ({
  book,
  unlock,
  isOffline,
  reviewSummary,
  onOpenBook,
  onReviewBook,
}) => {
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
          <RatingSummary summary={reviewSummary} />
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
        <button
          type="button"
          onClick={() => onReviewBook(book)}
          className="w-full px-3 py-2 text-xs font-medium border border-[#D6CEBE] bg-white text-[#1C1917] rounded-md hover:bg-[#F3EFE6] cursor-pointer"
        >
          Rate &amp; Review
        </button>
      </div>
    </article>
  );
};
