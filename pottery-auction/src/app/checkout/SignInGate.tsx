'use client';

import { useState } from 'react';
import AuthModal from '@/components/auth/AuthModal';
import ReceiptPage from '@/components/theme/receipt/ReceiptPage';
import ReceiptChrome from '@/components/theme/receipt/ReceiptChrome';
import ReceiptFooterChrome from '@/components/theme/receipt/ReceiptFooterChrome';
import { useTheme } from '@/contexts/ThemeContext';

interface Props {
  sku: string;
}

export default function SignInGate({ sku }: Props) {
  const [showAuth, setShowAuth] = useState(false);
  const { theme } = useTheme();

  if (theme === 'garden') {
    return (
      <ReceiptPage>
        <ReceiptChrome />
        <div className="garden-notice">
          <h1 className="garden-notice-title">sign in to take it home</h1>
          <p>so tor knows who it&apos;s going to and where to ship it. it only takes a second, and you&apos;ll come right back here.</p>
          <button className="receipt-action-btn" onClick={() => setShowAuth(true)}>sign in</button>
        </div>
        <ReceiptFooterChrome barcodeSeed={`CHECKOUT-${sku}`} />
        <AuthModal isOpen={showAuth} onClose={() => setShowAuth(false)} />
      </ReceiptPage>
    );
  }

  return (
    <ReceiptPage>
      <ReceiptChrome />
      <div className="receipt-section-bar" style={{ margin: '18px 0 4px' }}>
        <span>CHECKOUT</span>
        <span className="receipt-section-bar-count">{sku.toUpperCase()}</span>
      </div>
      <div className="py-6 text-center" style={{ lineHeight: 1.8 }}>
        <div className="receipt-stamp-badge" style={{ fontSize: 14, transform: 'rotate(-2deg)' }}>
          SIGN IN REQUIRED
        </div>
        <div style={{ fontSize: 11, color: 'var(--ink-muted)', marginTop: 12 }}>
          PLEASE SIGN IN TO COMPLETE YOUR PURCHASE.
        </div>
        <div style={{ marginTop: 16 }}>
          <button className="receipt-action-btn" onClick={() => setShowAuth(true)}>
            SIGN IN TO CONTINUE
          </button>
        </div>
      </div>
      <ReceiptFooterChrome barcodeSeed={`CHECKOUT-${sku}`} />
      <AuthModal isOpen={showAuth} onClose={() => setShowAuth(false)} />
    </ReceiptPage>
  );
}
