import React, { useEffect, useState } from 'react';
import {
  Check,
  Copy,
  Gift,
  HardDriveDownload,
  Smartphone,
  Trash2,
  Wallet,
} from 'lucide-react';
import type {
  MomoProvider,
  OfflineVaultEntry,
  TokenTransaction,
  TokenVoucher,
  UserPrivateInfo,
  UserProfile,
} from '../types/platform';
import {
  cancelFriendTokenVoucher,
  claimFriendTokenVoucher,
  claimMonthlyFreeTokens,
  createFriendTokenVoucher,
  getCurrentPeriodYYYYMM,
  topUpTokensWithMobileMoney,
} from '../lib/storeService';
import { removeOfflineEntry } from '../lib/offlineVault';

interface WalletViewProps {
  profile: UserProfile | null;
  privateInfo: UserPrivateInfo | null;
  transactions: TokenTransaction[];
  sentVouchers: TokenVoucher[];
  offlineEntries: Record<string, OfflineVaultEntry>;
  onRequireAuth: () => void;
  onWalletUpdated: () => Promise<void>;
  onOfflineUpdated: () => Promise<void>;
}

const TOKEN_BUNDLES = [
  { tokens: 5, xaf: 1000, label: 'Starter Pack · ~25 Chapters' },
  { tokens: 15, xaf: 2500, label: 'Reader Folio · ~75 Chapters' },
  { tokens: 35, xaf: 5000, label: 'Patron Anthology · ~175 Chapters' },
] as const;

