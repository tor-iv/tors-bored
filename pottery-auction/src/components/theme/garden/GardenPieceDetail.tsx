'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import ReceiptPage from '@/components/theme/receipt/ReceiptPage';
import ReceiptChrome from '@/components/theme/receipt/ReceiptChrome';
import ReceiptFooterChrome from '@/components/theme/receipt/ReceiptFooterChrome';
import ReceiptPhotoFrame from '@/components/theme/receipt/ReceiptPhotoFrame';

// Garden take on the piece page: the pot and the one thing you can do with
// it (bid or buy) sit side by side up top; the details read like a note card
// below. Same data as ReceiptPieceDetail, plainer words.

interface BidRow {
  id: string;
  amount: number | null;
  status: string | null;
  created_at: Date | null;
  user_id: string | null;
}

interface Props {
  item: {
    title: string;
    description: string | null;
    images: string[];
    starting_bid: number | null;
    current_bid: number | null;
    buy_now_price: number | null;
    dimensions: unknown;
    techniques: string[];
    weight: number | null;
  };
  auction: {
    end_date: Date | string | null;
    extended_end_date: Date | string | null;
  } | null;
  bids: BidRow[];
  sku: string;
  isSold: boolean;
  isReserved: boolean;
  isAuction: boolean;
  isBuyNow: boolean;
  auctionActive: boolean;
  reserveMet: boolean;
}

const money = (v: number | null | undefined) => (v == null ? '—' : `$${Number(v).toFixed(2)}`);

/** "2 days 4 hrs left", ticking; empty on the server so hydration matches. */
function TimeLeft({ end }: { end: Date | string | null | undefined }) {
  const [label, setLabel] = useState('');
  useEffect(() => {
    if (!end) return;
    const tick = () => {
      const ms = new Date(end).getTime() - Date.now();
      if (ms <= 0) return setLabel('bidding closed');
      const d = Math.floor(ms / 86_400_000);
      const h = Math.floor((ms % 86_400_000) / 3_600_000);
      const m = Math.floor((ms % 3_600_000) / 60_000);
      setLabel(d > 0 ? `${d} day${d === 1 ? '' : 's'} ${h} hr left` : h > 0 ? `${h} hr ${m} min left` : `${m} min left, hurry`);
    };
    tick();
    const iv = setInterval(tick, 30_000);
    return () => clearInterval(iv);
  }, [end]);
  return <span className="garden-time-left">{label || ' '}</span>;
}

function dims(d: unknown): string | null {
  if (!d || typeof d !== 'object' || Array.isArray(d)) return null;
  const r = d as Record<string, unknown>;
  const parts = [r.height && `${r.height}" tall`, r.width && `${r.width}" wide`, r.depth && `${r.depth}" deep`].filter(Boolean);
  return parts.length ? parts.join(' · ') : null;
}

export default function GardenPieceDetail({
  item, auction, bids, sku, isSold, isReserved, isAuction, isBuyNow, auctionActive, reserveMet,
}: Props) {
  const price = isAuction ? (item.current_bid ?? item.starting_bid) : item.buy_now_price;
  const priceLabel = isAuction ? (item.current_bid ? 'current bid' : 'starting bid') : 'price';
  const size = dims(item.dimensions);

  return (
    <ReceiptPage>
      <ReceiptChrome />

      <div className="garden-piece">
        <ReceiptPhotoFrame
          src={item.images?.[0]}
          alt={item.title}
          title={item.title}
          size="lg"
          stamp={isSold ? { label: 'sold', variant: 'red', rotate: -1 } : undefined}
        />

        <div className="garden-piece-info">
          <h1 className="garden-piece-title">{item.title}</h1>
          {item.techniques?.length > 0 && (
            <ul className="garden-chips">
              {item.techniques.map((t) => <li key={t}>{t.toLowerCase()}</li>)}
            </ul>
          )}

          <div className="garden-price-card">
            <div className="garden-price-label">{priceLabel}</div>
            <div className="garden-price">{money(price)}</div>
            {isAuction && (
              <div className="garden-price-meta">
                {auctionActive ? <TimeLeft end={auction?.extended_end_date ?? auction?.end_date} /> : <span className="garden-time-left">bidding closed</span>}
                <span>{bids.length} {bids.length === 1 ? 'bid' : 'bids'}</span>
              </div>
            )}
            {isAuction && auctionActive && !reserveMet && (
              <p className="garden-note">the reserve hasn&apos;t been met yet</p>
            )}

            {isSold ? (
              <p className="garden-note">this one found a home</p>
            ) : isReserved ? (
              <p className="garden-note">someone&apos;s checking out with this one. check back soon</p>
            ) : isAuction && auctionActive ? (
              <Link href={`/auctions#lot-${sku}`} className="receipt-action-btn garden-cta">place a bid</Link>
            ) : isBuyNow ? (
              <Link href={`/checkout?sku=${sku}`} className="receipt-action-btn garden-cta">buy it now</Link>
            ) : null}
          </div>
          <Link href="/browse" className="receipt-view-item-link">&larr; keep browsing</Link>
        </div>
      </div>

      <div className="receipt-section-bar" style={{ margin: '30px 0 10px' }}>
        <span>about this piece</span>
      </div>
      {item.description && <p className="garden-desc">{item.description}</p>}
      <dl className="garden-specs">
        {size && (<><dt>size</dt><dd>{size}</dd></>)}
        {item.weight ? (<><dt>weight</dt><dd>{item.weight} oz</dd></>) : null}
        {isAuction && (<><dt>opening bid</dt><dd>{money(item.starting_bid)}</dd></>)}
        <dt>lot</dt><dd>{sku.toLowerCase()}</dd>
      </dl>

      {isAuction && bids.length > 0 && (
        <>
          <div className="receipt-section-bar" style={{ margin: '28px 0 10px' }}>
            <span>bids so far</span>
            <span className="receipt-section-bar-count">{bids.length}</span>
          </div>
          <ol className="garden-bids">
            {bids.map((b, i) => (
              <li key={b.id} className={i === 0 ? 'top' : undefined}>
                <span>{b.created_at ? new Date(b.created_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) : ''}</span>
                <span className="leader" />
                <span className="garden-bid-amt">{money(b.amount)}</span>
                {i === 0 && <span className="garden-bid-top">leading</span>}
              </li>
            ))}
          </ol>
        </>
      )}

      <ReceiptFooterChrome barcodeSeed={sku} />
    </ReceiptPage>
  );
}
