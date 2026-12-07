import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  onAuthStateChanged,
  sendPasswordResetEmail,
  signInWithPopup,
  signOut,
  updateProfile,
  type User,
} from 'firebase/auth';
import { auth, googleProvider } from './lib/firebase';
import { CURATED_BOOKS } from './data/curatedCatalog';
import {
  ensureUserProfile,
  loadPublishedBooks,
  loadSentVouchers,
  loadUserTransactions,
  loadUserUnlocks,
  loadWriterEarnings,
  saveBookReview,
  updateAccountProfile,
  unlockBookAccess,
} from './lib/storeService';
import { listOfflineEntries } from './lib/offlineVault';
import type {
  AccessMode,
  Book,
  CreatorEarning,
  OfflineVaultEntry,
  TokenTransaction,
  TokenVoucher,
  UserPrivateInfo,
  UserProfile,
  UserUnlock,
} from './types/platform';
import { ErrorBoundary } from './components/ErrorBoundary';
import { TopBar, type ActiveTab } from './components/TopBar';
import { AccountView, type AccountSection } from './components/AccountView';
import { LibraryView } from './components/LibraryView';
import { ReaderAudioView } from './components/ReaderAudioView';
import { WriterStudioView } from './components/WriterStudioView';

interface AppRoute {
  tab: ActiveTab;
  bookId: string | null;
  mode: AccessMode;
  accountSection: AccountSection;
}

