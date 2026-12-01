import Link from 'next/link';
import ReceiptPage from '@/components/theme/receipt/ReceiptPage';
import ReceiptChrome from '@/components/theme/receipt/ReceiptChrome';
import ReceiptFooterChrome from '@/components/theme/receipt/ReceiptFooterChrome';
import ReceiptPhotoFrame from '@/components/theme/receipt/ReceiptPhotoFrame';

// Garden checkout pieces. Server-safe (no hooks) so the checkout and confirm
// pages can render them directly.

export function GardenShell({ seed, children }: { seed: string; children: React.ReactNode }) {
  return (
    <ReceiptPage>
      <ReceiptChrome />
      {children}
      <ReceiptFooterChrome barcodeSeed={seed} />
    </ReceiptPage>
  );
}

/** A friendly dead end: big line, one sentence, one way out. */
export function GardenNotice({
  title,
  body,
  href = '/browse',
  cta = 'keep browsing',
  image,
  stamp,
}: {
  title: string;
  body: string;
  href?: string;
  cta?: string;
  image?: { src?: string; alt: string };
  stamp?: string;
}) {
  return (
    <GardenShell seed={title}>
      <div className="garden-notice">
        {image && (
          <div className="garden-notice-photo">
            <ReceiptPhotoFrame
              src={image.src}
              alt={image.alt}
              title={image.alt}
              size="lg"
              stamp={stamp ? { label: stamp, variant: 'red', rotate: -2 } : undefined}
            />
          </div>
        )}
        <h1 className="garden-notice-title">{title}</h1>
        <p>{body}</p>
        <Link href={href} className="receipt-action-btn">{cta}</Link>
      </div>
    </GardenShell>
  );
}

/** Left column of checkout: the pot you're taking home. */
export function GardenCheckoutPot({ title, image, price, sku }: { title: string; image?: string; price: number; sku: string }) {
  return (
    <aside className="garden-co-pot">
      <div className="garden-bidslip-kicker">you&apos;re taking home</div>
      <ReceiptPhotoFrame src={image} alt={title} title={title} size="lg" />
      <h1 className="garden-co-title">{title}</h1>
      <div className="garden-co-price">${price.toFixed(2)}</div>
      <Link href={`/piece/${sku}`} className="receipt-view-item-link">&larr; back to the pot</Link>
    </aside>
  );
}
