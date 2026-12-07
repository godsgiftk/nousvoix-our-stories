import {
  addDoc,
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import type { User } from 'firebase/auth';
import { db, handleFirestoreError, OperationType } from './firebase';
import type {
  AccessMode,
  AdaptationResult,
  Book,
  BookChapter,
  BookReview,
  CreatorEarning,
  MomoProvider,
  TokenTransaction,
  TokenVoucher,
  UserPrivateInfo,
  UserProfile,
  UserRole,
  UserUnlock,
} from '../types/platform';
import { CURATED_COVERS } from '../data/curatedCatalog';

export function getCurrentPeriodYYYYMM(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  return `${y}-${m}`;
}

export function roundTokens(val: number): number {
  return Math.max(0, Math.round(val * 100) / 100);
}

export async function ensureUserProfile(firebaseUser: User): Promise<{
  profile: UserProfile;
  privateInfo: UserPrivateInfo;
}> {
  const uid = firebaseUser.uid;
  const userRef = doc(db, 'users', uid);
  const privateRef = doc(db, 'users', uid, 'private', 'info');
  const currentPeriod = getCurrentPeriodYYYYMM();

  let profileSnap;
  try {
    profileSnap = await getDoc(userRef);
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, `users/${uid}`);
  }

  if (!profileSnap.exists()) {
    const displayName = (firebaseUser.displayName || 'NousVoix Reader').slice(0, 100);
    const email = (firebaseUser.email || '').slice(0, 180);

    const newProfile: UserProfile = {
      uid,
      displayName,
      preferredGenres: [],
      role: 'reader',
      writerPenName: displayName,
      writerBio: '',
      writerCity: 'Buea',
      tokenBalance: 5,
      monthlyFreeClaimedPeriod: currentPeriod,
    };

    const newPrivate: UserPrivateInfo = {
      uid,
      email,
      momoProvider: 'none',
      momoPhone: '',
    };

    const txRef = doc(collection(db, 'users', uid, 'transactions'));

    try {
      const batch = writeBatch(db);
      batch.set(userRef, {
        ...newProfile,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      batch.set(privateRef, {
        ...newPrivate,
        updatedAt: serverTimestamp(),
      });
      batch.set(txRef, {
        uid,
        txType: 'monthly_free',
        amount: 5,
        description: `Welcome monthly allowance (${currentPeriod})`,
        reference: `FREE-${currentPeriod}`,
        createdAt: serverTimestamp(),
      });
      await batch.commit();
      return { profile: newProfile, privateInfo: newPrivate };
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `users/${uid}`);
    }
  }

  let privateSnap;
  try {
    privateSnap = await getDoc(privateRef);
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, `users/${uid}/private/info`);
  }

  const profile = profileSnap.data() as UserProfile;
  const privateInfo = privateSnap.exists()
    ? (privateSnap.data() as UserPrivateInfo)
    : {
        uid,
        email: (firebaseUser.email || '').slice(0, 180),
        momoProvider: 'none' as MomoProvider,
        momoPhone: '',
      };

  return { profile, privateInfo };
}

