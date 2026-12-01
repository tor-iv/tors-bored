'use client';

import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { modalOverlay, modalContent } from '@/lib/animation-variants';
import ReceiptDivider from '@/components/theme/receipt/ReceiptDivider';
import { useTheme } from '@/contexts/ThemeContext';

// Raw API item shape (snake_case from DB)
export interface RawItem {
  id: string;
  auction_id: string;
  title: string;
  description: string;
  images: string[];
  starting_bid: number | null;
  current_bid: number | null;
  highest_bidder: string | null;
  sku: string | null;
  listing_type: string;
  techniques?: string[];
  featured?: boolean;
}

interface BidModalProps {
  isOpen: boolean;
  onClose: () => void;
  item: RawItem | null;
  onSubmitBid: (amount: number) => Promise<void>;
  bidError?: string | null;
  /** Pre-fill from the bid slip's inline amount input. */
  prefillAmount?: number | null;
}

export default function BidModal({ isOpen, onClose, item, onSubmitBid, bidError, prefillAmount }: BidModalProps) {
  const [bidAmount, setBidAmount] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');
  const { theme } = useTheme();
  const isGarden = theme === 'garden';

  // Reset state when item changes or modal opens
  useEffect(() => {
    if (isOpen) {
      setBidAmount(prefillAmount != null ? String(prefillAmount) : '');
      setError('');
    }
  }, [isOpen, item?.id, prefillAmount]);

  // Propagate external bid errors (e.g. 400 with minimum_bid)
  useEffect(() => {
    if (bidError) setError(bidError);
  }, [bidError]);

  if (!item) return null;

  const currentBid = item.current_bid ?? item.starting_bid ?? 0;
  const minBid = item.current_bid ? item.current_bid + 5 : (item.starting_bid ?? 1);
  const suggestedBids = [minBid, minBid + 10, minBid + 25, minBid + 50];

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const amount = parseFloat(bidAmount);
    if (isNaN(amount) || amount < minBid) {
      setError(isGarden ? `the lowest bid you can place is $${minBid.toFixed(2)}` : `MINIMUM BID IS $${minBid.toFixed(2)}`);
      return;
    }
    setIsLoading(true);
    setError('');
    try {
      await onSubmitBid(amount);
      // onClose is called by parent on success
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'failed to place bid';
      setError(isGarden ? msg.toLowerCase() : msg.toUpperCase());
    } finally {
      setIsLoading(false);
    }
  }

  const txCode = `BID-${item.sku ?? item.id.slice(0, 8).toUpperCase()}`;
  const now = new Date().toLocaleDateString('en-US', { month: '2-digit', day: '2-digit', year: '2-digit' });

  return (
    <AnimatePresence>
      {isOpen && (
        <>
          <motion.div
            variants={modalOverlay}
            initial="hidden"
            animate="visible"
            exit="hidden"
            className="fixed inset-0 z-50"
            style={{ backgroundColor: isGarden ? 'rgba(31,28,23,0.45)' : 'rgba(26,26,26,0.65)' }}
            onClick={onClose}
          />
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div
              variants={modalContent}
              initial="hidden"
              animate="visible"
              exit="hidden"
              className="receipt-modal w-full max-w-sm"
              style={{ transform: isGarden ? undefined : 'rotate(-0.3deg)' }}
              onClick={(e) => e.stopPropagation()}
            >
              {isGarden ? (
                <form onSubmit={handleSubmit} className="garden-bidslip" noValidate>
                  <div className="garden-bidslip-kicker">your bid on</div>
                  <h2 className="garden-bidslip-title">{item.title}</h2>
                  <div className="garden-bidslip-row">
                    <div>
                      <div className="garden-price-label">current bid</div>
                      <div className="garden-bidslip-num">{item.current_bid ? `$${currentBid.toFixed(2)}` : 'no bids yet'}</div>
                    </div>
                    <div>
                      <div className="garden-price-label">you can bid from</div>
                      <div className="garden-bidslip-num is-min">${minBid.toFixed(2)}</div>
                    </div>
                  </div>

                  <label className="garden-bidslip-label" htmlFor="garden-bid-amount">how much?</label>
                  <div className="garden-bidslip-input">
                    <span aria-hidden>$</span>
                    <input
                      id="garden-bid-amount"
                      type="number"
                      inputMode="decimal"
                      value={bidAmount}
                      onChange={(e) => { setBidAmount(e.target.value); setError(''); }}
                      placeholder={minBid.toFixed(2)}
                      min={minBid}
                      step="0.01"
                      required
                    />
                  </div>
                  <div className="garden-bidslip-quick" role="group" aria-label="quick amounts">
                    {suggestedBids.map((amount) => (
                      <button
                        key={amount}
                        type="button"
                        aria-pressed={parseFloat(bidAmount) === amount}
                        onClick={() => { setBidAmount(amount.toFixed(2)); setError(''); }}
                      >
                        ${amount}
                      </button>
                    ))}
                  </div>

                  {error && <p className="garden-note" role="alert">{error}</p>}

                  <button type="submit" disabled={isLoading} className="receipt-action-btn garden-cta">
                    {isLoading
                      ? 'placing it…'
                      : parseFloat(bidAmount) >= minBid
                        ? `bid $${parseFloat(bidAmount).toFixed(2)}`
                        : 'place my bid'}
                  </button>
                  <p className="garden-bidslip-fine">
                    if you win, the card on file is charged when bidding closes. all sales are final.
                  </p>
                  <button type="button" onClick={onClose} className="garden-bidslip-cancel">never mind</button>
                </form>
              ) : (
              <div className="receipt-strip-content py-4 space-y-3">
                {/* Ticket header */}
                <div className="text-center space-y-1">
                  <div
                    className="text-[0.625rem] uppercase tracking-widest"
                    style={{ color: 'var(--ink-muted)', fontFamily: 'var(--font-display)' }}
                  >
                    TOR&apos;S BORED POTTERY CO.
                  </div>
                  <div
                    className="receipt-stamp text-[1.125rem] font-bold uppercase tracking-wide"
                    style={{ fontFamily: 'var(--font-stamp)', color: 'var(--ink)' }}
                  >
                    BID SLIP
                  </div>
                  <div
                    className="text-[0.6875rem] uppercase"
                    style={{ color: 'var(--ink-muted)', fontFamily: 'var(--font-display)' }}
                  >
                    {txCode} &nbsp;·&nbsp; {now}
                  </div>
                </div>

                <ReceiptDivider variant="decorative" />

                {/* Item info */}
                <div className="space-y-1">
                  <div
                    className="text-[0.75rem] uppercase font-bold"
                    style={{ fontFamily: 'var(--font-display)', color: 'var(--ink)' }}
                  >
                    LOT: {item.title.toUpperCase()}
                  </div>
                  {item.sku && (
                    <div className="receipt-polaroid-sku">SKU: {item.sku}</div>
                  )}
                </div>

                <ReceiptDivider variant="minor" />

                {/* Current bid info */}
                <div className="space-y-1">
                  <div className="receipt-line-item text-[0.75rem]" style={{ fontFamily: 'var(--font-display)', color: 'var(--ink-muted)' }}>
                    <span className="uppercase">CURRENT BID</span>
                    <span className="leader" />
                    <span className="receipt-price font-bold" style={{ color: 'var(--ink)' }}>
                      ${currentBid.toFixed(2)}
                    </span>
                  </div>
                  <div className="receipt-line-item text-[0.75rem]" style={{ fontFamily: 'var(--font-display)', color: 'var(--ink-muted)' }}>
                    <span className="uppercase">MINIMUM BID</span>
                    <span className="leader" />
                    <span className="receipt-price font-bold" style={{ color: 'var(--accent)' }}>
                      ${minBid.toFixed(2)}
                    </span>
                  </div>
                  {item.highest_bidder && (
                    <div className="receipt-line-item text-[0.75rem]" style={{ fontFamily: 'var(--font-display)', color: 'var(--ink-muted)' }}>
                      <span className="uppercase">HIGH BIDDER</span>
                      <span className="leader" />
                      <span style={{ color: 'var(--ink)' }}>{item.highest_bidder.slice(0, 12).toUpperCase()}</span>
                    </div>
                  )}
                </div>

                <ReceiptDivider variant="major" />

                {/* Bid form */}
                <form onSubmit={handleSubmit} className="space-y-3">
                  <div>
                    <label
                      className="block text-[0.6875rem] uppercase tracking-wider mb-1"
                      style={{ fontFamily: 'var(--font-display)', color: 'var(--ink-muted)' }}
                    >
                      YOUR BID AMOUNT
                    </label>
                    <div className="flex items-center gap-1">
                      <span
                        className="text-[0.875rem] font-bold"
                        style={{ fontFamily: 'var(--font-display)', color: 'var(--ink-muted)' }}
                      >
                        $
                      </span>
                      <input
                        type="number"
                        value={bidAmount}
                        onChange={(e) => { setBidAmount(e.target.value); setError(''); }}
                        className="receipt-input receipt-price flex-1"
                        placeholder={minBid.toFixed(2)}
                        min={minBid}
                        step="0.01"
                        required
                        style={{ fontSize: '1rem', fontWeight: '700' }}
                      />
                    </div>
                  </div>

                  {/* Quick bid suggestions */}
                  <div>
                    <div
                      className="text-[0.6875rem] uppercase mb-2"
                      style={{ fontFamily: 'var(--font-display)', color: 'var(--ink-muted)' }}
                    >
                      QUICK AMOUNTS:
                    </div>
                    <div className="grid grid-cols-4 gap-1">
                      {suggestedBids.map((amount) => (
                        <button
                          key={amount}
                          type="button"
                          onClick={() => setBidAmount(amount.toFixed(2))}
                          className="text-[0.625rem] py-1 border border-current uppercase hover:bg-[var(--ink)] hover:text-[var(--bg)] transition-colors"
                          style={{ fontFamily: 'var(--font-display)', color: 'var(--ink-muted)' }}
                        >
                          ${amount}
                        </button>
                      ))}
                    </div>
                  </div>

                  {error && (
                    <div
                      className="text-[0.75rem] uppercase py-1"
                      style={{ color: 'var(--error)', fontFamily: 'var(--font-display)' }}
                    >
                      {error}
                    </div>
                  )}

                  <ReceiptDivider variant="minor" />

                  <div
                    className="text-[0.5rem] uppercase leading-relaxed"
                    style={{ color: 'var(--ink-muted)', fontFamily: 'var(--font-display)' }}
                  >
                    BY PLACING A BID, YOU AUTHORIZE PAYMENT IF YOU WIN.
                    ALL SALES ARE FINAL. NO REFUNDS.
                  </div>

                  <button
                    type="submit"
                    disabled={isLoading}
                    className="receipt-stamp w-full py-3 text-[0.875rem] uppercase tracking-widest border border-current"
                    style={{
                      fontFamily: 'var(--font-stamp)',
                      color: isLoading ? 'var(--ink-muted)' : 'var(--ink)',
                      transform: 'rotate(-0.5deg)',
                      boxShadow: isLoading ? 'none' : '3px 3px 0 var(--ink)',
                      cursor: isLoading ? 'not-allowed' : 'pointer',
                    }}
                  >
                    {isLoading ? '[ SUBMITTING... ]' : '[ PLACE BID ]'}
                  </button>

                  <button
                    type="button"
                    onClick={onClose}
                    className="w-full text-center text-[0.625rem] uppercase"
                    style={{ color: 'var(--ink-muted)', fontFamily: 'var(--font-display)' }}
                  >
                    CANCEL / CLOSE
                  </button>
                </form>
              </div>
              )}
            </motion.div>
          </div>
        </>
      )}
    </AnimatePresence>
  );
}
