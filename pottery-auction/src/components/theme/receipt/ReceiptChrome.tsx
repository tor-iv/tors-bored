'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import ReceiptNav from './ReceiptNav';
import { useTheme } from '@/contexts/ThemeContext';
import { VaseDoodle, BowlsDoodle, MugDoodle, Swash } from '@/components/theme/garden/GardenDoodles';

/** Ticking DATE + CASHIER row. Hydration-safe: the timestamp is empty on the
 *  server and on the first client paint; the interval starts in an effect. */
function ReceiptDateCashierRow() {
  const [time, setTime] = useState('');

  useEffect(() => {
    const p = (n: number) => String(n).padStart(2, '0');
    const tick = () => {
      const d = new Date();
      setTime(
        `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`,
      );
    };
    tick();
    const iv = setInterval(tick, 1000);
    return () => clearInterval(iv);
  }, []);

  return (
    <div className="receipt-date-row">
      <span>
        DATE: {time}
        <span className="receipt-blink-cursor">▌</span>
      </span>
      <span>
        CASHIER: <span className="receipt-cashier">Tor</span>
      </span>
    </div>
  );
}

/** Top-of-paper chrome shared by every receipt page: printed nav, masthead,
 *  date/cashier row. Sits inside .receipt-strip-content. */
/** Garden masthead: handwritten logo, and on the home page a big hero with
 *  pottery doodles (mirrors the dinners site). */
function GardenMasthead() {
  const pathname = usePathname();
  const isHome = pathname === '/';
  return (
    <>
      <div className="garden-logo-row">
        <Link href="/" className="garden-logo">
          tor&apos;s <span>bored</span> the auction
        </Link>
      </div>
      {isHome && (
        <div className="garden-hero">
          <VaseDoodle className="garden-doodle garden-doodle--vase" />
          <BowlsDoodle className="garden-doodle garden-doodle--bowls" />
          <MugDoodle className="garden-doodle garden-doodle--mug" />
          <h1>
            handmade pots,
            <br />
            <em>going, going&hellip;</em>
          </h1>
          <p>thrown, glazed and fired by tor. bid on one, or just take it home.</p>
          <Swash className="garden-swash" />
        </div>
      )}
    </>
  );
}

export default function ReceiptChrome() {
  const { theme } = useTheme();
  if (theme === 'garden') {
    return (
      <>
        <GardenMasthead />
        <ReceiptNav />
      </>
    );
  }
  return (
    <>
      <ReceiptNav />
      <div className="receipt-masthead">
        <div className="receipt-masthead-title">TOR&apos;S POTTERY STUDIO</div>
        <div className="receipt-masthead-subtitle">★ EST. BROOKLYN, NY ★</div>
      </div>
      <ReceiptDateCashierRow />
    </>
  );
}
