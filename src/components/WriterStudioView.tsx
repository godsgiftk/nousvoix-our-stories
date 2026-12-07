import React, { useEffect, useState } from 'react';
import { CheckCircle2, Feather, ShieldAlert, Volume2 } from 'lucide-react';
import {
  CAMEROON_CADENCES,
  SCHEMA_LIMITS,
  TTS_VOICES,
  type AdaptationResult,
  type Book,
  type CreatorEarning,
  type TtsVoiceId,
  type UserProfile,
} from '../types/platform';
import {
  claimPendingCreatorEarnings,
  publishAdaptedBook,
  updateRoleAndWriterProfile,
} from '../lib/storeService';

interface WriterStudioViewProps {
  profile: UserProfile | null;
  earnings: CreatorEarning[];
  onRequireAuth: () => void;
  onProfileUpdated: () => Promise<void>;
  onBookPublished: (book: Book, nextBalance: number) => Promise<void>;
  onEarningsClaimed: (nextBalance: number) => Promise<void>;
}

const SAMPLE_STORIES = [
  {
    label: 'Buea Festival Sample',
    title: 'Drums for the Mountain Harvest',
    genre: 'Cultural Heritage',
    cadence: 'Buea (Mount Fako)',
    synopsis:
      'Neighbors along the slopes of Mount Cameroon prepare roasted plantains and traditional drums for the annual community harvest thanksgiving.',
    text: 'Every November when the dry harmattan wind touched the banana leaves around Buea, the whole quarter woke early to sweep the compound. Mama Efosi carried a clay pot of spiced palm oil while children ran ahead to tell the elders that the drummers had arrived from Mile 16. Nobody stood alone that afternoon; each family brought what their hands had grown so the youngest and oldest could eat together under the mango trees.',
  },
  {
    label: 'Bamenda Wisdom Sample',
    title: 'The Weaver and the Morning Rain',
    genre: 'Folklore & Proverbs',
    cadence: 'Bamenda (Grassfields)',
    synopsis:
      'A young apprentice in Bamenda learns why careful preparation outlasts hurried work when unexpected highland rains arrive.',
    text: 'Young Foncha wanted to finish weaving his raffia roof before midday so he could join his friends at the football pitch. His uncle watched him skip every third knot and shook his head gently. "A house built in a hurry," the old man said, "will invite the rain to sit inside your parlor." Sure enough, when the afternoon clouds broke over the hills, Foncha learned that steady hands save twice the labor.',
  },
];

