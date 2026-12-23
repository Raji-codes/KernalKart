import { FormEvent, useEffect, useState } from 'react';
import { Minus, Plus, Trash2, X, CheckCircle2, ShoppingBag } from 'lucide-react';
import { CartItem, CustomerOrder, PaymentMethod } from '../types';
import { INDIAN_CITIES, formatINR } from '../data/catalog';
import { ProductVisual } from './ProductVisual';

export interface CheckoutFormData {
  customerName: string;
  customerEmail: string;
  phone: string;
  address: string;
  city: string;
  pinCode: string;
  gstin?: string;
  paymentMethod: PaymentMethod;
}

interface BagDrawerProps {
  isOpen: boolean;
  items: CartItem[];
  defaultProfile?: {
    fullName: string;
    email: string;
    phone: string;
    defaultAddress: string;
    defaultCity: string;
    defaultPinCode: string;
    defaultPayment: PaymentMethod;
    gstin: string;
  };
  onClose: () => void;
  onUpdateQty: (productId: string, delta: number) => void;
  onRemoveItem: (productId: string) => void;
  onPlaceOrder: (form: CheckoutFormData) => Promise<CustomerOrder>;
  onViewOrders: () => void;
}

const PAYMENT_OPTIONS: Array<{ value: PaymentMethod; label: string; hint: string }> = [
  { value: 'COD', label: 'Cash on Delivery', hint: 'Pay when your order arrives' },
];