function readRoute(hash: string): AppRoute {
  const [page, bookId, section] = hash.replace(/^#\/?/, '').split('/');
  if (page === 'wallet') {
    return { tab: 'account', bookId: null, mode: 'read', accountSection: 'wallet' };
  }
  if (page === 'account') {
    const accountSection: AccountSection =
      section === 'wallet' || section === 'feedback' ? section : 'settings';
    return { tab: 'account', bookId: null, mode: 'read', accountSection };
  }
  if (page === 'studio') {
    return { tab: 'studio', bookId: null, mode: 'read', accountSection: 'settings' };
  }
  if (page === 'audio') {
    return { tab: 'audio', bookId: bookId || null, mode: 'audio', accountSection: 'settings' };
  }
  if (page === 'read') {
    return { tab: 'library', bookId: bookId || null, mode: 'read', accountSection: 'settings' };
  }
  return { tab: 'library', bookId: null, mode: 'read', accountSection: 'settings' };
}

function routeHash(route: AppRoute): string {
  if (route.tab === 'account') {
    return route.accountSection === 'settings' ? '#/account' : `#/account/${route.accountSection}`;
  }
  if (route.tab === 'audio') return `#/audio${route.bookId ? `/${route.bookId}` : ''}`;
  if (route.tab === 'library' && route.bookId) return `#/read/${route.bookId}`;
  return `#/${route.tab}`;
}

function MainApp() {
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [authBusy, setAuthBusy] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [profileLoading, setProfileLoading] = useState(false);

  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [privateInfo, setPrivateInfo] = useState<UserPrivateInfo | null>(null);
  const [unlocks, setUnlocks] = useState<Record<string, UserUnlock>>({});
  const [transactions, setTransactions] = useState<TokenTransaction[]>([]);
  const [earnings, setEarnings] = useState<CreatorEarning[]>([]);
  const [sentVouchers, setSentVouchers] = useState<TokenVoucher[]>([]);
  const [offlineEntries, setOfflineEntries] = useState<Record<string, OfflineVaultEntry>>({});

  const [communityBooks, setCommunityBooks] = useState<Book[]>([]);
  const initialRoute = readRoute(window.location.hash);
  const [activeTab, setActiveTab] = useState<ActiveTab>(initialRoute.tab);
  const [readingBookId, setReadingBookId] = useState<string | null>(initialRoute.bookId);
  const [readerMode, setReaderMode] = useState<AccessMode>(initialRoute.mode);
  const [accountSection, setAccountSection] = useState<AccountSection>(initialRoute.accountSection);

  const allBooks = useMemo(() => {
    const seen = new Set<string>();
    const combined: Book[] = [];
    for (const b of [...communityBooks, ...CURATED_BOOKS]) {
      if (!seen.has(b.bookId)) {
        seen.add(b.bookId);
        combined.push(b);
      }
    }
    return combined;
  }, [communityBooks]);

  const readingBook = useMemo(
    () => allBooks.find((book) => book.bookId === readingBookId) ?? null,
    [allBooks, readingBookId]
  );

  useEffect(() => {
    if (!window.location.hash) {
      window.history.replaceState(null, '', '#/library');
    }
    const syncRoute = () => {
      const route = readRoute(window.location.hash);
      setActiveTab(route.tab);
      setReadingBookId(route.bookId);
      setReaderMode(route.mode);
      setAccountSection(route.accountSection);
    };
    window.addEventListener('hashchange', syncRoute);
    return () => window.removeEventListener('hashchange', syncRoute);
  }, []);

  const refreshCatalog = useCallback(async () => {
    try {
      const published = await loadPublishedBooks();
      setCommunityBooks(published);
    } catch {
      // Non-fatal on initial load before sign-in
    }
  }, []);

  const refreshOfflineVault = useCallback(async (uid: string | undefined) => {
    if (!uid) {
      setOfflineEntries({});
      return;
    }
    try {
      const entries = await listOfflineEntries(uid);
      const map: Record<string, OfflineVaultEntry> = {};
      entries.forEach((entry) => {
        map[entry.bookId] = entry;
      });
      setOfflineEntries(map);
    } catch {
      setOfflineEntries({});
    }
  }, []);

  const hydrateUserData = useCallback(
    async (user: User) => {
      const { profile: p, privateInfo: priv } = await ensureUserProfile(user);
      setProfile(p);
      setPrivateInfo(priv);
      const [uMap, txList, earnList, voucherList] = await Promise.all([
        loadUserUnlocks(user.uid),
        loadUserTransactions(user.uid),
        loadWriterEarnings(user.uid),
        loadSentVouchers(user.uid),
      ]);
      setUnlocks(uMap);
      setTransactions(txList);
      setEarnings(earnList);
      setSentVouchers(voucherList);
      await refreshOfflineVault(user.uid);
    },
    [refreshOfflineVault]
  );

  useEffect(() => {
    void refreshCatalog();
    const unsub = onAuthStateChanged(auth, (user) => {
      setFirebaseUser(user);
      setAuthReady(true);
      if (user) {
        setProfileLoading(true);
        void hydrateUserData(user)
          .catch((err) => {
            setAuthError(err instanceof Error ? err.message : 'Unable to sync account.');
          })
          .finally(() => setProfileLoading(false));
      } else {
        setProfileLoading(false);
        setProfile(null);
        setPrivateInfo(null);
        setUnlocks({});
        setTransactions([]);
        setEarnings([]);
        setSentVouchers([]);
        setOfflineEntries({});
      }
    });
    return unsub;
  }, [hydrateUserData, refreshCatalog]);

  async function handleSignIn() {
    setAuthBusy(true);
    setAuthError(null);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      setAuthError(
        err instanceof Error ? err.message : 'Google Sign-In could not be completed.'
      );
    } finally {
      setAuthBusy(false);
    }
  }

  async function handleSignOut() {
    setAuthBusy(true);
    setAuthError(null);
    try {
      await signOut(auth);
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Unable to sign out.');
    } finally {
      setAuthBusy(false);
    }
  }

  async function handleSaveAccountProfile(displayName: string, preferredGenres: string[]) {
    if (!firebaseUser) throw new Error('Sign in to update your account.');
    await updateAccountProfile(firebaseUser.uid, displayName, preferredGenres);
    await updateProfile(firebaseUser, { displayName });
    await hydrateUserData(firebaseUser);
  }

  async function handleSendPasswordReset() {
    if (!firebaseUser?.email) throw new Error('This account does not have an email address.');
    await sendPasswordResetEmail(auth, firebaseUser.email);
  }

  function navigateToRoute(route: AppRoute) {
    setActiveTab(route.tab);
    setReadingBookId(route.bookId);
    setReaderMode(route.mode);
    setAccountSection(route.accountSection);
    const nextHash = routeHash(route);
    if (window.location.hash !== nextHash) {
      window.location.hash = nextHash;
    }
  }

  function handleSelectTab(tab: ActiveTab) {
    const bookId = tab === 'audio'
      ? readingBookId ?? allBooks[0]?.bookId ?? CURATED_BOOKS[0]?.bookId ?? null
      : null;
    navigateToRoute({
      tab,
      bookId,
      mode: tab === 'audio' ? 'audio' : 'read',
      accountSection: 'settings',
    });
  }

  function handleSelectAccountSection(section: AccountSection) {
    navigateToRoute({
      tab: 'account',
      bookId: null,
      mode: 'read',
      accountSection: section,
    });
  }

  function handleOpenBook(book: Book, mode: AccessMode) {
    navigateToRoute({
      tab: mode === 'audio' ? 'audio' : 'library',
      bookId: book.bookId,
      mode,
      accountSection: 'settings',
    });
  }

  async function handleSaveBookReview(book: Book, rating: number, reviewText: string) {
    if (!firebaseUser) throw new Error('Sign in to leave a review.');
    await saveBookReview(
      book.bookId,
      firebaseUser.uid,
      profile?.displayName || firebaseUser.displayName || 'NousVoix Reader',
      rating,
      reviewText
    );
  }

  async function handleUnlockBook(book: Book, mode: AccessMode) {
    if (!firebaseUser) {
      await handleSignIn();
      return;
    }
    await unlockBookAccess(firebaseUser.uid, book, mode);
    await hydrateUserData(firebaseUser);
  }

  const activeBookForReader = readingBook ?? allBooks[0] ?? CURATED_BOOKS[0];
  const showingReaderWorkspace =
    activeTab === 'audio' || (activeTab === 'library' && readingBook !== null);

  return (
    <div className="min-h-screen flex flex-col bg-[#FBF9F5] text-[#1C1917]">
      <TopBar
        activeTab={activeTab}
        onSelectTab={handleSelectTab}
        isSignedIn={Boolean(firebaseUser)}
        onSignIn={() => void handleSignIn()}
        authBusy={authBusy || !authReady}
      />

      {authError && (
        <div className="max-w-6xl mx-auto w-full px-6 pt-4">
          <div className="p-3 bg-[#FEF2F2] border border-[#FECACA] text-xs text-[#991B1B] flex items-center justify-between gap-4">
            <span>{authError}</span>
            <button
              type="button"
              onClick={() => setAuthError(null)}
              className="underline cursor-pointer"
            >
              Dismiss
            </button>
          </div>
        </div>
      )}

      <main className="flex-1">
        {showingReaderWorkspace ? (
          <ReaderAudioView
            books={allBooks}
            selectedBook={activeBookForReader}
            initialMode={readerMode}
            profile={profile}
            unlocks={unlocks}
            offlineEntries={offlineEntries}
            onSelectBook={(book) => navigateToRoute({
              tab: activeTab,
              bookId: book.bookId,
              mode: readerMode,
              accountSection: 'settings',
            })}
            onBackToLibrary={() => navigateToRoute({
              tab: 'library',
              bookId: null,
              mode: 'read',
              accountSection: 'settings',
            })}
            onUnlockBook={handleUnlockBook}
            onOfflineUpdated={() => refreshOfflineVault(firebaseUser?.uid)}
            onRequireAuth={() => void handleSignIn()}
          />
        ) : activeTab === 'studio' ? (
          <WriterStudioView
            profile={profile}
            earnings={earnings}
            onRequireAuth={() => void handleSignIn()}
            onProfileUpdated={async () => {
              if (firebaseUser) await hydrateUserData(firebaseUser);
            }}
            onBookPublished={async (newBook) => {
              setCommunityBooks((prev) => [newBook, ...prev]);
              if (firebaseUser) await hydrateUserData(firebaseUser);
            }}
            onEarningsClaimed={async () => {
              if (firebaseUser) await hydrateUserData(firebaseUser);
            }}
          />
        ) : activeTab === 'account' ? (
          <AccountView
            section={accountSection}
            profile={profile}
            profileLoading={profileLoading}
            books={allBooks}
            email={firebaseUser?.email ?? ''}
            isPasswordUser={Boolean(firebaseUser?.providerData.some((provider) => provider.providerId === 'password'))}
            onSelectSection={handleSelectAccountSection}
            onSaveProfile={handleSaveAccountProfile}
            onSendPasswordReset={handleSendPasswordReset}
            onSignOut={handleSignOut}
            onRequireAuth={() => void handleSignIn()}
            walletProps={{
              profile,
              privateInfo,
              transactions,
              sentVouchers,
              offlineEntries,
              onRequireAuth: () => void handleSignIn(),
              onWalletUpdated: async () => {
                if (firebaseUser) await hydrateUserData(firebaseUser);
              },
              onOfflineUpdated: () => refreshOfflineVault(firebaseUser?.uid),
            }}
          />
        ) : (
          <LibraryView
            books={allBooks}
            profile={profile}
            unlocks={unlocks}
            offlineEntries={offlineEntries}
            onOpenBook={handleOpenBook}
            onRequireAuth={() => void handleSignIn()}
            onSaveReview={handleSaveBookReview}
            onGoToStudio={() => handleSelectTab('studio')}
            onGoToWallet={() => handleSelectAccountSection('wallet')}
          />
        )}
      </main>

      <footer className="border-t border-[#E2DACB] bg-[#F3EFE6] mt-16">
        <div className="max-w-6xl mx-auto px-6 py-8 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 text-xs text-[#575049]">
          <div>
            <span className="font-display text-sm font-medium text-[#1C1917]">
              NousVoix, Our Stories
            </span>
            <span className="mx-2" aria-hidden="true">
              ·
            </span>
            <span>Cameroonian Digital Literature, CamPE Localization &amp; Audio</span>
          </div>
          <div className="flex items-center gap-5">
            <button
              type="button"
              onClick={() => handleSelectTab('library')}
              className="hover:text-[#1C1917] cursor-pointer"
            >
              Library
            </button>
            <button
              type="button"
              onClick={() => handleSelectTab('studio')}
              className="hover:text-[#1C1917] cursor-pointer"
            >
              Write
            </button>
            {firebaseUser && (
              <button
                type="button"
                onClick={() => handleSelectTab('account')}
                className="hover:text-[#1C1917] cursor-pointer"
              >
                Account
              </button>
            )}
          </div>
        </div>
      </footer>
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <MainApp />
    </ErrorBoundary>
  );
}