export const WalletView: React.FC<WalletViewProps> = ({
  profile,
  privateInfo,
  transactions,
  sentVouchers,
  offlineEntries,
  onRequireAuth,
  onWalletUpdated,
  onOfflineUpdated,
}) => {
  const currentPeriod = getCurrentPeriodYYYYMM();
  const canClaimMonthly = Boolean(
    profile && profile.monthlyFreeClaimedPeriod !== currentPeriod
  );

  // Mobile Money state
  const [provider, setProvider] = useState<Exclude<MomoProvider, 'none'>>(
    privateInfo?.momoProvider === 'orange_money' ? 'orange_money' : 'mtn_momo'
  );
  const [phone, setPhone] = useState(privateInfo?.momoPhone ?? '');

  useEffect(() => {
    if (privateInfo) {
      if (privateInfo.momoProvider === 'orange_money' || privateInfo.momoProvider === 'mtn_momo') {
        setProvider(privateInfo.momoProvider);
      }
      if (privateInfo.momoPhone) {
        setPhone(privateInfo.momoPhone);
      }
    }
  }, [privateInfo]);
  const [selectedBundleIdx, setSelectedBundleIdx] = useState(0);
  const [processingTopUp, setProcessingTopUp] = useState(false);

  // Token Sharing state
  const [giftAmount, setGiftAmount] = useState('1');
  const [giftNote, setGiftNote] = useState('');
  const [creatingVoucher, setCreatingVoucher] = useState(false);
  const [redeemCode, setRedeemCode] = useState('');
  const [claimingVoucher, setClaimingVoucher] = useState(false);
  const [copiedCode, setCopiedCode] = useState<string | null>(null);

  const [claimingMonthly, setClaimingMonthly] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  function validateCameroonPhone(p: Exclude<MomoProvider, 'none'>, rawPhone: string): string | null {
    const digits = rawPhone.replace(/\D/g, '').replace(/^237/, '');
    if (digits.length !== 9 || !digits.startsWith('6')) {
      return 'Enter a valid 9-digit Cameroon mobile number starting with 6 (e.g., 677123456).';
    }
    const prefix2 = digits.slice(0, 2);
    const prefix3 = Number(digits.slice(0, 3));
    if (p === 'mtn_momo') {
      const validMtn = prefix2 === '67' || prefix2 === '68' || (prefix3 >= 650 && prefix3 <= 654);
      if (!validMtn) {
        return 'MTN Mobile Money numbers typically begin with 67, 68, or 650–654.';
      }
    } else {
      const validOrange = prefix2 === '69' || (prefix3 >= 655 && prefix3 <= 659);
      if (!validOrange) {
        return 'Orange Money numbers typically begin with 69 or 655–659.';
      }
    }
    return null;
  }

  async function handleClaimMonthly() {
    if (!profile) {
      onRequireAuth();
      return;
    }
    setClaimingMonthly(true);
    setErrorMsg(null);
    setFeedback(null);
    try {
      await claimMonthlyFreeTokens(profile.uid);
      await onWalletUpdated();
      setFeedback(`Credited 5 free monthly tokens for ${currentPeriod}.`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to claim monthly allowance.');
    } finally {
      setClaimingMonthly(false);
    }
  }

  async function handleTopUp(e: React.FormEvent) {
    e.preventDefault();
    if (!profile) {
      onRequireAuth();
      return;
    }
    const phoneErr = validateCameroonPhone(provider, phone);
    if (phoneErr) {
      setErrorMsg(phoneErr);
      return;
    }
    const bundle = TOKEN_BUNDLES[selectedBundleIdx];
    setProcessingTopUp(true);
    setErrorMsg(null);
    setFeedback(null);
    try {
      const normalized = phone.replace(/\D/g, '').replace(/^237/, '');
      await topUpTokensWithMobileMoney(
        profile.uid,
        provider,
        normalized,
        bundle.tokens,
        bundle.xaf,
        privateInfo?.email || ''
      );
      await onWalletUpdated();
      setFeedback(
        `${bundle.tokens} tokens added via ${
          provider === 'mtn_momo' ? 'MTN Mobile Money' : 'Orange Money'
        } (${bundle.xaf.toLocaleString()} XAF).`
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Mobile Money top-up failed.');
    } finally {
      setProcessingTopUp(false);
    }
  }

  async function handleCreateGift(e: React.FormEvent) {
    e.preventDefault();
    if (!profile) {
      onRequireAuth();
      return;
    }
    setCreatingVoucher(true);
    setErrorMsg(null);
    setFeedback(null);
    try {
      const amountNum = Number(giftAmount);
      const { voucherId } = await createFriendTokenVoucher(
        profile.uid,
        profile.displayName,
        amountNum,
        giftNote
      );
      await onWalletUpdated();
      setGiftNote('');
      setFeedback(`Created gift voucher ${voucherId}. Share this code with your friend.`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not create token gift.');
    } finally {
      setCreatingVoucher(false);
    }
  }

  async function handleClaimGift(e: React.FormEvent) {
    e.preventDefault();
    if (!profile) {
      onRequireAuth();
      return;
    }
    setClaimingVoucher(true);
    setErrorMsg(null);
    setFeedback(null);
    try {
      const { amount, senderName } = await claimFriendTokenVoucher(profile.uid, redeemCode);
      await onWalletUpdated();
      setRedeemCode('');
      setFeedback(`Redeemed ${amount} tokens gifted by ${senderName}.`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not claim gift voucher.');
    } finally {
      setClaimingVoucher(false);
    }
  }

  async function handleCancelVoucher(voucherId: string) {
    if (!profile) return;
    setErrorMsg(null);
    try {
      await cancelFriendTokenVoucher(profile.uid, voucherId);
      await onWalletUpdated();
      setFeedback(`Cancelled ${voucherId} and refunded tokens to your wallet.`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to cancel voucher.');
    }
  }

  function handleCopy(code: string) {
    void navigator.clipboard?.writeText(code);
    setCopiedCode(code);
    setTimeout(() => setCopiedCode(null), 1800);
  }

  const offlineList = Object.values(offlineEntries);

  return (
    <div className="max-w-6xl mx-auto px-6 py-10 space-y-10">
      <header className="border-b border-[#E2DACB] pb-6 flex flex-col md:flex-row md:items-end md:justify-between gap-6">
        <div className="space-y-2">
          <p className="text-xs uppercase tracking-widest text-[#92400E] font-medium">
            Token Economy &amp; Local Payments
          </p>
          <h1 className="font-display text-3xl lg:text-4xl font-medium text-[#1C1917]">
            Your NousVoix Wallet
          </h1>
          <p className="text-sm text-[#575049]">
            1 token unlocks ~5 reading chapters (2,500 words). Audio carries 2x token weight.
          </p>
        </div>

        <div className="bg-white border border-[#E2DACB] px-6 py-4 flex items-center gap-6">
          <div>
            <p className="text-xs uppercase tracking-wider text-[#787066]">Available Balance</p>
            <p className="font-mono-tabular text-3xl font-medium text-[#14532D] mt-0.5">
              {profile ? profile.tokenBalance.toFixed(2) : '0.00'}{' '}
              <span className="text-sm font-ui text-[#575049]">Tokens</span>
            </p>
          </div>
          {!profile ? (
            <button
              type="button"
              onClick={onRequireAuth}
              className="px-4 py-2 text-xs font-medium bg-[#14532D] text-white rounded-md cursor-pointer"
            >
              Sign In for 5 Free
            </button>
          ) : canClaimMonthly ? (
            <button
              type="button"
              disabled={claimingMonthly}
              onClick={() => void handleClaimMonthly()}
              className="px-4 py-2 text-xs font-medium bg-[#14532D] text-white rounded-md cursor-pointer"
            >
              {claimingMonthly ? 'Claiming...' : 'Claim 5 Free Monthly'}
            </button>
          ) : (
            <span className="text-xs text-[#575049]">
              Monthly grant claimed ({currentPeriod})
            </span>
          )}
        </div>
      </header>

      {(feedback || errorMsg) && (
        <div
          className={`p-4 border text-xs flex items-center justify-between gap-4 ${
            errorMsg
              ? 'bg-[#FEF2F2] border-[#FECACA] text-[#991B1B]'
              : 'bg-[#F0FDF4] border-[#BBF7D0] text-[#14532D]'
          }`}
        >
          <span>{errorMsg ?? feedback}</span>
          <button
            type="button"
            onClick={() => {
              setFeedback(null);
              setErrorMsg(null);
            }}
            className="underline cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* MTN MoMo / Orange Money Top-Up */}
        <form
          onSubmit={(e) => void handleTopUp(e)}
          className="lg:col-span-6 bg-white border border-[#E2DACB] p-6 lg:p-8 space-y-5"
        >
          <div className="flex items-center justify-between border-b border-[#E2DACB] pb-3">
            <div>
              <h2 className="font-display text-xl font-medium text-[#1C1917]">
                Top Up via Mobile Money
              </h2>
              <p className="text-xs text-[#575049]">Instant Cameroon carrier wallet checkout</p>
            </div>
            <Smartphone className="w-5 h-5 text-[#92400E]" />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => setProvider('mtn_momo')}
              className={`p-3 text-left border rounded-md transition-colors cursor-pointer ${
                provider === 'mtn_momo'
                  ? 'border-[#14532D] bg-[#F3EFE6]'
                  : 'border-[#E2DACB] bg-white'
              }`}
            >
              <p className="text-xs font-semibold text-[#1C1917]">MTN Mobile Money</p>
              <p className="text-[11px] text-[#787066] mt-0.5">67x · 68x · 650–654</p>
            </button>
            <button
              type="button"
              onClick={() => setProvider('orange_money')}
              className={`p-3 text-left border rounded-md transition-colors cursor-pointer ${
                provider === 'orange_money'
                  ? 'border-[#14532D] bg-[#F3EFE6]'
                  : 'border-[#E2DACB] bg-white'
              }`}
            >
              <p className="text-xs font-semibold text-[#1C1917]">Orange Money</p>
              <p className="text-[11px] text-[#787066] mt-0.5">69x · 655–659</p>
            </button>
          </div>

          <div className="space-y-1">
            <label className="block text-xs font-medium text-[#575049]">
              Cameroon Mobile Number
            </label>
            <input
              type="tel"
              required
              maxLength={20}
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder={provider === 'mtn_momo' ? '677 12 34 56' : '699 12 34 56'}
              className="w-full px-3 py-2 text-sm font-mono-tabular bg-[#FBF9F5] border border-[#D6CEBE] rounded-md"
            />
          </div>

          <div className="space-y-2">
            <label className="block text-xs font-medium text-[#575049]">Select Token Bundle</label>
            <div className="space-y-2">
              {TOKEN_BUNDLES.map((bundle, idx) => (
                <button
                  key={bundle.tokens}
                  type="button"
                  onClick={() => setSelectedBundleIdx(idx)}
                  className={`w-full px-4 py-3 border rounded-md flex items-center justify-between text-xs cursor-pointer ${
                    selectedBundleIdx === idx
                      ? 'border-[#14532D] bg-[#F3EFE6]'
                      : 'border-[#E2DACB] bg-white'
                  }`}
                >
                  <div className="text-left">
                    <p className="font-medium text-[#1C1917] font-mono-tabular">
                      {bundle.tokens} Tokens
                    </p>
                    <p className="text-[#575049]">{bundle.label}</p>
                  </div>
                  <span className="font-mono-tabular font-medium text-[#14532D]">
                    {bundle.xaf.toLocaleString()} XAF
                  </span>
                </button>
              ))}
            </div>
          </div>

          <button
            type="submit"
            disabled={processingTopUp}
            className="w-full px-4 py-2.5 text-xs font-medium bg-[#14532D] text-white rounded-md hover:bg-[#0F3F22] disabled:opacity-60 cursor-pointer"
          >
            {processingTopUp
              ? 'Processing Checkout...'
              : `Confirm ${TOKEN_BUNDLES[selectedBundleIdx].xaf.toLocaleString()} XAF Top-Up`}
          </button>
        </form>

        {/* Share Tokens with Friends */}
        <div className="lg:col-span-6 space-y-6">
          <form
            onSubmit={(e) => void handleCreateGift(e)}
            className="bg-white border border-[#E2DACB] p-6 lg:p-8 space-y-4"
          >
            <div className="flex items-center justify-between border-b border-[#E2DACB] pb-3">
              <div>
                <h2 className="font-display text-xl font-medium text-[#1C1917]">
                  Share Tokens with Friends
                </h2>
                <p className="text-xs text-[#575049]">
                  Mint a gift voucher code any friend can redeem in their wallet
                </p>
              </div>
              <Gift className="w-5 h-5 text-[#92400E]" />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="space-y-1">
                <label className="block text-xs text-[#575049]">Tokens to Gift</label>
                <input
                  type="number"
                  step="0.5"
                  min="0.5"
                  max="500"
                  required
                  value={giftAmount}
                  onChange={(e) => setGiftAmount(e.target.value)}
                  className="w-full px-3 py-2 text-sm font-mono-tabular bg-[#FBF9F5] border border-[#D6CEBE] rounded-md"
                />
              </div>
              <div className="sm:col-span-2 space-y-1">
                <label className="block text-xs text-[#575049]">Personal Note (Optional)</label>
                <input
                  type="text"
                  maxLength={140}
                  value={giftNote}
                  onChange={(e) => setGiftNote(e.target.value)}
                  placeholder="Enjoy Mist Over Fako!"
                  className="w-full px-3 py-2 text-sm bg-[#FBF9F5] border border-[#D6CEBE] rounded-md"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={creatingVoucher}
              className="px-4 py-2 text-xs font-medium bg-[#92400E] text-white rounded-md hover:bg-[#78350F] disabled:opacity-60 cursor-pointer"
            >
              {creatingVoucher ? 'Creating Voucher...' : 'Generate Friend Gift Code'}
            </button>

            {sentVouchers.length > 0 && (
              <div className="pt-3 border-t border-[#E2DACB] space-y-2">
                <p className="text-xs uppercase tracking-wider text-[#787066]">Your Gift Vouchers</p>
                {sentVouchers.map((v) => (
                  <div
                    key={v.voucherId}
                    className="flex items-center justify-between gap-3 text-xs py-1.5 border-b border-[#F3EFE6] last:border-b-0"
                  >
                    <div>
                      <span className="font-mono-tabular font-medium text-[#1C1917]">
                        {v.voucherId}
                      </span>
                      <span className="text-[#575049] ml-2">
                        ({v.amount} tok · {v.status})
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => handleCopy(v.voucherId)}
                        className="inline-flex items-center gap-1 text-[#14532D] hover:underline cursor-pointer"
                      >
                        {copiedCode === v.voucherId ? (
                          <>
                            <Check className="w-3 h-3" /> Copied
                          </>
                        ) : (
                          <>
                            <Copy className="w-3 h-3" /> Copy
                          </>
                        )}
                      </button>
                      {v.status === 'active' && (
                        <button
                          type="button"
                          onClick={() => void handleCancelVoucher(v.voucherId)}
                          className="text-[#991B1B] hover:underline cursor-pointer"
                        >
                          Cancel
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </form>

          {/* Redeem Friend Voucher */}
          <form
            onSubmit={(e) => void handleClaimGift(e)}
            className="bg-[#F3EFE6] border border-[#E2DACB] p-6 space-y-3"
          >
            <h3 className="font-display text-base font-medium text-[#1C1917]">
              Redeem a Friend’s Gift Code
            </h3>
            <div className="flex items-center gap-3">
              <input
                type="text"
                required
                value={redeemCode}
                onChange={(e) => setRedeemCode(e.target.value)}
                placeholder="NVX-XXXX-XXXX"
                className="flex-1 px-3 py-2 text-sm font-mono-tabular bg-white border border-[#D6CEBE] rounded-md uppercase"
              />
              <button
                type="submit"
                disabled={claimingVoucher}
                className="px-4 py-2 text-xs font-medium bg-[#14532D] text-white rounded-md hover:bg-[#0F3F22] disabled:opacity-60 whitespace-nowrap cursor-pointer"
              >
                {claimingVoucher ? 'Redeeming...' : 'Redeem Code'}
              </button>
            </div>
          </form>
        </div>
      </div>

      {/* Offline Vault & Ledger */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <section className="lg:col-span-5 bg-white border border-[#E2DACB] p-6 space-y-4">
          <div className="flex items-center justify-between border-b border-[#E2DACB] pb-3">
            <h2 className="font-display text-lg font-medium text-[#1C1917]">
              Offline Vault
            </h2>
            <HardDriveDownload className="w-4 h-4 text-[#14532D]" />
          </div>
          {offlineList.length === 0 ? (
            <p className="text-xs text-[#575049]">
              No offline downloads yet. Unlock an edition and click “Save for Offline” in the Reader.
            </p>
          ) : (
            <ul className="divide-y divide-[#E2DACB]">
              {offlineList.map((entry) => (
                <li key={entry.key} className="py-3 flex items-center justify-between gap-3">
                  <div>
                    <p className="text-sm font-medium text-[#1C1917]">{entry.title}</p>
                    <p className="text-xs text-[#575049]">
                      {entry.regionalCadence} · {entry.accessMode === 'audio' ? 'Text + Audio' : 'Text Only'}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={async () => {
                      if (!profile) return;
                      await removeOfflineEntry(profile.uid, entry.bookId);
                      await onOfflineUpdated();
                    }}
                    className="p-1.5 text-[#787066] hover:text-[#991B1B] cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="lg:col-span-7 bg-white border border-[#E2DACB] p-6 space-y-4">
          <div className="flex items-center justify-between border-b border-[#E2DACB] pb-3">
            <h2 className="font-display text-lg font-medium text-[#1C1917]">
              Token Transaction Ledger
            </h2>
            <Wallet className="w-4 h-4 text-[#787066]" />
          </div>
          {transactions.length === 0 ? (
            <p className="text-xs text-[#575049]">
              {profile ? 'No transactions recorded yet.' : 'Sign in to view your token ledger.'}
            </p>
          ) : (
            <div className="divide-y divide-[#E2DACB] text-xs">
              {transactions.map((tx) => (
                <div key={tx.id} className="py-2.5 flex items-center justify-between gap-4">
                  <div>
                    <p className="font-medium text-[#1C1917]">{tx.description}</p>
                    <p className="text-[#787066] font-mono-tabular">{tx.reference}</p>
                  </div>
                  <span
                    className={`font-mono-tabular font-medium whitespace-nowrap ${
                      tx.amount >= 0 ? 'text-[#14532D]' : 'text-[#92400E]'
                    }`}
                  >
                    {tx.amount >= 0 ? `+${tx.amount.toFixed(2)}` : tx.amount.toFixed(2)} tok
                  </span>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
};
