import { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import {
  Check,
  Clock,
  Copy,
  CreditCard,
  ExternalLink,
  KeyRound,
  Landmark,
  Printer,
  Receipt,
  Settings2,
  ShieldAlert,
  Smartphone,
  Wallet,
} from 'lucide-react';
import type { DamageAnalysisResult } from '../types/autobody';

interface PaymentCenterProps {
  analysis: DamageAnalysisResult | null;
}

type PaymentRail =
  | 'card'
  | 'wire'
  | 'paypal'
  | 'venmo'
  | 'cashapp'
  | 'zelle'
  | 'tap'
  | 'cash_check';
type DepositOption = '0' | '25' | '50' | '100' | 'custom';

interface ShopHandles {
  paypalHandle: string;
  venmoHandle: string;
  cashAppTag: string;
  zelleAccount: string;
  cardCheckoutUrl: string;
  bankName: string;
  bankAccountHolder: string;
  routingNumber: string;
  accountNumber: string;
  swiftCode: string;
  applePayPhone: string;
}

interface RecordedPayment {
  id: string;
  customerName: string;
  method: string;
  amount: number;
  reference: string;
  timestamp: string;
}

function sanitizeHandle(raw: string): string {
  return raw.replace(/[^a-zA-Z0-9._-]/g, '');
}

export function PaymentCenter({ analysis }: PaymentCenterProps) {
  const [laborRate, setLaborRate] = useState<number>(125);
  const [materialsRatePerPaintHr, setMaterialsRatePerPaintHr] = useState<number>(48);
  const [depositOption, setDepositOption] = useState<DepositOption>('50');
  const [customChargeAmount, setCustomChargeAmount] = useState<string>('250');

  // Storage Fee & Vehicle Hold Policy State
  const [gracePeriodDays, setGracePeriodDays] = useState<number>(14);
  const [dailyStorageRate, setDailyStorageRate] = useState<number>(45);
  const [daysInShop, setDaysInShop] = useState<number>(0);
  const [includeStorageInInvoice, setIncludeStorageInInvoice] = useState<boolean>(true);
  const [keysHeldAtShop, setKeysHeldAtShop] = useState<boolean>(true);
  const [policyAcknowledged, setPolicyAcknowledged] = useState<boolean>(false);
  const [customerSignature, setCustomerSignature] = useState<string>('');

  const [selectedRail, setSelectedRail] = useState<PaymentRail>('card');
  const [selectedCardBrand, setSelectedCardBrand] = useState<string>('Visa');
  const [selectedTransferType, setSelectedTransferType] = useState<'wire' | 'ach'>('wire');
  const [selectedOfflineType, setSelectedOfflineType] = useState<string>('Cash');
  const [showHandleEditor, setShowHandleEditor] = useState<boolean>(false);
  const [handles, setHandles] = useState<ShopHandles>({
    paypalHandle: 'MarqueCollision',
    venmoHandle: 'MarqueCollision',
    cashAppTag: 'MarqueCollision',
    zelleAccount: 'payments@marquecollision.com',
    cardCheckoutUrl: '',
    bankName: 'Enter Your Bank Name',
    bankAccountHolder: 'Marque Collision & Refinish LLC',
    routingNumber: '000000000',
    accountNumber: 'Enter Account #',
    swiftCode: '',
    applePayPhone: '(555) 010-2026',
  });

  const [copiedField, setCopiedField] = useState<string | null>(null);
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [customerName, setCustomerName] = useState<string>('');
  const [txReference, setTxReference] = useState<string>('');
  const [payments, setPayments] = useState<RecordedPayment[]>([]);

  const totalManHours = analysis?.totalLaborHours ?? 8.5;
  const paintManHours = analysis?.paintManHours ?? 3.5;

  const laborTotal = totalManHours * laborRate;
  const materialsAllowance = paintManHours * materialsRatePerPaintHr;
  const baseRepairSubtotal = Math.round((laborTotal + materialsAllowance) * 100) / 100;

  const totalPaid = payments.reduce((sum, p) => sum + p.amount, 0);
  const isPaidInFullWithoutStorage = totalPaid >= baseRepairSubtotal && baseRepairSubtotal > 0;
  const halfPaymentThreshold = Math.round(baseRepairSubtotal * 0.5 * 100) / 100;
  const halfPaymentRemaining = Math.max(
    0,
    Math.round((halfPaymentThreshold - totalPaid) * 100) / 100
  );
  const hasMetHalfPayment = totalPaid >= halfPaymentThreshold && baseRepairSubtotal > 0;

  // Storage fees apply after grace period (default 14 days / 2 weeks) when full payment is not settled
  const billableStorageDays = isPaidInFullWithoutStorage
    ? 0
    : Math.max(0, daysInShop - gracePeriodDays);
  const accruedStorageFee = includeStorageInInvoice
    ? Math.round(billableStorageDays * dailyStorageRate * 100) / 100
    : 0;
  const daysRemainingInGrace = Math.max(0, gracePeriodDays - daysInShop);

  const estimatedInvoiceTotal =
    Math.round((baseRepairSubtotal + accruedStorageFee) * 100) / 100;
  const remainingBalance = Math.max(
    0,
    Math.round((estimatedInvoiceTotal - totalPaid) * 100) / 100
  );

  const amountDueNow =
    depositOption === '0'
      ? 0
      : depositOption === 'custom'
        ? Math.max(0, Number(customChargeAmount) || 0)
        : depositOption === '100'
          ? remainingBalance
          : Math.round(estimatedInvoiceTotal * (Number(depositOption) / 100) * 100) / 100;

  const invoiceCode = `DIAZ-${String(Math.round(estimatedInvoiceTotal)).padStart(4, '0')}`;

  const cleanPaypal = sanitizeHandle(handles.paypalHandle) || 'MarqueCollision';
  const cleanVenmo = sanitizeHandle(handles.venmoHandle) || 'MarqueCollision';
  const cleanCashApp = sanitizeHandle(handles.cashAppTag) || 'MarqueCollision';

  const getPaymentUrl = (rail: PaymentRail): string | null => {
    const formattedAmt = amountDueNow.toFixed(2);
    if (rail === 'paypal') {
      return `https://www.paypal.com/paypalme/${encodeURIComponent(cleanPaypal)}/${formattedAmt}`;
    }
    if (rail === 'venmo') {
      return `https://venmo.com/${encodeURIComponent(cleanVenmo)}?txn=pay&amount=${encodeURIComponent(formattedAmt)}&note=${encodeURIComponent(`Marque Collision ${invoiceCode}`)}`;
    }
    if (rail === 'cashapp') {
      return `https://cash.app/$${encodeURIComponent(cleanCashApp)}/${formattedAmt}`;
    }
    if (rail === 'card' && handles.cardCheckoutUrl.trim()) {
      const trimmed = handles.cardCheckoutUrl.trim();
      if (/^https?:\/\//i.test(trimmed)) return trimmed;
    }
    return null;
  };

  const activePaymentUrl = getPaymentUrl(selectedRail);
  const wireSummaryText = [
    `Marque Collision & Refinish — ${selectedTransferType === 'wire' ? 'Domestic Bank Wire' : 'ACH Bank Transfer'}`,
    `Amount: $${amountDueNow.toFixed(2)}`,
    `Reference / Memo: ${invoiceCode}`,
    `Bank Name: ${handles.bankName}`,
    `Beneficiary: ${handles.bankAccountHolder}`,
    `Routing #: ${handles.routingNumber}`,
    `Account #: ${handles.accountNumber}`,
    handles.swiftCode.trim() ? `SWIFT / BIC: ${handles.swiftCode.trim()}` : '',
  ]
    .filter(Boolean)
    .join('\n');

  const qrPayload =
    activePaymentUrl ||
    (selectedRail === 'wire'
      ? wireSummaryText
      : selectedRail === 'tap'
        ? `Marque Collision Tap-to-Pay (${handles.applePayPhone}) | Amount: $${amountDueNow.toFixed(2)} | Ref: ${invoiceCode}`
        : selectedRail === 'card'
          ? `Marque Collision Credit/Debit Card | Amount: $${amountDueNow.toFixed(2)} | Ref: ${invoiceCode}`
          : selectedRail === 'cash_check'
            ? `Marque Collision ${selectedOfflineType} | Payable to: ${handles.bankAccountHolder} | Amount: $${amountDueNow.toFixed(2)} | Ref: ${invoiceCode}`
            : `Zelle:${handles.zelleAccount}|Amount:$${amountDueNow.toFixed(2)}|Memo:${invoiceCode}`);

  useEffect(() => {
    let active = true;
    QRCode.toDataURL(qrPayload, {
      width: 220,
      margin: 1,
      color: { dark: '#111315', light: '#FFFFFF' },
    })
      .then((url) => {
        if (active) setQrDataUrl(url);
      })
      .catch(() => {
        if (active) setQrDataUrl('');
      });
    return () => {
      active = false;
    };
  }, [qrPayload]);

  const handleCopy = async (label: string, value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedField(label);
      setTimeout(() => setCopiedField(null), 1800);
    } catch {
      // Clipboard blocked in some embedded contexts; ignore gracefully
    }
  };

  const handleRecordPayment = () => {
    if (amountDueNow <= 0) return;
    const methodLabel =
      selectedRail === 'paypal'
        ? 'PayPal'
        : selectedRail === 'venmo'
          ? 'Venmo'
          : selectedRail === 'cashapp'
            ? 'Cash App'
            : selectedRail === 'zelle'
              ? 'Zelle'
              : selectedRail === 'wire'
                ? selectedTransferType === 'wire'
                  ? 'Bank Wire'
                  : 'ACH Transfer'
                : selectedRail === 'tap'
                  ? 'Apple / Google Pay'
                  : selectedRail === 'cash_check'
                    ? selectedOfflineType
                    : `Card (${selectedCardBrand})`;

    const entry: RecordedPayment = {
      id: `${Date.now()}`,
      customerName: customerName.trim() || 'Walk-In Customer',
      method: methodLabel,
      amount: amountDueNow,
      reference: txReference.trim() || invoiceCode,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    };

    setPayments((prev) => [entry, ...prev]);
    setTxReference('');
  };

  const railOptions: { id: PaymentRail; label: string; sub: string }[] = [
    { id: 'card', label: 'Credit / Debit', sub: 'Visa · MC · Amex · Disc' },
    { id: 'wire', label: 'Bank Wire / ACH', sub: 'Direct bank transfer' },
    { id: 'tap', label: 'Apple / Google', sub: 'Tap-to-Pay wallet' },
    { id: 'zelle', label: 'Zelle', sub: handles.zelleAccount },
    { id: 'paypal', label: 'PayPal', sub: `paypal.me/${cleanPaypal}` },
    { id: 'venmo', label: 'Venmo', sub: `@${cleanVenmo}` },
    { id: 'cashapp', label: 'Cash App', sub: `$${cleanCashApp}` },
    { id: 'cash_check', label: 'Cash / Check', sub: 'Cashier & Insurance' },
  ];

  return (
    <section id="payments" className="py-14 border-b border-neutral-300/80 bg-white/88">
      <div className="max-w-[1400px] mx-auto px-6">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 mb-8">
          <div>
            <p className="text-xs font-mono text-neutral-500 mb-1.5">
              06. Customer Checkout &amp; Deposits
            </p>
            <h2 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-neutral-950">
              Accept Credit Cards, Bank Wire &amp; Mobile Payments
            </h2>
            <p className="text-sm text-neutral-600 mt-1.5 max-w-2xl">
              Automatically builds an invoice from the scanned man-hours and paint allowance. Configure your Marque Collision payment handles, card link, and bank wire details once to generate instant QR codes and customer receipts.
            </p>
            <p className="text-xs font-mono text-neutral-500 mt-2.5">
              Accepted: Visa · Mastercard · American Express · Discover · Bank Wire / ACH · Apple Pay · Google Pay · PayPal · Venmo · Cash App · Zelle · Cash · Cashier&apos;s Check · Money Order · Insurance Drafts
            </p>
          </div>

          <button
            type="button"
            onClick={() => setShowHandleEditor((v) => !v)}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-neutral-900 bg-[#F6F6F4] hover:bg-neutral-200 border border-neutral-300 rounded-md transition-colors whitespace-nowrap shrink-0 self-start lg:self-auto cursor-pointer"
          >
            <Settings2 className="w-3.5 h-3.5" />
            {showHandleEditor ? 'Hide Shop Payment Accounts' : 'Edit Bank Wire & Handles'}
          </button>
        </div>

        {/* Shop Handle & Bank Wire Configuration Drawer */}
        {showHandleEditor && (
          <div className="mb-8 p-5 bg-[#F6F6F4] border border-neutral-200 rounded-lg space-y-5">
            <div>
              <p className="text-xs font-mono text-neutral-600 mb-3">
                Mobile &amp; Online Payment Handles (used to build links and scannable QR codes):
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-neutral-800 mb-1">
                    PayPal.me Username
                  </label>
                  <input
                    type="text"
                    value={handles.paypalHandle}
                    onChange={(e) =>
                      setHandles((prev) => ({ ...prev, paypalHandle: e.target.value }))
                    }
                    placeholder="DiazCollision"
                    className="w-full px-3 py-2 text-sm bg-white border border-neutral-300 rounded-md focus:outline-none focus:border-neutral-900"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-neutral-800 mb-1">
                    Venmo Handle (without @)
                  </label>
                  <input
                    type="text"
                    value={handles.venmoHandle}
                    onChange={(e) =>
                      setHandles((prev) => ({ ...prev, venmoHandle: e.target.value }))
                    }
                    placeholder="DiazCollision"
                    className="w-full px-3 py-2 text-sm bg-white border border-neutral-300 rounded-md focus:outline-none focus:border-neutral-900"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-neutral-800 mb-1">
                    Cash App $Cashtag
                  </label>
                  <input
                    type="text"
                    value={handles.cashAppTag}
                    onChange={(e) =>
                      setHandles((prev) => ({ ...prev, cashAppTag: e.target.value }))
                    }
                    placeholder="DiazCollision"
                    className="w-full px-3 py-2 text-sm bg-white border border-neutral-300 rounded-md focus:outline-none focus:border-neutral-900"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-neutral-800 mb-1">
                    Zelle Email or Phone
                  </label>
                  <input
                    type="text"
                    value={handles.zelleAccount}
                    onChange={(e) =>
                      setHandles((prev) => ({ ...prev, zelleAccount: e.target.value }))
                    }
                    placeholder="payments@diazcollision.com"
                    className="w-full px-3 py-2 text-sm bg-white border border-neutral-300 rounded-md focus:outline-none focus:border-neutral-900"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-neutral-800 mb-1">
                    Apple Pay / Tap Phone
                  </label>
                  <input
                    type="text"
                    value={handles.applePayPhone}
                    onChange={(e) =>
                      setHandles((prev) => ({ ...prev, applePayPhone: e.target.value }))
                    }
                    placeholder="(555) 010-2026"
                    className="w-full px-3 py-2 text-sm bg-white border border-neutral-300 rounded-md focus:outline-none focus:border-neutral-900"
                  />
                </div>
              </div>
            </div>

            <div className="pt-4 border-t border-neutral-200">
              <p className="text-xs font-mono text-neutral-600 mb-3">
                Bank Wire / ACH &amp; Online Credit Card Link (session-only, never stored in browser storage):
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-neutral-800 mb-1">
                    Bank Name
                  </label>
                  <input
                    type="text"
                    value={handles.bankName}
                    onChange={(e) =>
                      setHandles((prev) => ({ ...prev, bankName: e.target.value }))
                    }
                    placeholder="e.g. Chase / Wells Fargo / Bank of America"
                    className="w-full px-3 py-2 text-sm bg-white border border-neutral-300 rounded-md focus:outline-none focus:border-neutral-900"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-neutral-800 mb-1">
                    Account Holder / Beneficiary
                  </label>
                  <input
                    type="text"
                    value={handles.bankAccountHolder}
                    onChange={(e) =>
                      setHandles((prev) => ({ ...prev, bankAccountHolder: e.target.value }))
                    }
                    placeholder="Marque Collision & Refinish LLC"
                    className="w-full px-3 py-2 text-sm bg-white border border-neutral-300 rounded-md focus:outline-none focus:border-neutral-900"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-neutral-800 mb-1">
                    Online Card Link (Square / Stripe / Clover)
                  </label>
                  <input
                    type="url"
                    value={handles.cardCheckoutUrl}
                    onChange={(e) =>
                      setHandles((prev) => ({ ...prev, cardCheckoutUrl: e.target.value }))
                    }
                    placeholder="https://square.link/u/your-shop"
                    className="w-full px-3 py-2 text-sm bg-white border border-neutral-300 rounded-md focus:outline-none focus:border-neutral-900"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-neutral-800 mb-1">
                    ABA Routing Number (Wire / ACH)
                  </label>
                  <input
                    type="text"
                    value={handles.routingNumber}
                    onChange={(e) =>
                      setHandles((prev) => ({ ...prev, routingNumber: e.target.value }))
                    }
                    placeholder="9-digit routing number"
                    className="w-full px-3 py-2 text-sm font-mono tabular-nums bg-white border border-neutral-300 rounded-md focus:outline-none focus:border-neutral-900"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-neutral-800 mb-1">
                    Account Number
                  </label>
                  <input
                    type="text"
                    value={handles.accountNumber}
                    onChange={(e) =>
                      setHandles((prev) => ({ ...prev, accountNumber: e.target.value }))
                    }
                    placeholder="Business checking account #"
                    className="w-full px-3 py-2 text-sm font-mono tabular-nums bg-white border border-neutral-300 rounded-md focus:outline-none focus:border-neutral-900"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-neutral-800 mb-1">
                    SWIFT / BIC Code (Optional)
                  </label>
                  <input
                    type="text"
                    value={handles.swiftCode}
                    onChange={(e) =>
                      setHandles((prev) => ({ ...prev, swiftCode: e.target.value }))
                    }
                    placeholder="For international wires"
                    className="w-full px-3 py-2 text-sm font-mono bg-white border border-neutral-300 rounded-md focus:outline-none focus:border-neutral-900"
                  />
                </div>
              </div>
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
          {/* Left: Estimate & Deposit Calculator (5 cols) */}
          <div className="lg:col-span-5 bg-[#F6F6F4] border border-neutral-200 rounded-lg p-6 flex flex-col justify-between">
            <div className="space-y-5">
              <div className="flex items-baseline justify-between pb-4 border-b border-neutral-200">
                <div>
                  <p className="text-xs font-mono text-neutral-500">Work Order Estimate</p>
                  <h3 className="font-display text-2xl font-bold text-neutral-950 mt-0.5">
                    {invoiceCode}
                  </h3>
                </div>
                <div className="text-right">
                  <p className="text-xs font-mono text-neutral-500">Total Estimate</p>
                  <p className="font-mono text-2xl font-semibold text-neutral-950 tabular-nums">
                    ${estimatedInvoiceTotal.toFixed(2)}
                  </p>
                </div>
              </div>

              {/* Rate Controls */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-neutral-600 mb-1">
                    Shop Rate ($ / Man-Hr)
                  </label>
                  <input
                    type="number"
                    min={40}
                    max={400}
                    value={laborRate}
                    onChange={(e) => setLaborRate(Math.max(0, Number(e.target.value)))}
                    className="w-full px-3 py-2 text-sm font-mono tabular-nums bg-white border border-neutral-300 rounded-md"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-neutral-600 mb-1">
                    Paint Materials ($ / Paint Hr)
                  </label>
                  <input
                    type="number"
                    min={15}
                    max={250}
                    value={materialsRatePerPaintHr}
                    onChange={(e) =>
                      setMaterialsRatePerPaintHr(Math.max(0, Number(e.target.value)))
                    }
                    className="w-full px-3 py-2 text-sm font-mono tabular-nums bg-white border border-neutral-300 rounded-md"
                  />
                </div>
              </div>

              {/* Line Item Summary */}
              <div className="bg-white border border-neutral-200 rounded-md divide-y divide-neutral-200 text-xs">
                <div className="px-3.5 py-2.5 flex justify-between">
                  <span className="text-neutral-600">
                    Technician Labor ({totalManHours.toFixed(1)} man-hrs)
                  </span>
                  <span className="font-mono font-semibold tabular-nums text-neutral-950">
                    ${laborTotal.toFixed(2)}
                  </span>
                </div>
                <div className="px-3.5 py-2.5 flex justify-between">
                  <span className="text-neutral-600">
                    Coatings &amp; Paint Materials ({paintManHours.toFixed(1)} paint hrs)
                  </span>
                  <span className="font-mono font-semibold tabular-nums text-neutral-950">
                    ${materialsAllowance.toFixed(2)}
                  </span>
                </div>
                {accruedStorageFee > 0 && (
                  <div className="px-3.5 py-2.5 flex justify-between bg-amber-50">
                    <span className="text-amber-900 font-medium">
                      Storage Fees ({billableStorageDays} billable days @ ${dailyStorageRate}/day)
                    </span>
                    <span className="font-mono font-semibold tabular-nums text-[#D9480F]">
                      +${accruedStorageFee.toFixed(2)}
                    </span>
                  </div>
                )}
                <div className="px-3.5 py-2.5 flex justify-between">
                  <span className="text-neutral-600">Payments Recorded</span>
                  <span className="font-mono font-semibold tabular-nums text-emerald-700">
                    -${totalPaid.toFixed(2)}
                  </span>
                </div>
                <div className="px-3.5 py-2.5 flex justify-between bg-neutral-50 font-semibold">
                  <span className="text-neutral-900">Remaining Balance</span>
                  <span className="font-mono tabular-nums text-neutral-950">
                    ${remainingBalance.toFixed(2)}
                  </span>
                </div>
              </div>

              {/* Deposit / Amount Due Selector */}
              <div>
                <p className="text-xs font-mono text-neutral-500 mb-2">
                  Select Amount to Collect Now (Flexible Drop-Off Supported)
                </p>
                <div className="grid grid-cols-3 sm:grid-cols-5 gap-1.5">
                  {(
                    [
                      { id: '0', label: '$0 Drop-Off' },
                      { id: '25', label: '25% Down' },
                      { id: '50', label: '50% Half' },
                      { id: '100', label: '100% Full' },
                      { id: 'custom', label: 'Custom $' },
                    ] as const
                  ).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setDepositOption(opt.id)}
                      className={`px-2 py-2 text-[11px] font-semibold rounded border transition-colors cursor-pointer whitespace-nowrap ${
                        depositOption === opt.id
                          ? 'bg-neutral-950 text-white border-neutral-950'
                          : 'bg-white text-neutral-700 border-neutral-300 hover:border-neutral-500'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>

                {depositOption === '0' && (
                  <p className="mt-2 text-[11px] text-amber-800 bg-amber-50 border border-amber-200 rounded px-2.5 py-1.5">
                    Drop-off without payment today is permitted. Vehicle keys are strictly required to stay at the shop while checked in, and storage fees (${dailyStorageRate}/day) apply after {gracePeriodDays} days ({Math.round(gracePeriodDays / 7)} weeks) if unpaid.
                  </p>
                )}

                {depositOption === 'custom' && (
                  <input
                    type="number"
                    min={1}
                    step="0.01"
                    value={customChargeAmount}
                    onChange={(e) => setCustomChargeAmount(e.target.value)}
                    placeholder="Enter custom payment amount ($)"
                    className="mt-2.5 w-full px-3 py-2 text-sm font-mono tabular-nums bg-white border border-neutral-300 rounded-md"
                  />
                )}
              </div>
            </div>

            <div className="mt-6 pt-4 border-t border-neutral-200 flex items-baseline justify-between">
              <span className="text-xs font-mono text-neutral-600">Amount Due Now</span>
              <span className="font-mono text-3xl font-bold text-[#D9480F] tabular-nums">
                ${amountDueNow.toFixed(2)}
              </span>
            </div>
          </div>

          {/* Right: PayPal / Venmo / Cash App / Zelle Checkout Terminal (7 cols) */}
          <div className="lg:col-span-7 bg-[#111315] text-white border border-neutral-800 rounded-lg p-6 flex flex-col justify-between">
            <div>
              {/* Payment Rail Tabs */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 mb-6">
                {railOptions.map((rail) => {
                  const active = selectedRail === rail.id;
                  return (
                    <button
                      key={rail.id}
                      type="button"
                      onClick={() => setSelectedRail(rail.id)}
                      className={`p-3 rounded-md border text-left transition-colors cursor-pointer ${
                        active
                          ? 'bg-white text-neutral-950 border-white'
                          : 'bg-[#171A1E] text-neutral-200 border-neutral-800 hover:border-neutral-600'
                      }`}
                    >
                      <p className="text-xs font-bold">{rail.label}</p>
                      <p
                        className={`text-[11px] truncate mt-0.5 ${
                          active ? 'text-neutral-600' : 'text-neutral-400'
                        }`}
                      >
                        {rail.sub}
                      </p>
                    </button>
                  );
                })}
              </div>

              {/* Active Rail Instructions + QR Code */}
              <div className="grid grid-cols-1 sm:grid-cols-12 gap-6 items-center bg-[#171A1E] border border-neutral-800 rounded-lg p-5">
                <div className="sm:col-span-5 flex flex-col items-center justify-center bg-white rounded-md p-3">
                  {qrDataUrl ? (
                    <img
                      src={qrDataUrl}
                      alt={`QR code to pay $${amountDueNow.toFixed(2)} via ${selectedRail}`}
                      className="w-40 h-40 object-contain"
                    />
                  ) : (
                    <div className="w-40 h-40 flex items-center justify-center text-xs text-neutral-500">
                      Generating QR...
                    </div>
                  )}
                  <p className="text-[11px] font-mono text-neutral-700 mt-1.5 text-center">
                    Scan with phone camera
                  </p>
                </div>

                <div className="sm:col-span-7 space-y-3">
                  <p className="text-xs font-mono text-[#FF7A45]">
                    {selectedRail === 'card' && 'Credit & Debit Cards Accepted'}
                    {selectedRail === 'wire' && 'Direct Bank Wire & ACH Transfer'}
                    {selectedRail === 'tap' && 'Apple Pay, Google Pay & Tap-to-Pay'}
                    {selectedRail === 'paypal' && 'PayPal Instant Checkout'}
                    {selectedRail === 'venmo' && 'Venmo Mobile Pay'}
                    {selectedRail === 'cashapp' && 'Cash App Direct Transfer'}
                    {selectedRail === 'zelle' && 'Zelle Bank-to-Bank Transfer'}
                    {selectedRail === 'cash_check' && 'Cash, Cashier’s Check & Insurance Draft'}
                  </p>
                  <h4 className="font-display text-2xl font-bold text-white tabular-nums">
                    Collect ${amountDueNow.toFixed(2)}
                  </h4>

                  {selectedRail === 'wire' ? (
                    <div className="space-y-2.5 text-xs text-neutral-300">
                      <div className="inline-flex items-center gap-1 p-0.5 bg-[#111315] border border-neutral-700 rounded">
                        <button
                          type="button"
                          onClick={() => setSelectedTransferType('wire')}
                          className={`px-2.5 py-1 text-[11px] font-semibold rounded cursor-pointer ${
                            selectedTransferType === 'wire'
                              ? 'bg-white text-neutral-950'
                              : 'text-neutral-400 hover:text-white'
                          }`}
                        >
                          Bank Wire (Same Day)
                        </button>
                        <button
                          type="button"
                          onClick={() => setSelectedTransferType('ach')}
                          className={`px-2.5 py-1 text-[11px] font-semibold rounded cursor-pointer ${
                            selectedTransferType === 'ach'
                              ? 'bg-white text-neutral-950'
                              : 'text-neutral-400 hover:text-white'
                          }`}
                        >
                          ACH Transfer (1–3 Days)
                        </button>
                      </div>

                      <div className="bg-[#111315] border border-neutral-700 rounded divide-y divide-neutral-800 font-mono text-[11px]">
                        <div className="px-3 py-1.5 flex items-center justify-between gap-2">
                          <span className="text-neutral-400">Bank:</span>
                          <span className="text-white truncate">{handles.bankName}</span>
                        </div>
                        <div className="px-3 py-1.5 flex items-center justify-between gap-2">
                          <span className="text-neutral-400">Name:</span>
                          <span className="text-white truncate">{handles.bankAccountHolder}</span>
                        </div>
                        <div className="px-3 py-1.5 flex items-center justify-between gap-2">
                          <span className="text-neutral-400">Routing #:</span>
                          <button
                            type="button"
                            onClick={() => handleCopy('routing', handles.routingNumber)}
                            className="inline-flex items-center gap-1.5 text-white hover:text-[#FF7A45] cursor-pointer"
                          >
                            <span>{handles.routingNumber}</span>
                            {copiedField === 'routing' ? (
                              <Check className="w-3 h-3 text-emerald-400" />
                            ) : (
                              <Copy className="w-3 h-3 text-neutral-400" />
                            )}
                          </button>
                        </div>
                        <div className="px-3 py-1.5 flex items-center justify-between gap-2">
                          <span className="text-neutral-400">Account #:</span>
                          <button
                            type="button"
                            onClick={() => handleCopy('account', handles.accountNumber)}
                            className="inline-flex items-center gap-1.5 text-white hover:text-[#FF7A45] cursor-pointer"
                          >
                            <span>{handles.accountNumber}</span>
                            {copiedField === 'account' ? (
                              <Check className="w-3 h-3 text-emerald-400" />
                            ) : (
                              <Copy className="w-3 h-3 text-neutral-400" />
                            )}
                          </button>
                        </div>
                        {handles.swiftCode.trim() && (
                          <div className="px-3 py-1.5 flex items-center justify-between gap-2">
                            <span className="text-neutral-400">SWIFT:</span>
                            <span className="text-white">{handles.swiftCode.trim()}</span>
                          </div>
                        )}
                        <div className="px-3 py-1.5 flex items-center justify-between gap-2">
                          <span className="text-neutral-400">Memo:</span>
                          <span className="text-[#FF7A45]">{invoiceCode}</span>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 pt-0.5">
                        <button
                          type="button"
                          onClick={() => handleCopy('wire_sheet', wireSummaryText)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-[#D9480F] hover:bg-[#C23D0A] rounded-md transition-colors cursor-pointer"
                        >
                          {copiedField === 'wire_sheet' ? (
                            <Check className="w-3.5 h-3.5" />
                          ) : (
                            <Landmark className="w-3.5 h-3.5" />
                          )}
                          {copiedField === 'wire_sheet'
                            ? 'Wire Instructions Copied'
                            : 'Copy Full Wire Details'}
                        </button>
                        <button
                          type="button"
                          onClick={() => setShowHandleEditor(true)}
                          className="text-xs text-neutral-400 hover:text-white underline cursor-pointer"
                        >
                          Edit bank info
                        </button>
                      </div>
                    </div>
                  ) : selectedRail === 'card' ? (
                    <div className="space-y-3 text-xs text-neutral-300">
                      <p className="leading-relaxed">
                        All major credit &amp; debit cards are accepted at the counter terminal or via your online card checkout link. Select card network for the receipt log:
                      </p>
                      <div className="flex flex-wrap gap-1.5">
                        {['Visa', 'Mastercard', 'Amex', 'Discover', 'Debit'].map((brand) => (
                          <button
                            key={brand}
                            type="button"
                            onClick={() => setSelectedCardBrand(brand)}
                            className={`px-2.5 py-1 text-[11px] font-mono rounded border transition-colors cursor-pointer ${
                              selectedCardBrand === brand
                                ? 'bg-white text-neutral-950 border-white font-semibold'
                                : 'bg-[#111315] text-neutral-300 border-neutral-700 hover:border-neutral-500'
                            }`}
                          >
                            {brand}
                          </button>
                        ))}
                      </div>
                      <div className="flex flex-wrap items-center gap-2.5">
                        {activePaymentUrl ? (
                          <a
                            href={activePaymentUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#D9480F] hover:bg-[#C23D0A] rounded-md transition-colors"
                          >
                            Open Card Checkout Link
                            <ExternalLink className="w-3.5 h-3.5" />
                          </a>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setShowHandleEditor(true)}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-neutral-200 bg-neutral-800 hover:bg-neutral-700 border border-neutral-700 rounded-md cursor-pointer"
                          >
                            <CreditCard className="w-3.5 h-3.5" />
                            Add Square / Stripe Card Link
                          </button>
                        )}
                      </div>
                      <p className="text-[11px] text-neutral-400">
                        Chip, swipe, tap &amp; keyed card payments accepted. Great for deductibles, 50% deposits, and RV repairs.
                      </p>
                    </div>
                  ) : selectedRail === 'tap' ? (
                    <div className="space-y-2.5 text-xs text-neutral-300">
                      <p className="leading-relaxed">
                        Accept contactless <strong className="text-white">Apple Pay</strong>, <strong className="text-white">Google Pay</strong>, and <strong className="text-white">Samsung Pay</strong> at the counter reader, or Apple Cash via shop phone:
                      </p>
                      <div className="flex items-center justify-between gap-2 px-3 py-2 bg-[#111315] border border-neutral-700 rounded font-mono text-white">
                        <span className="inline-flex items-center gap-2 truncate">
                          <Smartphone className="w-3.5 h-3.5 text-[#FF7A45] shrink-0" />
                          {handles.applePayPhone}
                        </span>
                        <button
                          type="button"
                          onClick={() => handleCopy('applepay', handles.applePayPhone)}
                          className="inline-flex items-center gap-1 text-xs text-[#FF7A45] hover:text-white shrink-0 cursor-pointer"
                        >
                          {copiedField === 'applepay' ? (
                            <Check className="w-3.5 h-3.5" />
                          ) : (
                            <Copy className="w-3.5 h-3.5" />
                          )}
                          {copiedField === 'applepay' ? 'Copied' : 'Copy'}
                        </button>
                      </div>
                      <p className="text-[11px] text-neutral-400">
                        Include work order memo <span className="font-mono text-neutral-200">{invoiceCode}</span> on mobile wallet transfers.
                      </p>
                    </div>
                  ) : selectedRail === 'cash_check' ? (
                    <div className="space-y-3 text-xs text-neutral-300">
                      <p className="leading-relaxed">
                        Make checks or insurance claim drafts payable to{' '}
                        <strong className="text-white">{handles.bankAccountHolder}</strong> with memo{' '}
                        <span className="font-mono text-neutral-200">{invoiceCode}</span>.
                      </p>
                      <div className="flex flex-wrap gap-1.5">
                        {[
                          'Cash',
                          "Cashier's Check",
                          'Money Order',
                          'Insurance Check',
                          'Business Check',
                        ].map((opt) => (
                          <button
                            key={opt}
                            type="button"
                            onClick={() => setSelectedOfflineType(opt)}
                            className={`inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-mono rounded border transition-colors cursor-pointer ${
                              selectedOfflineType === opt
                                ? 'bg-white text-neutral-950 border-white font-semibold'
                                : 'bg-[#111315] text-neutral-300 border-neutral-700 hover:border-neutral-500'
                            }`}
                          >
                            <Wallet className="w-3 h-3" />
                            {opt}
                          </button>
                        ))}
                      </div>
                      <p className="text-[11px] text-neutral-400">
                        Insurance two-party checks must be endorsed by the vehicle owner prior to deposit.
                      </p>
                    </div>
                  ) : selectedRail === 'zelle' ? (
                    <div className="space-y-2 text-xs text-neutral-300">
                      <p>
                        Ask the customer to send via Zelle inside their banking app to:
                      </p>
                      <div className="flex items-center justify-between gap-2 px-3 py-2 bg-[#111315] border border-neutral-700 rounded font-mono text-white">
                        <span className="truncate">{handles.zelleAccount}</span>
                        <button
                          type="button"
                          onClick={() => handleCopy('zelle', handles.zelleAccount)}
                          className="inline-flex items-center gap-1 text-xs text-[#FF7A45] hover:text-white shrink-0 cursor-pointer"
                        >
                          {copiedField === 'zelle' ? (
                            <Check className="w-3.5 h-3.5" />
                          ) : (
                            <Copy className="w-3.5 h-3.5" />
                          )}
                          {copiedField === 'zelle' ? 'Copied' : 'Copy'}
                        </button>
                      </div>
                      <p className="text-neutral-400">
                        Memo: <span className="font-mono text-neutral-200">{invoiceCode}</span>
                      </p>
                    </div>
                  ) : (
                    <div className="space-y-3">
                      <p className="text-xs text-neutral-300 leading-relaxed">
                        Customer can scan the QR code or tap the direct payment link below to open{' '}
                        {selectedRail === 'paypal'
                          ? 'PayPal'
                          : selectedRail === 'venmo'
                            ? 'Venmo'
                            : 'Cash App'}{' '}
                        pre-filled with ${amountDueNow.toFixed(2)}.
                      </p>
                      <div className="flex flex-wrap items-center gap-2.5">
                        {activePaymentUrl && (
                          <a
                            href={activePaymentUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#D9480F] hover:bg-[#C23D0A] rounded-md transition-colors"
                          >
                            Open {selectedRail === 'paypal' ? 'PayPal' : selectedRail === 'venmo' ? 'Venmo' : 'Cash App'}
                            <ExternalLink className="w-3.5 h-3.5" />
                          </a>
                        )}
                        <button
                          type="button"
                          onClick={() =>
                            handleCopy(
                              'handle',
                              selectedRail === 'paypal'
                                ? `paypal.me/${cleanPaypal}`
                                : selectedRail === 'venmo'
                                  ? `@${cleanVenmo}`
                                  : `$${cleanCashApp}`
                            )
                          }
                          className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-neutral-200 bg-neutral-800 hover:bg-neutral-700 border border-neutral-700 rounded-md transition-colors cursor-pointer"
                        >
                          {copiedField === 'handle' ? (
                            <Check className="w-3.5 h-3.5 text-emerald-400" />
                          ) : (
                            <Copy className="w-3.5 h-3.5" />
                          )}
                          {copiedField === 'handle' ? 'Handle Copied' : 'Copy Handle'}
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Record Confirmed Customer Payment */}
            <div className="mt-6 pt-5 border-t border-neutral-800 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
                <input
                  type="text"
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  placeholder="Customer name"
                  className="sm:col-span-5 px-3 py-2 text-xs bg-[#171A1E] border border-neutral-700 rounded-md text-white placeholder:text-neutral-500 focus:outline-none focus:border-white"
                />
                <input
                  type="text"
                  value={txReference}
                  onChange={(e) => setTxReference(e.target.value)}
                  placeholder="Optional confirmation / memo ID"
                  className="sm:col-span-4 px-3 py-2 text-xs bg-[#171A1E] border border-neutral-700 rounded-md text-white placeholder:text-neutral-500 focus:outline-none focus:border-white"
                />
                <button
                  type="button"
                  onClick={handleRecordPayment}
                  className="sm:col-span-3 inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold text-neutral-950 bg-white hover:bg-neutral-200 rounded-md transition-colors whitespace-nowrap cursor-pointer"
                >
                  <CreditCard className="w-3.5 h-3.5" />
                  Record Paid
                </button>
              </div>

              {payments.length > 0 && (
                <div className="border border-neutral-800 rounded-md bg-[#171A1E] divide-y divide-neutral-800">
                  {payments.map((p) => (
                    <div
                      key={p.id}
                      className="px-3.5 py-2.5 flex items-center justify-between gap-3 text-xs"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <Receipt className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                        <span className="font-semibold text-white truncate">
                          {p.customerName}
                        </span>
                        <span className="text-neutral-400">·</span>
                        <span className="text-neutral-300">{p.method}</span>
                        <span className="text-neutral-500 font-mono hidden sm:inline">
                          ({p.reference})
                        </span>
                      </div>
                      <span className="font-mono font-semibold text-emerald-400 tabular-nums shrink-0">
                        +${p.amount.toFixed(2)} · {p.timestamp}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Storage Fee Calculator, 2-Week Grace Period & Vehicle Hold Policy */}
        <div className="mt-8 border border-neutral-300 rounded-lg overflow-hidden bg-[#F6F6F4]">
          <div className="px-6 py-4 bg-[#111315] text-white flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div>
              <p className="text-xs font-mono text-amber-400 flex items-center gap-1.5">
                <ShieldAlert className="w-3.5 h-3.5" />
                Marque Collision Shop Policy · Drop-Off, Storage Fees &amp; Vehicle Hold
              </p>
              <h3 className="font-display text-2xl font-bold mt-0.5">
                2-Week Storage Fee Tracker &amp; Second / Half-Payment Hold Agreement
              </h3>
            </div>

            <button
              type="button"
              onClick={() => window.print()}
              className="no-print inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-neutral-800 hover:bg-neutral-700 border border-neutral-700 rounded-md transition-colors whitespace-nowrap self-start md:self-auto cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" />
              Print Intake &amp; Policy Slip
            </button>
          </div>

          <div className="p-6 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            {/* Left: Interactive Storage Fee Calculator (6 cols) */}
            <div className="lg:col-span-6 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-medium text-neutral-700 mb-1">
                    Grace Period (Days)
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={60}
                    value={gracePeriodDays}
                    onChange={(e) => setGracePeriodDays(Math.max(1, Number(e.target.value)))}
                    className="w-full px-3 py-2 text-sm font-mono tabular-nums bg-white border border-neutral-300 rounded-md"
                  />
                  <p className="text-[10px] font-mono text-neutral-500 mt-1">
                    Default: 14 days (2 weeks)
                  </p>
                </div>

                <div>
                  <label className="block text-xs font-medium text-neutral-700 mb-1">
                    Daily Storage ($ / Day)
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={300}
                    value={dailyStorageRate}
                    onChange={(e) => setDailyStorageRate(Math.max(0, Number(e.target.value)))}
                    className="w-full px-3 py-2 text-sm font-mono tabular-nums bg-white border border-neutral-300 rounded-md"
                  />
                  <p className="text-[10px] font-mono text-neutral-500 mt-1">
                    Auto ~$45 · RV ~$75–$125
                  </p>
                </div>

                <div>
                  <label className="block text-xs font-medium text-neutral-700 mb-1">
                    Days Left in Shop
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={120}
                    value={daysInShop}
                    onChange={(e) => setDaysInShop(Math.max(0, Number(e.target.value)))}
                    className="w-full px-3 py-2 text-sm font-mono tabular-nums bg-white border border-neutral-300 rounded-md"
                  />
                  <p className="text-[10px] font-mono text-neutral-500 mt-1">
                    Day 0 = Drop-off day
                  </p>
                </div>
              </div>

              {/* Quick Day Slider */}
              <div className="bg-white border border-neutral-200 rounded-md p-4">
                <div className="flex items-center justify-between text-xs mb-2">
                  <span className="font-medium text-neutral-700 inline-flex items-center gap-1.5">
                    <Clock className="w-3.5 h-3.5 text-[#D9480F]" />
                    Preview Days on Shop Lot
                  </span>
                  <span className="font-mono font-semibold tabular-nums text-neutral-950">
                    Day {daysInShop} ·{' '}
                    {isPaidInFullWithoutStorage
                      ? 'Paid in Full (No Storage Fee)'
                      : billableStorageDays > 0
                        ? `${billableStorageDays} billable days (+$${accruedStorageFee.toFixed(2)})`
                        : `${daysRemainingInGrace} grace days remaining`}
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={45}
                  value={Math.min(45, daysInShop)}
                  onChange={(e) => setDaysInShop(Number(e.target.value))}
                  aria-label="Simulate number of days vehicle is left at the shop"
                  className="w-full accent-[#D9480F] cursor-pointer"
                />
                <div className="flex justify-between text-[10px] font-mono text-neutral-400 mt-1">
                  <span>Day 0 (Drop-Off)</span>
                  <span>Day {gracePeriodDays} (2 Weeks Limit)</span>
                  <span>Day 30</span>
                  <span>Day 45</span>
                </div>

                <label className="mt-3 pt-3 border-t border-neutral-200 flex items-center gap-2 text-xs text-neutral-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={includeStorageInInvoice}
                    onChange={(e) => setIncludeStorageInInvoice(e.target.checked)}
                    className="accent-neutral-950"
                  />
                  <span>Automatically add accrued storage fees to Work Order balance above</span>
                </label>
              </div>

              {/* Live Vehicle & Keys Hold Status Strip */}
              <div className="bg-white border border-neutral-200 rounded-md p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-start gap-2.5">
                  <KeyRound className="w-4 h-4 text-[#D9480F] shrink-0 mt-0.5" />
                  <div className="text-xs">
                    <p className="font-semibold text-neutral-950">
                      {hasMetHalfPayment
                        ? '50% Half-Payment Milestone Met'
                        : 'Vehicle & Keys Required to Remain on Site'}
                    </p>
                    <p className="text-neutral-600 mt-0.5 tabular-nums">
                      {hasMetHalfPayment
                        ? `Paid $${totalPaid.toFixed(2)} of $${baseRepairSubtotal.toFixed(2)} base estimate.`
                        : `50% minimum: $${halfPaymentThreshold.toFixed(2)} · $${halfPaymentRemaining.toFixed(2)} remaining until second/half payment milestone.`}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setKeysHeldAtShop((v) => !v)}
                  className={`px-2.5 py-1.5 text-[11px] font-mono font-semibold rounded border shrink-0 cursor-pointer ${
                    keysHeldAtShop
                      ? 'bg-neutral-950 text-white border-neutral-950'
                      : 'bg-neutral-100 text-neutral-700 border-neutral-300'
                  }`}
                >
                  {keysHeldAtShop ? 'Keys & Vehicle: At Shop' : 'Marked Released'}
                </button>
              </div>
            </div>

            {/* Right: Plain-English Written Policy & Customer Sign-Off (6 cols) */}
            <div className="lg:col-span-6 bg-white border border-neutral-200 rounded-lg p-5 space-y-4">
              <h4 className="text-sm font-bold text-neutral-950">
                Drop-Off, Payment &amp; Storage Policy Terms
              </h4>
              <ol className="space-y-2.5 text-xs text-neutral-700 leading-relaxed list-decimal pl-4">
                <li>
                  <strong className="text-neutral-950">No Full Payment Required on Drop-Off Day:</strong>{' '}
                  If you do not have full payment or a down payment on the day of drop-off, you may still leave the vehicle for intake, damage inspection, and scheduling.
                </li>
                <li>
                  <strong className="text-neutral-950">
                    Storage Fees After {gracePeriodDays} Days ({Math.round(gracePeriodDays / 7)} Weeks):
                  </strong>{' '}
                  If full payment or an agreed down payment has not been received and the vehicle stays at the shop longer than{' '}
                  <span className="font-mono font-semibold">{gracePeriodDays} calendar days</span>, a storage fee of{' '}
                  <span className="font-mono font-semibold">${dailyStorageRate.toFixed(2)}/day</span> will automatically accrue for every additional day until the balance is settled.
                </li>
                <li>
                  <strong className="text-neutral-950">
                    Keys Required to Stay at the Shop &amp; Half / Second Payment Hold:
                  </strong>{' '}
                  Vehicle keys are <strong className="text-neutral-950">strictly required to remain at Marque Collision</strong> for the entire time the vehicle is checked in so technicians can rotate vehicles across bays on staggered work days. Both the vehicle and keys remain at the shop until at least the{' '}
                  <span className="font-mono font-semibold">50% half payment (${halfPaymentThreshold.toFixed(2)})</span>{' '}
                  or scheduled second payment is paid and logged. Full balance (including any accrued storage fees) is due prior to final delivery.
                </li>
              </ol>

              <div className="pt-3 border-t border-neutral-200 space-y-3">
                <label className="flex items-start gap-2 text-xs text-neutral-800 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={policyAcknowledged}
                    onChange={(e) => setPolicyAcknowledged(e.target.checked)}
                    className="mt-0.5 accent-[#D9480F]"
                  />
                  <span>
                    Customer acknowledges the 2-week ({gracePeriodDays}-day) storage fee policy (${dailyStorageRate}/day thereafter) and confirms the vehicle &amp; keys will remain on site until the required half / second payment is completed.
                  </span>
                </label>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <input
                    type="text"
                    value={customerSignature}
                    onChange={(e) => setCustomerSignature(e.target.value)}
                    placeholder="Customer typed name / initials"
                    className="px-3 py-2 text-xs bg-[#F6F6F4] border border-neutral-300 rounded-md text-neutral-950"
                  />
                  <div className="px-3 py-2 text-xs font-mono bg-[#F6F6F4] border border-neutral-200 rounded-md flex items-center justify-between text-neutral-600">
                    <span>Status:</span>
                    <span
                      className={
                        policyAcknowledged && customerSignature.trim()
                          ? 'text-emerald-700 font-semibold'
                          : 'text-amber-700 font-semibold'
                      }
                    >
                      {policyAcknowledged && customerSignature.trim()
                        ? 'Signed & Agreed'
                        : 'Pending Sign-Off'}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