export async function updateAccountProfile(
  uid: string,
  displayName: string,
  preferredGenres: string[]
): Promise<void> {
  try {
    await updateDoc(doc(db, 'users', uid), {
      displayName: displayName.trim().slice(0, 100),
      preferredGenres: [...new Set(preferredGenres.map((genre) => genre.trim()).filter(Boolean))].slice(0, 10),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `users/${uid}`);
  }
}

export async function submitAccountFeedback(
  uid: string,
  contactEmail: string,
  category: 'suggestion' | 'experience' | 'issue',
  message: string
): Promise<void> {
  try {
    await addDoc(collection(db, 'userFeedback', uid, 'submissions'), {
      uid,
      contactEmail: contactEmail.trim().slice(0, 180),
      category,
      message: message.trim().slice(0, 2000),
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `userFeedback/${uid}/submissions`);
  }
}

export async function claimMonthlyFreeTokens(uid: string): Promise<number> {
  const currentPeriod = getCurrentPeriodYYYYMM();
  const userRef = doc(db, 'users', uid);
  const txRef = doc(collection(db, 'users', uid, 'transactions'));

  try {
    let nextBalance = 0;
    await runTransaction(db, async (tx) => {
      const snap = await tx.get(userRef);
      if (!snap.exists()) throw new Error('User profile not found.');
      const data = snap.data() as UserProfile;
      if (data.monthlyFreeClaimedPeriod === currentPeriod) {
        throw new Error(`Monthly 5 free tokens already claimed for ${currentPeriod}.`);
      }
      nextBalance = roundTokens((data.tokenBalance ?? 0) + 5);
      tx.update(userRef, {
        tokenBalance: nextBalance,
        monthlyFreeClaimedPeriod: currentPeriod,
        updatedAt: serverTimestamp(),
      });
      tx.set(txRef, {
        uid,
        txType: 'monthly_free',
        amount: 5,
        description: `Monthly free reader allowance (${currentPeriod})`,
        reference: `FREE-${currentPeriod}`,
        createdAt: serverTimestamp(),
      });
    });
    return nextBalance;
  } catch (error) {
    if (error instanceof Error && error.message.includes('already claimed')) {
      throw error;
    }
    handleFirestoreError(error, OperationType.UPDATE, `users/${uid}`);
  }
}

export async function updateRoleAndWriterProfile(
  uid: string,
  updates: {
    role: UserRole;
    displayName: string;
    writerPenName: string;
    writerBio: string;
    writerCity: string;
  }
): Promise<void> {
  const userRef = doc(db, 'users', uid);
  try {
    const batch = writeBatch(db);
    batch.update(userRef, {
      role: updates.role,
      displayName: updates.displayName.trim().slice(0, 100) || 'NousVoix Member',
      writerPenName: updates.writerPenName.trim().slice(0, 100),
      writerBio: updates.writerBio.trim().slice(0, 500),
      writerCity: updates.writerCity.trim().slice(0, 80),
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `users/${uid}`);
  }
}

export async function topUpTokensWithMobileMoney(
  uid: string,
  provider: Exclude<MomoProvider, 'none'>,
  phone: string,
  tokenAmount: number,
  xafCost: number,
  email: string
): Promise<number> {
  const userRef = doc(db, 'users', uid);
  const privateRef = doc(db, 'users', uid, 'private', 'info');
  const txRef = doc(collection(db, 'users', uid, 'transactions'));
  const providerLabel = provider === 'mtn_momo' ? 'MTN Mobile Money' : 'Orange Money';
  const refCode = `${provider === 'mtn_momo' ? 'MOMO' : 'OM'}-${Date.now().toString(36).toUpperCase()}`;

  try {
    let nextBalance = 0;
    await runTransaction(db, async (tx) => {
      const userSnap = await tx.get(userRef);
      if (!userSnap.exists()) throw new Error('User wallet not found.');
      const privateSnap = await tx.get(privateRef);
      const currentBal = (userSnap.data() as UserProfile).tokenBalance ?? 0;
      nextBalance = roundTokens(currentBal + tokenAmount);

      tx.update(userRef, {
        tokenBalance: nextBalance,
        updatedAt: serverTimestamp(),
      });

      if (privateSnap.exists()) {
        tx.update(privateRef, {
          email: email.slice(0, 180),
          momoProvider: provider,
          momoPhone: phone.slice(0, 20),
          updatedAt: serverTimestamp(),
        });
      } else {
        tx.set(privateRef, {
          uid,
          email: email.slice(0, 180),
          momoProvider: provider,
          momoPhone: phone.slice(0, 20),
          updatedAt: serverTimestamp(),
        });
      }

      tx.set(txRef, {
        uid,
        txType: provider,
        amount: tokenAmount,
        description: `${providerLabel} top-up (${xafCost.toLocaleString()} XAF)`,
        reference: refCode,
        createdAt: serverTimestamp(),
      });
    });
    return nextBalance;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `users/${uid}`);
  }
}

export async function unlockBookAccess(
  uid: string,
  book: Book,
  mode: AccessMode
): Promise<number> {
  const cost = mode === 'audio' ? book.audioTokenCost : book.readTokenCost;
  const userRef = doc(db, 'users', uid);
  const unlockRef = doc(db, 'users', uid, 'unlocks', book.bookId);
  const txRef = doc(collection(db, 'users', uid, 'transactions'));
  const earningRef = doc(collection(db, 'creatorEarnings'));
  const creatorShare = roundTokens(cost * 0.7);

  try {
    let nextBalance = 0;
    await runTransaction(db, async (tx) => {
      const userSnap = await tx.get(userRef);
      if (!userSnap.exists()) throw new Error('Please sign in first.');
      const unlockSnap = await tx.get(unlockRef);
      const currentBal = (userSnap.data() as UserProfile).tokenBalance ?? 0;

      if (currentBal < cost) {
        throw new Error(`Insufficient tokens. You need ${cost} tokens to unlock ${mode} access.`);
      }

      nextBalance = roundTokens(currentBal - cost);
      tx.update(userRef, {
        tokenBalance: nextBalance,
        updatedAt: serverTimestamp(),
      });

      if (unlockSnap.exists()) {
        const prev = unlockSnap.data() as UserUnlock;
        const upgradedMode: AccessMode = prev.accessMode === 'audio' || mode === 'audio' ? 'audio' : 'read';
        tx.update(unlockRef, {
          accessMode: upgradedMode,
          tokensSpent: roundTokens((prev.tokensSpent ?? 0) + cost),
          updatedAt: serverTimestamp(),
        });
      } else {
        tx.set(unlockRef, {
          uid,
          bookId: book.bookId,
          accessMode: mode,
          tokensSpent: cost,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }

      tx.set(txRef, {
        uid,
        txType: mode === 'audio' ? 'unlock_audio' : 'unlock_read',
        amount: -cost,
        description: `Unlocked ${mode === 'audio' ? 'Audio + Script (2x)' : 'Full E-Book'} for "${book.title.slice(0, 80)}"`,
        reference: book.bookId,
        createdAt: serverTimestamp(),
      });

      if (book.authorId && book.authorId !== uid) {
        tx.set(earningRef, {
          bookId: book.bookId,
          bookTitle: book.title.slice(0, 160),
          writerId: book.authorId,
          readerId: uid,
          accessMode: mode,
          grossTokens: cost,
          creatorShareTokens: creatorShare,
          status: 'pending',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
    });
    return nextBalance;
  } catch (error) {
    if (error instanceof Error && (error.message.includes('Insufficient tokens') || error.message.includes('sign in'))) {
      throw error;
    }
    handleFirestoreError(error, OperationType.WRITE, `users/${uid}/unlocks/${book.bookId}`);
  }
}

export async function createFriendTokenVoucher(
  uid: string,
  senderName: string,
  amount: number,
  recipientNote: string
): Promise<{ voucherId: string; nextBalance: number }> {
  const safeAmount = roundTokens(amount);
  if (safeAmount <= 0 || safeAmount > 500) {
    throw new Error('Enter a token gift amount between 0.2 and 500.');
  }

  const code = `NVX-${Math.random().toString(36).slice(2, 6).toUpperCase()}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`;
  const userRef = doc(db, 'users', uid);
  const voucherRef = doc(db, 'tokenVouchers', code);
  const txRef = doc(collection(db, 'users', uid, 'transactions'));

  try {
    let nextBalance = 0;
    await runTransaction(db, async (tx) => {
      const userSnap = await tx.get(userRef);
      if (!userSnap.exists()) throw new Error('User wallet not found.');
      const currentBal = (userSnap.data() as UserProfile).tokenBalance ?? 0;
      if (currentBal < safeAmount) {
        throw new Error('Insufficient tokens in your wallet to share this gift.');
      }

      nextBalance = roundTokens(currentBal - safeAmount);
      tx.update(userRef, {
        tokenBalance: nextBalance,
        updatedAt: serverTimestamp(),
      });

      tx.set(voucherRef, {
        voucherId: code,
        senderId: uid,
        senderName: senderName.slice(0, 100) || 'NousVoix Friend',
        recipientNote: recipientNote.trim().slice(0, 140),
        amount: safeAmount,
        status: 'active',
        claimedBy: '',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      tx.set(txRef, {
        uid,
        txType: 'gift_sent',
        amount: -safeAmount,
        description: `Shared token gift voucher ${code}`,
        reference: code,
        createdAt: serverTimestamp(),
      });
    });

    return { voucherId: code, nextBalance };
  } catch (error) {
    if (
      error instanceof Error &&
      (error.message.includes('Insufficient tokens') || error.message.includes('gift amount'))
    ) {
      throw error;
    }
    handleFirestoreError(error, OperationType.WRITE, `tokenVouchers/${code}`);
  }
}

export async function claimFriendTokenVoucher(
  uid: string,
  voucherCode: string
): Promise<{ amount: number; senderName: string; nextBalance: number }> {
  const code = voucherCode.trim().toUpperCase();
  if (!/^[a-zA-Z0-9_-]{4,64}$/.test(code)) {
    throw new Error('Invalid voucher code format.');
  }

  const userRef = doc(db, 'users', uid);
  const voucherRef = doc(db, 'tokenVouchers', code);
  const txRef = doc(collection(db, 'users', uid, 'transactions'));

  try {
    let nextBalance = 0;
    let amount = 0;
    let senderName = '';
    await runTransaction(db, async (tx) => {
      const voucherSnap = await tx.get(voucherRef);
      if (!voucherSnap.exists()) {
        throw new Error('Voucher code not found. Double-check the code with your friend.');
      }
      const voucher = voucherSnap.data() as TokenVoucher;
      if (voucher.status !== 'active') {
        throw new Error(`This voucher has already been ${voucher.status}.`);
      }

      const userSnap = await tx.get(userRef);
      if (!userSnap.exists()) throw new Error('User wallet not found.');
      const currentBal = (userSnap.data() as UserProfile).tokenBalance ?? 0;

      amount = voucher.amount;
      senderName = voucher.senderName;
      nextBalance = roundTokens(currentBal + amount);

      tx.update(voucherRef, {
        status: 'claimed',
        claimedBy: uid,
        updatedAt: serverTimestamp(),
      });

      tx.update(userRef, {
        tokenBalance: nextBalance,
        updatedAt: serverTimestamp(),
      });

      tx.set(txRef, {
        uid,
        txType: 'gift_claimed',
        amount,
        description: `Claimed gift voucher from ${senderName}`,
        reference: code,
        createdAt: serverTimestamp(),
      });
    });
    return { amount, senderName, nextBalance };
  } catch (error) {
    if (
      error instanceof Error &&
      (error.message.includes('Voucher') ||
        error.message.includes('already been') ||
        error.message.includes('Invalid voucher'))
    ) {
      throw error;
    }
    handleFirestoreError(error, OperationType.UPDATE, `tokenVouchers/${code}`);
  }
}

export async function cancelFriendTokenVoucher(uid: string, voucherCode: string): Promise<number> {
  const userRef = doc(db, 'users', uid);
  const voucherRef = doc(db, 'tokenVouchers', voucherCode);
  const txRef = doc(collection(db, 'users', uid, 'transactions'));

  try {
    let nextBalance = 0;
    await runTransaction(db, async (tx) => {
      const voucherSnap = await tx.get(voucherRef);
      if (!voucherSnap.exists()) throw new Error('Voucher not found.');
      const voucher = voucherSnap.data() as TokenVoucher;
      if (voucher.senderId !== uid || voucher.status !== 'active') {
        throw new Error('Only active vouchers you created can be cancelled.');
      }
      const userSnap = await tx.get(userRef);
      if (!userSnap.exists()) throw new Error('User wallet not found.');
      const currentBal = (userSnap.data() as UserProfile).tokenBalance ?? 0;
      nextBalance = roundTokens(currentBal + voucher.amount);

      tx.update(voucherRef, {
        status: 'cancelled',
        updatedAt: serverTimestamp(),
      });
      tx.update(userRef, {
        tokenBalance: nextBalance,
        updatedAt: serverTimestamp(),
      });
      tx.set(txRef, {
        uid,
        txType: 'gift_claimed',
        amount: voucher.amount,
        description: `Refunded cancelled voucher ${voucherCode}`,
        reference: voucherCode,
        createdAt: serverTimestamp(),
      });
    });
    return nextBalance;
  } catch (error) {
    if (error instanceof Error && error.message.includes('Only active')) {
      throw error;
    }
    handleFirestoreError(error, OperationType.UPDATE, `tokenVouchers/${voucherCode}`);
  }
}

export async function publishAdaptedBook(
  uid: string,
  authorName: string,
  input: {
    title: string;
    genre: string;
    synopsis: string;
    originalText: string;
    originalLanguage: string;
    adaptation: AdaptationResult;
    useTrialToken: boolean;
  }
): Promise<{ book: Book; nextBalance: number }> {
  const bookId = `book_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
  const chapterId = 'ch_1';
  const coverIndex = Math.floor(Math.random() * CURATED_COVERS.length);
  const coverUrl = CURATED_COVERS[coverIndex];
  const trialCost = input.useTrialToken ? 0.2 : 0; // 1 token = 5 trial chapters

  const userRef = doc(db, 'users', uid);
  const bookRef = doc(db, 'books', bookId);
  const chapterRef = doc(db, 'books', bookId, 'chapters', chapterId);
  const txRef = doc(collection(db, 'users', uid, 'transactions'));

  const bookPayload: Book = {
    bookId,
    title: input.title.trim().slice(0, 160),
    authorId: uid,
    authorName: authorName.trim().slice(0, 100) || 'Cameroonian Writer',
    genre: input.genre.trim().slice(0, 60) || 'Contemporary Fiction',
    regionalCadence: input.adaptation.metadata.regionalCadence.slice(0, 60),
    language: 'Cameroonian Pidgin English (CamPE)',
    originalLanguage: input.originalLanguage.trim().slice(0, 40) || 'English',
    synopsis: input.synopsis.trim().slice(0, 600),
    coverUrl,
    chapterCount: 1,
    wordCount: input.adaptation.metadata.wordCount,
    readTokenCost: input.adaptation.metadata.readTokenCost,
    audioTokenCost: input.adaptation.metadata.audioTokenCost,
    safetyCleared: true,
    status: 'published',
  };

  const chapterPayload: Omit<BookChapter, 'id'> = {
    bookId,
    chapterNumber: 1,
    title: input.title.trim().slice(0, 160),
    originalText: input.originalText.trim().slice(0, 15000),
    writtenAdaptation: input.adaptation.writtenAdaptation.trim().slice(0, 15000),
    actorScript: input.adaptation.actorScript.trim().slice(0, 18000),
    deliveryStyleSummary: input.adaptation.deliveryStyleSummary.trim().slice(0, 300),
    culturalNotes: input.adaptation.culturalNotes.trim().slice(0, 500),
    wordCount: input.adaptation.metadata.wordCount,
  };

  try {
    let nextBalance = 0;
    await runTransaction(db, async (tx) => {
      const userSnap = await tx.get(userRef);
      if (!userSnap.exists()) throw new Error('User profile not found.');
      const currentBal = (userSnap.data() as UserProfile).tokenBalance ?? 0;

      if (trialCost > 0 && currentBal < trialCost) {
        throw new Error('Insufficient tokens for trial publishing (0.2 tokens per chapter).');
      }

      nextBalance = roundTokens(currentBal - trialCost);
      if (trialCost > 0) {
        tx.update(userRef, {
          tokenBalance: nextBalance,
          updatedAt: serverTimestamp(),
        });
        tx.set(txRef, {
          uid,
          txType: 'trial_publish',
          amount: -trialCost,
          description: `Published trial chapter "${bookPayload.title.slice(0, 70)}"`,
          reference: bookId,
          createdAt: serverTimestamp(),
        });
      }

      tx.set(bookRef, {
        ...bookPayload,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      tx.set(chapterRef, {
        ...chapterPayload,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    });

    return {
      book: {
        ...bookPayload,
        chapters: [{ id: chapterId, ...chapterPayload }],
      },
      nextBalance,
    };
  } catch (error) {
    if (error instanceof Error && error.message.includes('Insufficient tokens')) {
      throw error;
    }
    handleFirestoreError(error, OperationType.WRITE, `books/${bookId}`);
  }
}

export async function loadPublishedBooks(): Promise<Book[]> {
  try {
    const q = query(
      collection(db, 'books'),
      where('status', '==', 'published'),
      limit(30)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as Book);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'books');
  }
}

export async function loadBookReviews(bookId: string): Promise<BookReview[]> {
  try {
    const q = query(
      collection(db, 'bookReviews', bookId, 'reviews'),
      orderBy('updatedAt', 'desc'),
      limit(100)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as BookReview);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, `bookReviews/${bookId}/reviews`);
  }
}

export async function saveBookReview(
  bookId: string,
  uid: string,
  displayName: string,
  rating: number,
  reviewText: string
): Promise<void> {
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
    throw new Error('Choose a rating from 1 to 5 stars.');
  }

  const reviewRef = doc(db, 'bookReviews', bookId, 'reviews', uid);

  try {
    await runTransaction(db, async (tx) => {
      const current = await tx.get(reviewRef);
      const previous = current.exists() ? (current.data() as BookReview) : null;
      tx.set(reviewRef, {
        bookId,
        uid,
        displayName: displayName.trim().slice(0, 100) || 'NousVoix Reader',
        rating,
        reviewText: reviewText.trim().slice(0, 1000),
        createdAt: previous?.createdAt ?? serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `bookReviews/${bookId}/reviews/${uid}`);
  }
}

export async function loadBookChapters(bookId: string): Promise<BookChapter[]> {
  try {
    const q = query(
      collection(db, 'books', bookId, 'chapters'),
      where('bookId', '==', bookId),
      limit(50)
    );
    const snap = await getDocs(q);
    const chapters = snap.docs.map((d) => ({
      id: d.id,
      ...(d.data() as Omit<BookChapter, 'id'>),
    }));
    return chapters.sort((a, b) => a.chapterNumber - b.chapterNumber);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, `books/${bookId}/chapters`);
  }
}

export async function loadUserUnlocks(uid: string): Promise<Record<string, UserUnlock>> {
  try {
    const q = query(
      collection(db, 'users', uid, 'unlocks'),
      where('uid', '==', uid),
      limit(100)
    );
    const snap = await getDocs(q);
    const map: Record<string, UserUnlock> = {};
    snap.docs.forEach((d) => {
      const data = d.data() as UserUnlock;
      map[data.bookId] = data;
    });
    return map;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, `users/${uid}/unlocks`);
  }
}

export async function loadUserTransactions(uid: string): Promise<TokenTransaction[]> {
  try {
    const q = query(
      collection(db, 'users', uid, 'transactions'),
      where('uid', '==', uid),
      orderBy('createdAt', 'desc'),
      limit(30)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({
      id: d.id,
      ...(d.data() as Omit<TokenTransaction, 'id'>),
    }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, `users/${uid}/transactions`);
  }
}

export async function loadWriterEarnings(uid: string): Promise<CreatorEarning[]> {
  try {
    const q = query(
      collection(db, 'creatorEarnings'),
      where('writerId', '==', uid),
      limit(50)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({
      id: d.id,
      ...(d.data() as Omit<CreatorEarning, 'id'>),
    }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'creatorEarnings');
  }
}

export async function claimPendingCreatorEarnings(
  uid: string,
  pendingEarnings: CreatorEarning[]
): Promise<{ claimedTotal: number; nextBalance: number }> {
  if (pendingEarnings.length === 0) {
    throw new Error('No pending creator earnings available to claim.');
  }
  const userRef = doc(db, 'users', uid);
  const txRef = doc(collection(db, 'users', uid, 'transactions'));
  const totalShare = roundTokens(
    pendingEarnings.reduce((sum, item) => sum + item.creatorShareTokens, 0)
  );

  try {
    let nextBalance = 0;
    await runTransaction(db, async (tx) => {
      const userSnap = await tx.get(userRef);
      if (!userSnap.exists()) throw new Error('User wallet not found.');
      const currentBal = (userSnap.data() as UserProfile).tokenBalance ?? 0;
      nextBalance = roundTokens(currentBal + totalShare);

      for (const earning of pendingEarnings.slice(0, 20)) {
        const earningRef = doc(db, 'creatorEarnings', earning.id);
        tx.update(earningRef, {
          status: 'claimed',
          updatedAt: serverTimestamp(),
        });
      }

      tx.update(userRef, {
        tokenBalance: nextBalance,
        updatedAt: serverTimestamp(),
      });

      tx.set(txRef, {
        uid,
        txType: 'creator_payout',
        amount: totalShare,
        description: `Claimed 70% creator share (${pendingEarnings.length} unlocks)`,
        reference: `PAYOUT-${Date.now().toString(36).toUpperCase()}`,
        createdAt: serverTimestamp(),
      });
    });

    return { claimedTotal: totalShare, nextBalance };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'creatorEarnings');
  }
}

export async function loadSentVouchers(uid: string): Promise<TokenVoucher[]> {
  try {
    const q = query(
      collection(db, 'tokenVouchers'),
      where('senderId', '==', uid),
      limit(20)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as TokenVoucher);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'tokenVouchers');
  }
}
