export type UserRole = 'reader' | 'writer';
export type MomoProvider = 'none' | 'mtn_momo' | 'orange_money';
export type AccessMode = 'read' | 'audio';

export const SCHEMA_LIMITS = {
  ID_PATTERN: /^[a-zA-Z0-9_-]+$/,
  PERIOD_PATTERN: /^[0-9]{4}-[0-9]{2}$/,
  DISPLAY_NAME_MAX: 100,
  PEN_NAME_MAX: 100,
  BIO_MAX: 500,
  CITY_MAX: 80,
  TITLE_MAX: 160,
  SYNOPSIS_MAX: 600,
  ORIGINAL_TEXT_MAX: 15000,
  WRITTEN_ADAPTATION_MAX: 15000,
  ACTOR_SCRIPT_MAX: 18000,
  DELIVERY_STYLE_MAX: 300,
  CULTURAL_NOTES_MAX: 500,
  NOTE_MAX: 140,
  PHONE_MAX: 20,
} as const;

export const CAMEROON_CADENCES = [
  'Buea (Mount Fako)',
  'Bamenda (Grassfields)',
  'Limbe (Coastal)',
  'Kumba (Meme)',
] as const;

export type CameroonCadence = (typeof CAMEROON_CADENCES)[number];

export const TTS_VOICES = [
  { id: 'Charon', label: 'Charon (Deep Elder Storyteller)' },
  { id: 'Kore', label: 'Kore (Warm Narrative Alto)' },
  { id: 'Fenrir', label: 'Fenrir (Grounded Baritone)' },
  { id: 'Puck', label: 'Puck (Youthful Expressive)' },
  { id: 'Zephyr', label: 'Zephyr (Gentle Lyrical)' },
] as const;

export type TtsVoiceId = (typeof TTS_VOICES)[number]['id'];

export interface UserProfile {
  uid: string;
  displayName: string;
  preferredGenres?: string[];
  role: UserRole;
  writerPenName: string;
  writerBio: string;
  writerCity: string;
  tokenBalance: number;
  monthlyFreeClaimedPeriod: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface UserPrivateInfo {
  uid: string;
  email: string;
  momoProvider: MomoProvider;
  momoPhone: string;
  updatedAt?: unknown;
}

export interface BookChapter {
  id: string;
  bookId: string;
  chapterNumber: number;
  title: string;
  originalText: string;
  writtenAdaptation: string;
  actorScript: string;
  deliveryStyleSummary: string;
  culturalNotes: string;
  wordCount: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Book {
  bookId: string;
  title: string;
  authorId: string;
  authorName: string;
  genre: string;
  regionalCadence: string;
  language: string;
  originalLanguage?: string;
  synopsis: string;
  coverUrl: string;
  chapterCount: number;
  wordCount: number;
  readTokenCost: number;
  audioTokenCost: number;
  safetyCleared: boolean;
  status: 'published' | 'draft';
  isCurated?: boolean;
  chapters?: BookChapter[];
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface BookReview {
  bookId: string;
  uid: string;
  displayName: string;
  rating: number;
  reviewText: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface UserUnlock {
  uid: string;
  bookId: string;
  accessMode: AccessMode;
  tokensSpent: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type TransactionType =
  | 'monthly_free'
  | 'mtn_momo'
  | 'orange_money'
  | 'unlock_read'
  | 'unlock_audio'
  | 'trial_publish'
  | 'gift_sent'
  | 'gift_claimed'
  | 'creator_payout';

export interface TokenTransaction {
  id: string;
  uid: string;
  txType: TransactionType;
  amount: number;
  description: string;
  reference: string;
  createdAt?: unknown;
}

export interface CreatorEarning {
  id: string;
  bookId: string;
  bookTitle: string;
  writerId: string;
  readerId: string;
  accessMode: AccessMode;
  grossTokens: number;
  creatorShareTokens: number;
  status: 'pending' | 'claimed';
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface TokenVoucher {
  voucherId: string;
  senderId: string;
  senderName: string;
  recipientNote: string;
  amount: number;
  status: 'active' | 'claimed' | 'cancelled';
  claimedBy: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface AdaptationResult {
  safetyCleared: boolean;
  safetyReason: string;
  writtenAdaptation: string;
  actorScript: string;
  deliveryStyleSummary: string;
  culturalNotes: string;
  metadata: {
    title: string;
    wordCount: number;
    chapterEquivalent: number;
    readTokenCost: number;
    audioTokenCost: number;
    targetLanguage: string;
    regionalCadence: string;
    exchangeBasis: string;
  };
}

export interface OfflineChapterAudio {
  chapterId: string;
  chapterNumber: number;
  title: string;
  writtenAdaptation: string;
  actorScript: string;
  audioBase64?: string;
  voiceName?: string;
}

export interface OfflineVaultEntry {
  key: string;
  uid: string;
  bookId: string;
  title: string;
  authorName: string;
  regionalCadence: string;
  accessMode: AccessMode;
  savedAt: string;
  chapters: OfflineChapterAudio[];
}
