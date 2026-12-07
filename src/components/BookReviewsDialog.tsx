import { useEffect, useState, type FormEvent } from 'react';
import { Star, X } from 'lucide-react';
import type { Book, BookReview, UserProfile } from '../types/platform';

interface BookReviewsDialogProps {
  book: Book;
  reviews: BookReview[];
  isLoading: boolean;
  error: string | null;
  profile: UserProfile | null;
  onRequireAuth: () => void;
  onSaveReview: (rating: number, reviewText: string) => Promise<void>;
  onClose: () => void;
}

function toDate(value: unknown): Date | null {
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

export function BookReviewsDialog({
  book,
  reviews,
  isLoading,
  error,
  profile,
  onRequireAuth,
  onSaveReview,
  onClose,
}: BookReviewsDialogProps) {
  const ownReview = reviews.find((review) => review.uid === profile?.uid);
  const [rating, setRating] = useState(ownReview?.rating ?? 0);
  const [reviewText, setReviewText] = useState(ownReview?.reviewText ?? '');
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    setRating(ownReview?.rating ?? 0);
    setReviewText(ownReview?.reviewText ?? '');
    setSaved(false);
  }, [ownReview?.rating, ownReview?.reviewText]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!profile) {
      onRequireAuth();
      return;
    }
    if (!rating) {
      setFormError('Choose a star rating before saving.');
      return;
    }
    setSaving(true);
    setFormError(null);
    try {
      await onSaveReview(rating, reviewText);
      setSaved(true);
    } catch (saveError) {
      setFormError(saveError instanceof Error ? saveError.message : 'Unable to save your review.');
    } finally {
      setSaving(false);
    }
  }

  const average = reviews.length
    ? reviews.reduce((sum, review) => sum + review.rating, 0) / reviews.length
    : null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <button
        type="button"
        aria-label="Close book reviews"
        onClick={onClose}
        className="absolute inset-0 cursor-default"
      />
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="book-reviews-title"
        className="relative z-10 w-full max-w-2xl max-h-[90vh] overflow-y-auto bg-[#FBF9F5] border border-[#D6CEBE] shadow-xl"
      >
        <header className="sticky top-0 z-10 flex items-start justify-between gap-4 bg-[#FBF9F5] border-b border-[#E2DACB] p-5">
          <div>
            <p className="text-xs uppercase tracking-widest text-[#92400E] font-medium">
              Reader reviews
            </p>
            <h2 id="book-reviews-title" className="font-display text-2xl font-medium text-[#1C1917] mt-1">
              {book.title}
            </h2>
            <p className="text-xs text-[#575049] mt-1">
              {average === null ? 'No ratings yet' : `${average.toFixed(1)} out of 5`}
              {' · '}
              {reviews.length} {reviews.length === 1 ? 'review' : 'reviews'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="p-2 text-[#575049] hover:text-[#1C1917] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </header>

        <div className="p-5 space-y-6">
          <form onSubmit={(event) => void handleSubmit(event)} className="space-y-3">
            <h3 className="font-display text-lg font-medium text-[#1C1917]">
              {ownReview ? 'Update your review' : 'Rate this book'}
            </h3>
            {!profile ? (
              <button
                type="button"
                onClick={onRequireAuth}
                className="px-4 py-2 text-xs font-medium bg-[#14532D] text-white rounded-md cursor-pointer"
              >
                Sign in to review
              </button>
            ) : (
              <>
                <div className="flex items-center gap-1" role="group" aria-label="Book rating">
                  {[1, 2, 3, 4, 5].map((value) => (
                    <button
                      key={value}
                      type="button"
                      aria-label={`${value} star${value === 1 ? '' : 's'}`}
                      aria-pressed={rating === value}
                      onClick={() => {
                        setRating(value);
                        setFormError(null);
                      }}
                      className="p-1 text-[#92400E] cursor-pointer"
                    >
                      <Star
                        className="w-6 h-6"
                        fill={value <= rating ? 'currentColor' : 'none'}
                      />
                    </button>
                  ))}
                </div>
                <label className="block space-y-1">
                  <span className="text-xs font-medium text-[#575049]">Review (optional)</span>
                  <textarea
                    value={reviewText}
                    onChange={(event) => setReviewText(event.target.value)}
                    maxLength={1000}
                    rows={3}
                    placeholder="What did you think of this book?"
                    className="w-full resize-y px-3 py-2 text-sm bg-white border border-[#D6CEBE] rounded-md"
                  />
                </label>
                {(formError || error) && (
                  <p role="alert" className="text-xs text-[#991B1B]">
                    {formError ?? error}
                  </p>
                )}
                {saved && <p className="text-xs text-[#14532D]">Your review has been saved.</p>}
                <button
                  type="submit"
                  disabled={saving || isLoading}
                  className="px-4 py-2 text-xs font-medium bg-[#14532D] text-white rounded-md disabled:opacity-60 cursor-pointer"
                >
                  {saving ? 'Saving...' : ownReview ? 'Update review' : 'Submit review'}
                </button>
              </>
            )}
          </form>

          <section aria-label="Published reviews" className="space-y-3">
            <h3 className="font-display text-lg font-medium text-[#1C1917] border-b border-[#E2DACB] pb-2">
              Reviews
            </h3>
            {isLoading ? (
              <p className="text-sm text-[#575049]">Loading reviews...</p>
            ) : reviews.length === 0 ? (
              <p className="text-sm text-[#575049]">Be the first to rate this book.</p>
            ) : (
              <ul className="divide-y divide-[#E2DACB]">
                {reviews.map((review) => (
                  <li key={review.uid} className="py-3 space-y-1">
                    <div className="flex items-center justify-between gap-3">
                      <p className="text-sm font-medium text-[#1C1917]">{review.displayName}</p>
                      <span className="text-xs text-[#787066]">
                        {toDate(review.updatedAt)?.toLocaleDateString() ?? ''}
                      </span>
                    </div>
                    <p className="text-sm text-[#92400E]" aria-label={`${review.rating} out of 5 stars`}>
                      {'★'.repeat(review.rating)}{'☆'.repeat(5 - review.rating)}
                    </p>
                    <p className="text-sm text-[#575049] whitespace-pre-wrap">
                      {review.reviewText || 'Rating only'}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </section>
    </div>
  );
}