export function BagDrawer({
  isOpen,
  items,
  defaultProfile,
  onClose,
  onUpdateQty,
  onRemoveItem,
  onPlaceOrder,
  onViewOrders,
}: BagDrawerProps) {
  const [step, setStep] = useState<'bag' | 'checkout' | 'confirmed'>('bag');
  const [placedOrder, setPlacedOrder] = useState<CustomerOrder | null>(null);
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const [customerName, setCustomerName] = useState(defaultProfile?.fullName || '');
  const [customerEmail, setCustomerEmail] = useState(defaultProfile?.email || '');
  const [phone, setPhone] = useState(defaultProfile?.phone || '');
  const [address, setAddress] = useState(defaultProfile?.defaultAddress || '');
  const [city, setCity] = useState<string>(defaultProfile?.defaultCity || INDIAN_CITIES[0]);
  const [pinCode, setPinCode] = useState(defaultProfile?.defaultPinCode || '');
  const [gstin, setGstin] = useState(defaultProfile?.gstin || '');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('COD');

  useEffect(() => {
    if (!isOpen || !defaultProfile) return;
    if (defaultProfile.fullName) setCustomerName((v) => v || defaultProfile.fullName);
    if (defaultProfile.email) setCustomerEmail((v) => v || defaultProfile.email);
    if (defaultProfile.phone) setPhone((v) => v || defaultProfile.phone);
    if (defaultProfile.defaultAddress) setAddress((v) => v || defaultProfile.defaultAddress);
    if (defaultProfile.defaultCity) setCity(defaultProfile.defaultCity);
    if (defaultProfile.defaultPinCode) setPinCode((v) => v || defaultProfile.defaultPinCode);
    if (defaultProfile.gstin) setGstin((v) => v || defaultProfile.gstin);
    setPaymentMethod('COD');
  }, [isOpen, defaultProfile]);

  if (!isOpen) return null;

  const subtotal = items.reduce((sum, item) => sum + item.product.price * item.quantity, 0);
  const includedGst = Math.round((subtotal * 18) / 118);

  const handleClose = () => {
    setFormError('');
    if (step === 'confirmed') {
      setStep('bag');
      setPlacedOrder(null);
    }
    onClose();
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    if (!customerName.trim() || !customerEmail.trim() || !phone.trim() || !address.trim()) {
      setFormError('Please fill in your name, email, phone number, and delivery address.');
      return;
    }
    if (!/^\d{6}$/.test(pinCode.trim())) {
      setFormError('Please enter a valid 6-digit Indian PIN code.');
      return;
    }
    setFormError('');
    setSubmitting(true);
    try {
      const order = await onPlaceOrder({
        customerName: customerName.trim(),
        customerEmail: customerEmail.trim(),
        phone: phone.trim(),
        address: address.trim(),
        city,
        pinCode: pinCode.trim(),
        gstin: gstin.trim() || undefined,
        paymentMethod,
      });
      setPlacedOrder(order);
      setStep('confirmed');
    } catch (err) {
      setFormError(
        err instanceof Error
          ? err.message
          : 'Unable to place your order right now. Please try again.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-slate-950/35 backdrop-blur-[1px]">
      <button
        type="button"
        aria-label="Close shopping bag"
        className="flex-1 cursor-default"
        onClick={handleClose}
      />
      <aside className="w-full max-w-md bg-white h-full border-l border-slate-200 flex flex-col">
        {/* Drawer Header */}
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
          <h2 className="text-base font-semibold text-slate-900">
            {step === 'bag' && `Your Cart (${items.reduce((n, i) => n + i.quantity, 0)})`}
            {step === 'checkout' && 'Delivery & Payment'}
            {step === 'confirmed' && 'Order Confirmed'}
          </h2>
          <button
            type="button"
            onClick={handleClose}
            aria-label="Close"
            className="p-1.5 text-slate-500 hover:text-slate-900 transition-colors rounded"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-6">
          {step === 'confirmed' && placedOrder ? (
            <div className="space-y-6 py-4">
              <div className="space-y-3">
                <CheckCircle2 className="w-10 h-10 text-[#16A34A] stroke-[1.5]" />
                <h3 className="text-xl font-semibold text-slate-900">
                  Thank you, {placedOrder.customerName.split(' ')[0]}.
                </h3>
                <p className="text-sm text-slate-600 leading-relaxed">
                  Order <span className="font-mono font-medium text-slate-900">{placedOrder.id}</span> has been recorded for{' '}
                  {placedOrder.city} ({placedOrder.pinCode}). Payment will be collected on delivery.
                  You can view this summary anytime under <span className="text-slate-900 font-medium">My Orders</span>.
                </p>
              </div>

              <div className="border-y border-slate-200 py-4 space-y-2.5 text-sm">
                <div className="flex justify-between">
                  <span className="text-slate-500">Order total</span>
                  <span className="font-mono font-semibold tabular-nums text-slate-900">
                    {formatINR(placedOrder.totalAmount)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Payment method</span>
                  <span className="text-slate-900">
                    {placedOrder.paymentMethod === 'COD' ? 'Cash on Delivery' : placedOrder.paymentMethod}
                  </span>
                </div>
                <div className="flex justify-between gap-4">
                  <span className="text-slate-500 shrink-0">Delivering to</span>
                  <span className="text-slate-900 text-right">
                    {placedOrder.city} — {placedOrder.pinCode}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Estimated arrival</span>
                  <span className="text-slate-900">{placedOrder.estimatedDelivery}</span>
                </div>
              </div>

              <div className="space-y-2.5">
                <button
                  type="button"
                  onClick={() => {
                    handleClose();
                    onViewOrders();
                  }}
                  className="w-full py-2.5 px-4 text-sm font-medium text-white bg-[#2563EB] hover:bg-[#1D4ED8] rounded-md transition-colors"
                >
                  Track Order
                </button>
                <button
                  type="button"
                  onClick={handleClose}
                  className="w-full py-2.5 px-4 text-sm font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-md transition-colors"
                >
                  Continue Shopping
                </button>
              </div>
            </div>
          ) : step === 'bag' ? (
            items.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center text-center gap-3 py-12">
                <ShoppingBag className="w-8 h-8 text-slate-300 stroke-[1.5]" />
                <p className="text-sm font-medium text-slate-900">Your cart is empty</p>
                <p className="text-xs text-slate-500 max-w-[26ch]">
                  Explore our curated networking, storage, audio, and desk gadgets to get started.
                </p>
                <button
                  type="button"
                  onClick={handleClose}
                  className="mt-2 px-4 py-2 text-xs font-medium text-white bg-slate-900 hover:bg-[#2563EB] rounded-md transition-colors"
                >
                  Browse gadgets
                </button>
              </div>
            ) : (
              <div className="divide-y divide-slate-100">
                {items.map(({ product, quantity }) => (
                  <div key={product.id} className="py-4 first:pt-0 flex gap-4">
                    <div className="w-20 h-16 rounded-md overflow-hidden bg-[#ECEFF3] shrink-0 border border-slate-100">
                      <ProductVisual product={product} className="!aspect-auto h-full" />
                    </div>
                    <div className="flex-1 min-w-0 space-y-2">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <h3 className="text-sm font-medium text-slate-900 truncate">
                            {product.name}
                          </h3>
                          <p className="text-xs text-slate-500">{product.category}</p>
                        </div>
                        <button
                          type="button"
                          onClick={() => onRemoveItem(product.id)}
                          aria-label={`Remove ${product.name}`}
                          className="text-slate-400 hover:text-[#DC2626] p-1 transition-colors shrink-0"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                      <div className="flex items-center justify-between">
                        <div className="inline-flex items-center border border-slate-200 rounded">
                          <button
                            type="button"
                            aria-label="Decrease quantity"
                            onClick={() => onUpdateQty(product.id, -1)}
                            className="p-1.5 text-slate-600 hover:text-slate-900"
                          >
                            <Minus className="w-3 h-3" />
                          </button>
                          <span className="w-7 text-center text-xs font-mono tabular-nums">
                            {quantity}
                          </span>
                          <button
                            type="button"
                            aria-label="Increase quantity"
                            onClick={() => onUpdateQty(product.id, 1)}
                            className="p-1.5 text-slate-600 hover:text-slate-900"
                          >
                            <Plus className="w-3 h-3" />
                          </button>
                        </div>
                        <span className="text-sm font-semibold font-mono tabular-nums text-slate-900">
                          {formatINR(product.price * quantity)}
                        </span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )
          ) : (
            <form id="checkout-form" onSubmit={handleSubmit} className="space-y-4">
              {formError && (
                <div className="p-3 text-xs text-[#DC2626] bg-red-50 border border-red-200 rounded-md">
                  {formError}
                </div>
              )}

              <div className="space-y-1.5">
                <label htmlFor="chk-name" className="block text-xs font-medium text-slate-700">
                  Full name
                </label>
                <input
                  id="chk-name"
                  type="text"
                  required
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  placeholder="Your full name"
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-md focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label htmlFor="chk-email" className="block text-xs font-medium text-slate-700">
                    Email address
                  </label>
                  <input
                    id="chk-email"
                    type="email"
                    required
                    value={customerEmail}
                    onChange={(e) => setCustomerEmail(e.target.value)}
                    placeholder="you@example.com"
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-md focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
                  />
                </div>
                <div className="space-y-1.5">
                  <label htmlFor="chk-phone" className="block text-xs font-medium text-slate-700">
                    Mobile number
                  </label>
                  <input
                    id="chk-phone"
                    type="tel"
                    required
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="10-digit mobile number"
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-md focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label htmlFor="chk-address" className="block text-xs font-medium text-slate-700">
                  Street address / Flat & Area
                </label>
                <input
                  id="chk-address"
                  type="text"
                  required
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  placeholder="12B HSR Layout Sector 2"
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-md focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label htmlFor="chk-city" className="block text-xs font-medium text-slate-700">
                    City
                  </label>
                  <select
                    id="chk-city"
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-md focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
                  >
                    {INDIAN_CITIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="space-y-1.5">
                  <label htmlFor="chk-pin" className="block text-xs font-medium text-slate-700">
                    PIN Code
                  </label>
                  <input
                    id="chk-pin"
                    type="text"
                    required
                    maxLength={6}
                    value={pinCode}
                    onChange={(e) => setPinCode(e.target.value.replace(/\D/g, ''))}
                    placeholder="560102"
                    className="w-full px-3 py-2 text-sm font-mono border border-slate-200 rounded-md focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label htmlFor="chk-gstin" className="block text-xs font-medium text-slate-700">
                  Company GSTIN <span className="text-slate-400 font-normal">(optional)</span>
                </label>
                <input
                  id="chk-gstin"
                  type="text"
                  maxLength={15}
                  value={gstin}
                  onChange={(e) => setGstin(e.target.value.toUpperCase())}
                  placeholder="29ABCDE1234F1Z5"
                  className="w-full px-3 py-2 text-sm font-mono border border-slate-200 rounded-md focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
                />
              </div>

              <div className="space-y-2 pt-2">
                <span className="block text-xs font-medium text-slate-700">Payment method</span>
                <div className="grid grid-cols-1 gap-2">
                  {PAYMENT_OPTIONS.map((opt) => (
                    <div
                      key={opt.value}
                      className="text-left px-3.5 py-2.5 rounded-md border border-[#2563EB] bg-blue-50/40 text-slate-900"
                    >
                      <div className="text-xs font-semibold">{opt.label}</div>
                      <div className="text-[11px] text-slate-600 mt-0.5">{opt.hint}</div>
                    </div>
                  ))}
                </div>
              </div>
            </form>
          )}
        </div>

        {/* Sticky Footer Totals & CTA */}
        {step !== 'confirmed' && items.length > 0 && (
          <div className="border-t border-slate-200 p-6 bg-slate-50/70 space-y-4">
            <div className="space-y-1.5 text-sm">
              <div className="flex justify-between text-slate-600">
                <span>Shipping</span>
                <span className="text-slate-700 text-xs">Confirmed by PIN code</span>
              </div>
              <div className="flex justify-between text-xs text-slate-500">
                <span>Included GST (18%)</span>
                <span className="font-mono tabular-nums">{formatINR(includedGst)}</span>
              </div>
              <div className="flex justify-between text-base font-semibold text-slate-900 pt-2 border-t border-slate-200">
                <span>Total</span>
                <span className="font-mono tabular-nums">{formatINR(subtotal)}</span>
              </div>
            </div>

            {step === 'bag' ? (
              <button
                type="button"
                onClick={() => setStep('checkout')}
                className="w-full py-2.5 px-4 text-sm font-medium text-white bg-[#2563EB] hover:bg-[#1D4ED8] rounded-md transition-colors"
              >
                Proceed to Checkout
              </button>
            ) : (
              <div className="grid grid-cols-3 gap-2">
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => {
                    setFormError('');
                    setStep('bag');
                  }}
                  className="col-span-1 py-2.5 px-3 text-sm font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 disabled:opacity-60 rounded-md transition-colors"
                >
                  Back
                </button>
                <button
                  type="submit"
                  form="checkout-form"
                  disabled={submitting}
                  className="col-span-2 py-2.5 px-4 text-sm font-medium text-white bg-[#2563EB] hover:bg-[#1D4ED8] disabled:opacity-70 rounded-md transition-colors tabular-nums"
                >
                  {submitting ? 'Placing order…' : `Place Order · ${formatINR(subtotal)}`}
                </button>
              </div>
            )}
          </div>
        )}
      </aside>
    </div>
  );
}