export const WriterStudioView: React.FC<WriterStudioViewProps> = ({
  profile,
  earnings,
  onRequireAuth,
  onProfileUpdated,
  onBookPublished,
  onEarningsClaimed,
}) => {
  // Writer profile form state
  const [role, setRole] = useState<'reader' | 'writer'>(profile?.role ?? 'reader');
  const [displayName, setDisplayName] = useState(profile?.displayName ?? '');
  const [writerPenName, setWriterPenName] = useState(profile?.writerPenName ?? '');
  const [writerCity, setWriterCity] = useState(profile?.writerCity ?? 'Buea');
  const [writerBio, setWriterBio] = useState(profile?.writerBio ?? '');

  useEffect(() => {
    if (profile) {
      setRole(profile.role);
      setDisplayName(profile.displayName);
      setWriterPenName(profile.writerPenName);
      setWriterCity(profile.writerCity || 'Buea');
      setWriterBio(profile.writerBio);
    }
  }, [profile]);
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileFeedback, setProfileFeedback] = useState<string | null>(null);

  // Adaptation studio form state
  const [title, setTitle] = useState('');
  const [genre, setGenre] = useState('Cultural Heritage');
  const [cadence, setCadence] = useState<string>(CAMEROON_CADENCES[0]);
  const [targetMode, setTargetMode] = useState<'chapter' | 'promo'>('chapter');
  const [synopsis, setSynopsis] = useState('');
  const [sourceText, setSourceText] = useState('');
  const [originalLanguage, setOriginalLanguage] = useState('English');
  const [adapting, setAdapting] = useState(false);
  const [adaptError, setAdaptError] = useState<string | null>(null);
  const [adaptation, setAdaptation] = useState<AdaptationResult | null>(null);

  // Audio audition state
  const [voiceName, setVoiceName] = useState<TtsVoiceId>('Charon');
  const [auditionAudio, setAuditionAudio] = useState<string | null>(null);
  const [synthesizing, setSynthesizing] = useState(false);

  // Publishing & Earnings state
  const [useTrialToken, setUseTrialToken] = useState(true);
  const [publishing, setPublishing] = useState(false);
  const [publishNotice, setPublishNotice] = useState<string | null>(null);
  const [claimingEarnings, setClaimingEarnings] = useState(false);

  const pendingEarnings = earnings.filter((e) => e.status === 'pending');
  const pendingTotal = pendingEarnings.reduce((s, e) => s + e.creatorShareTokens, 0);
  const claimedTotal = earnings
    .filter((e) => e.status === 'claimed')
    .reduce((s, e) => s + e.creatorShareTokens, 0);

  async function handleSaveProfile(e: React.FormEvent) {
    e.preventDefault();
    if (!profile) {
      onRequireAuth();
      return;
    }
    setSavingProfile(true);
    setProfileFeedback(null);
    try {
      await updateRoleAndWriterProfile(profile.uid, {
        role,
        displayName: displayName || profile.displayName,
        writerPenName: writerPenName || profile.displayName,
        writerBio,
        writerCity,
      });
      await onProfileUpdated();
      setProfileFeedback(`Profile saved. Active mode: ${role === 'writer' ? 'Writer' : 'Reader'}.`);
    } catch (err) {
      setProfileFeedback(err instanceof Error ? err.message : 'Unable to save profile.');
    } finally {
      setSavingProfile(false);
    }
  }

  function loadSample(idx: number) {
    const sample = SAMPLE_STORIES[idx];
    if (!sample) return;
    setTitle(sample.title);
    setGenre(sample.genre);
    setCadence(sample.cadence);
    setSynopsis(sample.synopsis);
    setSourceText(sample.text);
    setAdaptation(null);
    setAuditionAudio(null);
    setAdaptError(null);
    setPublishNotice(null);
  }

  async function handleAdapt(e: React.FormEvent) {
    e.preventDefault();
    setAdaptError(null);
    setPublishNotice(null);
    setAuditionAudio(null);
    setAdapting(true);
    try {
      const res = await fetch('/api/adapt', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title,
          sourceText,
          cadence,
          targetMode,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Adaptation failed.');
      }
      setAdaptation(data as AdaptationResult);
    } catch (err) {
      setAdaptError(err instanceof Error ? err.message : 'Adaptation request failed.');
    } finally {
      setAdapting(false);
    }
  }

  async function handleAuditionAudio() {
    if (!adaptation?.actorScript) return;
    setSynthesizing(true);
    setAdaptError(null);
    try {
      const res = await fetch('/api/tts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          actorScript: adaptation.actorScript,
          voiceName,
          toneStyle: adaptation.deliveryStyleSummary,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Audio synthesis failed.');
      setAuditionAudio(`data:audio/wav;base64,${data.audioBase64}`);
    } catch (err) {
      setAdaptError(err instanceof Error ? err.message : 'Unable to generate audition audio.');
    } finally {
      setSynthesizing(false);
    }
  }

  async function handlePublish() {
    if (!profile) {
      onRequireAuth();
      return;
    }
    if (!adaptation || !adaptation.safetyCleared) return;
    setPublishing(true);
    setAdaptError(null);
    setPublishNotice(null);
    try {
      const authorLabel = profile.writerPenName || profile.displayName || 'Cameroonian Author';
      const { book, nextBalance } = await publishAdaptedBook(profile.uid, authorLabel, {
        title: title.trim() || adaptation.metadata.title,
        genre,
        synopsis:
          synopsis.trim() ||
          adaptation.writtenAdaptation.slice(0, 220).replace(/\n/g, ' ') + '...',
        originalText: sourceText,
        originalLanguage,
        adaptation,
        useTrialToken,
      });
      await onBookPublished(book, nextBalance);
      setPublishNotice(
        `"${book.title}" is now live in the NousVoix anthology! Readers can preview Chapter 1 and unlock full access.`
      );
    } catch (err) {
      setAdaptError(err instanceof Error ? err.message : 'Publishing failed.');
    } finally {
      setPublishing(false);
    }
  }

  async function handleClaimEarnings() {
    if (!profile || pendingEarnings.length === 0) return;
    setClaimingEarnings(true);
    try {
      const { claimedTotal: claimed, nextBalance } = await claimPendingCreatorEarnings(
        profile.uid,
        pendingEarnings
      );
      await onEarningsClaimed(nextBalance);
      setPublishNotice(`Claimed ${claimed.toFixed(2)} tokens from your creator revenue share.`);
    } catch (err) {
      setAdaptError(err instanceof Error ? err.message : 'Unable to claim creator earnings.');
    } finally {
      setClaimingEarnings(false);
    }
  }

  return (
    <div className="max-w-6xl mx-auto px-6 py-10 space-y-10">
      <header className="border-b border-[#E2DACB] pb-6 space-y-2">
        <p className="text-xs uppercase tracking-widest text-[#92400E] font-medium">
          Writer Publishing &amp; CamPE Localization Studio
        </p>
        <h1 className="font-display text-3xl lg:text-4xl font-medium text-[#1C1917]">
          Craft authentic Cameroonian editions &amp; voice scripts
        </h1>
        <p className="text-sm text-[#575049] max-w-2xl">
          Switch seamlessly into Writer mode, adapt stories into natural Anglophone Cameroonian
          Pidgin English (CamPE), audition AI voice narration, and earn 70% of reader unlock tokens.
        </p>
      </header>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left Column: Writer Role Profile & Earnings */}
        <div className="lg:col-span-4 space-y-6">
          <form
            onSubmit={(e) => void handleSaveProfile(e)}
            className="bg-white border border-[#E2DACB] p-6 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h2 className="font-display text-lg font-medium text-[#1C1917]">
                Role &amp; Creator Profile
              </h2>
              <Feather className="w-4 h-4 text-[#14532D]" />
            </div>

            {!profile ? (
              <div className="space-y-3">
                <p className="text-xs text-[#575049]">
                  Sign in with Google to activate your Writer profile, publish to the live catalog,
                  and claim creator revenue shares.
                </p>
                <button
                  type="button"
                  onClick={onRequireAuth}
                  className="w-full px-4 py-2 text-xs font-medium bg-[#14532D] text-white rounded-md cursor-pointer"
                >
                  Sign In to Activate Studio
                </button>
              </div>
            ) : (
              <>
                <div className="grid grid-cols-2 gap-1 p-1 bg-[#F3EFE6] border border-[#E2DACB] rounded-md">
                  {(['reader', 'writer'] as const).map((r) => (
                    <button
                      key={r}
                      type="button"
                      onClick={() => setRole(r)}
                      className={`py-1.5 text-xs font-medium rounded capitalize cursor-pointer ${
                        role === r ? 'bg-white text-[#1C1917]' : 'text-[#575049]'
                      }`}
                    >
                      {r} Mode
                    </button>
                  ))}
                </div>

                <div className="space-y-1">
                  <label className="block text-xs text-[#575049]">Display Name</label>
                  <input
                    type="text"
                    maxLength={SCHEMA_LIMITS.DISPLAY_NAME_MAX}
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    placeholder={profile.displayName}
                    className="w-full px-3 py-2 text-xs bg-[#FBF9F5] border border-[#D6CEBE] rounded-md"
                  />
                </div>

                <div className="space-y-1">
                  <label className="block text-xs text-[#575049]">Writer Pen Name</label>
                  <input
                    type="text"
                    maxLength={SCHEMA_LIMITS.PEN_NAME_MAX}
                    value={writerPenName}
                    onChange={(e) => setWriterPenName(e.target.value)}
                    placeholder={profile.writerPenName || 'Your author byline'}
                    className="w-full px-3 py-2 text-xs bg-[#FBF9F5] border border-[#D6CEBE] rounded-md"
                  />
                </div>

                <div className="space-y-1">
                  <label className="block text-xs text-[#575049]">Home City / Region</label>
                  <input
                    type="text"
                    maxLength={SCHEMA_LIMITS.CITY_MAX}
                    value={writerCity}
                    onChange={(e) => setWriterCity(e.target.value)}
                    placeholder="Buea, Bamenda, Limbe, Kumba..."
                    className="w-full px-3 py-2 text-xs bg-[#FBF9F5] border border-[#D6CEBE] rounded-md"
                  />
                </div>

                <div className="space-y-1">
                  <label className="block text-xs text-[#575049]">Short Literary Bio</label>
                  <textarea
                    rows={3}
                    maxLength={SCHEMA_LIMITS.BIO_MAX}
                    value={writerBio}
                    onChange={(e) => setWriterBio(e.target.value)}
                    placeholder="Stories rooted in Mount Fako heritage..."
                    className="w-full px-3 py-2 text-xs bg-[#FBF9F5] border border-[#D6CEBE] rounded-md"
                  />
                </div>

                <button
                  type="submit"
                  disabled={savingProfile}
                  className="w-full px-4 py-2 text-xs font-medium bg-[#14532D] text-white rounded-md hover:bg-[#0F3F22] disabled:opacity-60 cursor-pointer"
                >
                  {savingProfile ? 'Saving...' : 'Save Role & Writer Profile'}
                </button>

                {profileFeedback && <p className="text-xs text-[#14532D]">{profileFeedback}</p>}
              </>
            )}
          </form>

          {/* Creator Earnings Ledger */}
          <div className="bg-[#F3EFE6] border border-[#E2DACB] p-6 space-y-4">
            <h2 className="font-display text-lg font-medium text-[#1C1917]">
              Creator Revenue Share (70%)
            </h2>
            <div className="grid grid-cols-2 gap-4 text-xs">
              <div>
                <p className="text-[#787066]">Pending Claim</p>
                <p className="font-mono-tabular text-lg font-medium text-[#92400E] mt-0.5">
                  {pendingTotal.toFixed(2)} tok
                </p>
              </div>
              <div>
                <p className="text-[#787066]">Total Claimed</p>
                <p className="font-mono-tabular text-lg font-medium text-[#14532D] mt-0.5">
                  {claimedTotal.toFixed(2)} tok
                </p>
              </div>
            </div>

            {pendingEarnings.length > 0 ? (
              <button
                type="button"
                disabled={claimingEarnings}
                onClick={() => void handleClaimEarnings()}
                className="w-full px-4 py-2 text-xs font-medium bg-[#92400E] text-white rounded-md hover:bg-[#78350F] cursor-pointer"
              >
                {claimingEarnings
                  ? 'Claiming...'
                  : `Claim ${pendingTotal.toFixed(2)} Earned Tokens`}
              </button>
            ) : (
              <p className="text-xs text-[#575049]">
                Publish an edition below. Whenever readers unlock your work, 70% of spent tokens
                appear here for payout.
              </p>
            )}
          </div>
        </div>

        {/* Right Column: CamPE Localization & Audio Production Engine */}
        <div className="lg:col-span-8 space-y-8">
          <form
            onSubmit={(e) => void handleAdapt(e)}
            className="bg-white border border-[#E2DACB] p-6 lg:p-8 space-y-5"
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="font-display text-xl font-medium text-[#1C1917]">
                CamPE Localization &amp; Safety Engine
              </h2>
              <div className="flex items-center gap-2">
                {SAMPLE_STORIES.map((s, idx) => (
                  <button
                    key={s.label}
                    type="button"
                    onClick={() => loadSample(idx)}
                    className="px-2.5 py-1 text-xs border border-[#D6CEBE] bg-[#F3EFE6] text-[#1C1917] rounded hover:bg-[#EBE6DF] cursor-pointer"
                  >
                    Load {s.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-1">
                <label className="block text-xs font-medium text-[#575049]">
                  Edition or Chapter Title
                </label>
                <input
                  type="text"
                  required
                  maxLength={SCHEMA_LIMITS.TITLE_MAX}
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g., Lanterns Over Bokwango"
                  className="w-full px-3 py-2 text-sm bg-[#FBF9F5] border border-[#D6CEBE] rounded-md"
                />
              </div>

              <div className="space-y-1">
                <label className="block text-xs font-medium text-[#575049]">
                  Target Cameroonian Cadence
                </label>
                <select
                  value={cadence}
                  onChange={(e) => setCadence(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-[#FBF9F5] border border-[#D6CEBE] rounded-md"
                >
                  {CAMEROON_CADENCES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-1">
                <label className="block text-xs font-medium text-[#575049]">Genre</label>
                <input
                  type="text"
                  maxLength={60}
                  value={genre}
                  onChange={(e) => setGenre(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-[#FBF9F5] border border-[#D6CEBE] rounded-md"
                />
              </div>

              <div className="space-y-1">
                <label className="block text-xs font-medium text-[#575049]">Output Format</label>
                <div className="grid grid-cols-2 gap-1 p-1 bg-[#F3EFE6] border border-[#E2DACB] rounded-md">
                  <button
                    type="button"
                    onClick={() => setTargetMode('chapter')}
                    className={`py-1.5 text-xs font-medium rounded cursor-pointer ${
                      targetMode === 'chapter' ? 'bg-white text-[#1C1917]' : 'text-[#575049]'
                    }`}
                  >
                    Literary Chapter
                  </button>
                  <button
                    type="button"
                    onClick={() => setTargetMode('promo')}
                    className={`py-1.5 text-xs font-medium rounded cursor-pointer ${
                      targetMode === 'promo' ? 'bg-white text-[#1C1917]' : 'text-[#575049]'
                    }`}
                  >
                    Promo Audio Script
                  </button>
                </div>
              </div>
            </div>

            <div className="space-y-1">
              <label className="block text-xs font-medium text-[#575049]">
                Short Edition Synopsis (Optional)
              </label>
              <input
                type="text"
                maxLength={SCHEMA_LIMITS.SYNOPSIS_MAX}
                value={synopsis}
                onChange={(e) => setSynopsis(e.target.value)}
                placeholder="One-sentence summary for the NousVoix catalog..."
                className="w-full px-3 py-2 text-sm bg-[#FBF9F5] border border-[#D6CEBE] rounded-md"
              />
            </div>

            <div className="space-y-1">
              <label className="block text-xs font-medium text-[#575049]">
                Source Book Passage (Family-Friendly Local Literature)
              </label>
              <label className="block space-y-1">
                <span className="text-xs font-medium text-[#575049]">Original manuscript language</span>
                <select
                  value={originalLanguage}
                  onChange={(event) => setOriginalLanguage(event.target.value)}
                  className="w-full px-3 py-2 text-sm bg-white border border-[#D6CEBE] rounded-md"
                >
                  <option>English</option>
                  <option>French</option>
                  <option>Other</option>
                </select>
              </label>
              <textarea
                rows={6}
                required
                maxLength={12000}
                value={sourceText}
                onChange={(e) => setSourceText(e.target.value)}
                placeholder="Paste or write your story passage in English or French to adapt into authentic Cameroonian Pidgin English (CamPE)..."
                className="w-full px-3 py-2 text-sm font-prose bg-[#FBF9F5] border border-[#D6CEBE] rounded-md leading-relaxed"
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-4 pt-2">
              <span className="text-xs text-[#787066]">
                Enforces family-friendly safety &amp; authentic Anglophone CamPE grammar.
              </span>
              <button
                type="submit"
                disabled={adapting}
                className="px-5 py-2.5 text-xs font-medium bg-[#14532D] text-white rounded-md hover:bg-[#0F3F22] disabled:opacity-60 cursor-pointer"
              >
                {adapting ? 'Adapting & Checking Safety...' : 'Adapt to CamPE & Generate Script'}
              </button>
            </div>
          </form>

          {adaptError && (
            <div className="p-4 border border-[#FECACA] bg-[#FEF2F2] text-xs text-[#991B1B]">
              {adaptError}
            </div>
          )}

          {publishNotice && (
            <div className="p-4 border border-[#BBF7D0] bg-[#F0FDF4] text-xs text-[#14532D]">
              {publishNotice}
            </div>
          )}

          {/* 3-Section Structured Output */}
          {adaptation && !adaptation.safetyCleared && (
            <div className="bg-[#FEF2F2] border border-[#FECACA] p-6 space-y-2">
              <div className="flex items-center gap-2 text-[#991B1B] font-medium text-sm">
                <ShieldAlert className="w-4 h-4" />
                Editorial Safety Hold
              </div>
              <p className="text-xs text-[#7F1D1D] leading-relaxed">{adaptation.safetyReason}</p>
            </div>
          )}

          {adaptation && adaptation.safetyCleared && (
            <div className="space-y-6">
              {/* Section 1: Written Local Adaptation */}
              <section className="bg-white border border-[#E2DACB] p-6 lg:p-8 space-y-4">
                <div className="flex items-center justify-between border-b border-[#E2DACB] pb-3">
                  <h3 className="font-display text-lg font-medium text-[#1C1917]">
                    1. Written Local Adaptation (Reader Version)
                  </h3>
                  <span className="text-xs text-[#14532D] inline-flex items-center gap-1">
                    <CheckCircle2 className="w-3.5 h-3.5" /> Safety Cleared
                  </span>
                </div>
                <div className="font-prose text-[16px] text-[#1C1917] leading-[1.8] whitespace-pre-line max-w-prose">
                  {adaptation.writtenAdaptation}
                </div>
              </section>

              {/* Section 2: TTS / Voice Actor Script + Audition Player */}
              <section className="bg-white border border-[#E2DACB] p-6 lg:p-8 space-y-5">
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b border-[#E2DACB] pb-3">
                  <div>
                    <h3 className="font-display text-lg font-medium text-[#1C1917]">
                      2. TTS / Voice Actor Script (Audio Version)
                    </h3>
                    <p className="text-xs text-[#575049] mt-0.5">
                      {adaptation.deliveryStyleSummary}
                    </p>
                  </div>

                  <div className="flex items-center gap-2">
                    <select
                      value={voiceName}
                      onChange={(e) => setVoiceName(e.target.value as TtsVoiceId)}
                      className="text-xs bg-[#FBF9F5] border border-[#D6CEBE] rounded px-2.5 py-1.5"
                    >
                      {TTS_VOICES.map((v) => (
                        <option key={v.id} value={v.id}>
                          {v.label}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      disabled={synthesizing}
                      onClick={() => void handleAuditionAudio()}
                      className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium bg-[#92400E] text-white rounded hover:bg-[#78350F] disabled:opacity-60 whitespace-nowrap cursor-pointer"
                    >
                      <Volume2 className="w-3.5 h-3.5" />
                      {synthesizing ? 'Generating WAV...' : 'Audition AI Voice'}
                    </button>
                  </div>
                </div>

                {auditionAudio && (
                  <div className="bg-[#F3EFE6] border border-[#E2DACB] p-4">
                    <audio controls src={auditionAudio} className="w-full h-10" />
                  </div>
                )}

                <div className="font-prose text-[15px] text-[#1C1917] leading-[1.9] whitespace-pre-line max-w-prose">
                  {adaptation.actorScript}
                </div>
              </section>

              {/* Section 3: Token & Access Metadata + Publish Action */}
              <section className="bg-[#F3EFE6] border border-[#E2DACB] p-6 lg:p-8 space-y-5">
                <h3 className="font-display text-lg font-medium text-[#1C1917] border-b border-[#D6CEBE] pb-3">
                  3. Token &amp; Access Metadata
                </h3>

                <dl className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                  <div>
                    <dt className="text-[#787066]">Word Count &amp; Chapter Scale</dt>
                    <dd className="font-mono-tabular text-sm text-[#1C1917] mt-0.5">
                      {adaptation.metadata.wordCount} words ({adaptation.metadata.chapterEquivalent}{' '}
                      chaps)
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[#787066]">Token Pricing (Read / 2x Audio)</dt>
                    <dd className="font-mono-tabular text-sm text-[#1C1917] mt-0.5">
                      Read {adaptation.metadata.readTokenCost} tok · Audio{' '}
                      {adaptation.metadata.audioTokenCost} tok
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[#787066]">Target Language &amp; Cadence</dt>
                    <dd className="text-sm text-[#1C1917] mt-0.5">
                      {adaptation.metadata.targetLanguage} · {adaptation.metadata.regionalCadence}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[#787066]">Cultural Adaptation Notes</dt>
                    <dd className="text-sm text-[#1C1917] mt-0.5">{adaptation.culturalNotes}</dd>
                  </div>
                </dl>

                <div className="pt-4 border-t border-[#D6CEBE] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                  <label className="inline-flex items-center gap-2 text-xs text-[#1C1917] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={useTrialToken}
                      onChange={(e) => setUseTrialToken(e.target.checked)}
                      className="accent-[#14532D]"
                    />
                    Apply trial publishing fee (0.20 tokens / 1 token = 5 chapters)
                  </label>

                  <button
                    type="button"
                    disabled={publishing}
                    onClick={() => void handlePublish()}
                    className="px-5 py-2.5 text-xs font-medium bg-[#14532D] text-white rounded-md hover:bg-[#0F3F22] disabled:opacity-60 whitespace-nowrap cursor-pointer"
                  >
                    {publishing ? 'Publishing to Library...' : 'Publish to NousVoix Library'}
                  </button>
                </div>
              </section>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
