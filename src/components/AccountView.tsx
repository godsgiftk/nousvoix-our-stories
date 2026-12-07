import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { LockKeyhole, MessageSquareText, Wallet } from 'lucide-react';
import type { Book, UserProfile } from '../types/platform';
import { submitAccountFeedback } from '../lib/storeService';
import { WalletView, type WalletViewProps } from './WalletView';

export type AccountSection = 'settings' | 'wallet' | 'feedback';

interface AccountViewProps {
  section: AccountSection;
  profile: UserProfile | null;
  profileLoading: boolean;
  books: Book[];
  email: string;
  isPasswordUser: boolean;
  walletProps: WalletViewProps;
  onSelectSection: (section: AccountSection) => void;
  onSaveProfile: (displayName: string, preferredGenres: string[]) => Promise<void>;
  onSendPasswordReset: () => Promise<void>;
  onSignOut: () => Promise<void>;
  onRequireAuth: () => void;
}

const ACCOUNT_SECTIONS: { id: AccountSection; label: string }[] = [
  { id: 'settings', label: 'Profile & settings' },
  { id: 'wallet', label: 'Wallet' },
  { id: 'feedback', label: 'Feedback & support' },
];

export function AccountView({
  section,
  profile,
  profileLoading,
  books,
  email,
  isPasswordUser,
  walletProps,
  onSelectSection,
  onSaveProfile,
  onSendPasswordReset,
  onSignOut,
  onRequireAuth,
}: AccountViewProps) {
  const [displayName, setDisplayName] = useState(profile?.displayName ?? '');
  const [preferredGenres, setPreferredGenres] = useState<string[]>(profile?.preferredGenres ?? []);
  const [profileBusy, setProfileBusy] = useState(false);
  const [profileMessage, setProfileMessage] = useState<string | null>(null);
  const [feedbackCategory, setFeedbackCategory] = useState<'suggestion' | 'experience' | 'issue'>('suggestion');
  const [feedbackMessage, setFeedbackMessage] = useState('');
  const [feedbackBusy, setFeedbackBusy] = useState(false);
  const [feedbackNotice, setFeedbackNotice] = useState<string | null>(null);
  const [passwordBusy, setPasswordBusy] = useState(false);
  const [passwordNotice, setPasswordNotice] = useState<string | null>(null);
  const [signOutBusy, setSignOutBusy] = useState(false);

  const genres = useMemo(
    () => [...new Set(books.map((book) => book.genre.trim()).filter(Boolean))].sort((a, b) => a.localeCompare(b)),
    [books]
  );

  useEffect(() => {
    setDisplayName(profile?.displayName ?? '');
    setPreferredGenres(profile?.preferredGenres ?? []);
  }, [profile]);

  async function handleSaveProfile(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const name = displayName.trim();
    if (!name || name.length > 100) {
      setProfileMessage('Enter a name between 1 and 100 characters.');
      return;
    }
    setProfileBusy(true);
    setProfileMessage(null);
    try {
      await onSaveProfile(name, preferredGenres);
      setProfileMessage('Your profile and reading preferences have been saved.');
    } catch (error) {
      setProfileMessage(error instanceof Error ? error.message : 'Unable to save your profile.');
    } finally {
      setProfileBusy(false);
    }
  }

  async function handleFeedbackSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!profile) return;
    const message = feedbackMessage.trim();
    if (!message) {
      setFeedbackNotice('Write a message before submitting.');
      return;
    }
    setFeedbackBusy(true);
    setFeedbackNotice(null);
    try {
      await submitAccountFeedback(profile.uid, email, feedbackCategory, message);
      setFeedbackMessage('');
      setFeedbackNotice('Thank you. Your feedback has been saved for the NousVoix team.');
    } catch (error) {
      setFeedbackNotice(error instanceof Error ? error.message : 'Unable to send your feedback.');
    } finally {
      setFeedbackBusy(false);
    }
  }

  async function handlePasswordReset() {
    setPasswordBusy(true);
    setPasswordNotice(null);
    try {
      await onSendPasswordReset();
      setPasswordNotice(`Password reset instructions were sent to ${email}.`);
    } catch (error) {
      setPasswordNotice(error instanceof Error ? error.message : 'Unable to send password reset instructions.');
    } finally {
      setPasswordBusy(false);
    }
  }

  if (!profile) {
    return (
      <main className="max-w-3xl mx-auto px-6 py-16">
        <section className="bg-white border border-[#E2DACB] p-8 text-center space-y-4">
          <h1 className="font-display text-3xl font-medium text-[#1C1917]">Your account</h1>
          <p className="text-sm text-[#575049]">
            {profileLoading
              ? 'Loading your account...'
              : 'Sign in to manage your profile, wallet, and feedback.'}
          </p>
          {!profileLoading && (
          <button
            type="button"
            onClick={onRequireAuth}
            className="px-5 py-2.5 text-sm font-medium bg-[#14532D] text-white rounded-md cursor-pointer"
          >
            Sign in
          </button>
          )}
        </section>
      </main>
    );
  }

  return (
    <main className="max-w-6xl mx-auto w-full px-6 py-10 space-y-8">
      <header className="space-y-2">
        <p className="text-xs uppercase tracking-widest text-[#92400E] font-medium">Reader account</p>
        <h1 className="font-display text-3xl font-medium text-[#1C1917]">
          Welcome, {profile.displayName}
        </h1>
        <p className="text-sm text-[#575049]">{email}</p>
      </header>

      <nav className="flex flex-wrap gap-2 border-b border-[#E2DACB] pb-3" aria-label="Account sections">
        {ACCOUNT_SECTIONS.map((item) => (
          <button
            key={item.id}
            type="button"
            aria-current={section === item.id ? 'page' : undefined}
            onClick={() => onSelectSection(item.id)}
            className={`px-4 py-2 text-sm rounded-md cursor-pointer ${
              section === item.id
                ? 'bg-[#14532D] text-white'
                : 'bg-[#F3EFE6] text-[#575049] hover:text-[#1C1917]'
            }`}
          >
            {item.label}
          </button>
        ))}
      </nav>

      {section === 'settings' && (
        <div className="grid gap-8 lg:grid-cols-[minmax(0,2fr)_minmax(260px,1fr)]">
          <form onSubmit={(event) => void handleSaveProfile(event)} className="bg-white border border-[#E2DACB] p-6 space-y-6">
            <section className="space-y-4">
              <div>
                <h2 className="font-display text-xl font-medium text-[#1C1917]">Profile information</h2>
                <p className="text-sm text-[#575049] mt-1">Choose the name shown on your reviews and reader profile.</p>
              </div>
              <label className="block space-y-1">
                <span className="text-xs font-medium text-[#575049]">Name</span>
                <input
                  value={displayName}
                  onChange={(event) => setDisplayName(event.target.value)}
                  maxLength={100}
                  required
                  className="w-full px-3 py-2 text-sm bg-white border border-[#D6CEBE] rounded-md"
                />
              </label>
            </section>

            <fieldset className="space-y-3">
              <legend className="font-display text-xl font-medium text-[#1C1917]">Preferred book types</legend>
              <p className="text-sm text-[#575049]">Choose up to 10 genres to get suggestions in the Library.</p>
              {genres.length === 0 ? (
                <p className="text-sm text-[#787066]">Book types will appear here as the catalog grows.</p>
              ) : (
                <div className="grid gap-2 sm:grid-cols-2">
                  {genres.map((genre) => {
                    const checked = preferredGenres.includes(genre);
                    return (
                      <label key={genre} className="flex items-center gap-2 text-sm text-[#1C1917]">
                        <input
                          type="checkbox"
                          checked={checked}
                          disabled={!checked && preferredGenres.length >= 10}
                          onChange={(event) => {
                            setPreferredGenres((current) => event.target.checked
                              ? [...current, genre]
                              : current.filter((value) => value !== genre));
                          }}
                        />
                        {genre}
                      </label>
                    );
                  })}
                </div>
              )}
            </fieldset>

            {profileMessage && <p role="status" className="text-sm text-[#575049]">{profileMessage}</p>}
            <button
              type="submit"
              disabled={profileBusy}
              className="px-5 py-2.5 text-sm font-medium bg-[#14532D] text-white rounded-md disabled:opacity-60 cursor-pointer"
            >
              {profileBusy ? 'Saving...' : 'Save profile'}
            </button>
          </form>

          <aside className="space-y-6">
            <section className="bg-white border border-[#E2DACB] p-6 space-y-3">
              <div className="flex items-center gap-2">
                <LockKeyhole className="w-4 h-4 text-[#92400E]" />
                <h2 className="font-display text-xl font-medium text-[#1C1917]">Password</h2>
              </div>
              {isPasswordUser ? (
                <>
                  <p className="text-sm text-[#575049]">We’ll email you a secure link to change your password.</p>
                  <button
                    type="button"
                    onClick={() => void handlePasswordReset()}
                    disabled={passwordBusy || !email}
                    className="px-4 py-2 text-sm font-medium border border-[#D6CEBE] rounded-md disabled:opacity-60 cursor-pointer"
                  >
                    {passwordBusy ? 'Sending...' : 'Send password reset link'}
                  </button>
                </>
              ) : (
                <p className="text-sm text-[#575049]">
                  This account uses Google sign-in. Manage its password in your{' '}
                  <a
                    href="https://myaccount.google.com/security"
                    target="_blank"
                    rel="noreferrer"
                    className="text-[#14532D] underline underline-offset-2"
                  >
                    Google Account security settings
                  </a>.
                </p>
              )}
              {passwordNotice && <p role="status" className="text-xs text-[#575049]">{passwordNotice}</p>}
            </section>

            <section className="bg-white border border-[#E2DACB] p-6 space-y-3">
              <h2 className="font-display text-xl font-medium text-[#1C1917]">Sign out</h2>
              <p className="text-sm text-[#575049]">You can sign in again at any time to access your books and wallet.</p>
              <button
                type="button"
                onClick={() => {
                  setSignOutBusy(true);
                  void onSignOut().finally(() => setSignOutBusy(false));
                }}
                disabled={signOutBusy}
                className="px-4 py-2 text-sm font-medium border border-[#D6CEBE] rounded-md disabled:opacity-60 cursor-pointer"
              >
                {signOutBusy ? 'Signing out...' : 'Sign out'}
              </button>
            </section>
          </aside>
        </div>
      )}

      {section === 'wallet' && (
        <section className="bg-white border border-[#E2DACB] p-4 sm:p-6">
          <div className="flex items-center gap-2 mb-4">
            <Wallet className="w-5 h-5 text-[#92400E]" />
            <h2 className="font-display text-xl font-medium text-[#1C1917]">Your wallet</h2>
          </div>
          <WalletView {...walletProps} />
        </section>
      )}

      {section === 'feedback' && (
        <section className="max-w-3xl bg-white border border-[#E2DACB] p-6 sm:p-8 space-y-5">
          <div className="flex items-center gap-2">
            <MessageSquareText className="w-5 h-5 text-[#92400E]" />
            <h2 className="font-display text-xl font-medium text-[#1C1917]">Share feedback with us</h2>
          </div>
          <p className="text-sm text-[#575049]">
            Tell us what you’d like added, how your experience has been, or report a problem. Your message is saved for the NousVoix team.
          </p>
          <form onSubmit={(event) => void handleFeedbackSubmit(event)} className="space-y-4">
            <label className="block space-y-1">
              <span className="text-xs font-medium text-[#575049]">What is this about?</span>
              <select
                value={feedbackCategory}
                onChange={(event) => setFeedbackCategory(event.target.value as typeof feedbackCategory)}
                className="w-full px-3 py-2 text-sm bg-white border border-[#D6CEBE] rounded-md"
              >
                <option value="suggestion">Feature suggestion</option>
                <option value="experience">My experience</option>
                <option value="issue">Report an issue</option>
              </select>
            </label>
            <label className="block space-y-1">
              <span className="text-xs font-medium text-[#575049]">Your message</span>
              <textarea
                value={feedbackMessage}
                onChange={(event) => setFeedbackMessage(event.target.value)}
                maxLength={2000}
                rows={6}
                required
                placeholder="Share details that will help us understand your feedback..."
                className="w-full resize-y px-3 py-2 text-sm bg-white border border-[#D6CEBE] rounded-md"
              />
            </label>
            {feedbackNotice && <p role="status" className="text-sm text-[#575049]">{feedbackNotice}</p>}
            <button
              type="submit"
              disabled={feedbackBusy}
              className="px-5 py-2.5 text-sm font-medium bg-[#14532D] text-white rounded-md disabled:opacity-60 cursor-pointer"
            >
              {feedbackBusy ? 'Sending...' : 'Send feedback'}
            </button>
          </form>
        </section>
      )}
    </main>
  );
}
