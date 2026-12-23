import { FormEvent, useState } from 'react';
import { Check, Lock, ArrowRight } from 'lucide-react';
import { CustomerProfile, PaymentMethod } from '../types';
import { INDIAN_CITIES, STORE_FAQS } from '../data/catalog';

interface AccountViewProps {
  profile: CustomerProfile;
  orderCount: number;
  onSaveProfile: (next: CustomerProfile) => void;
  onOpenOrders: () => void;
  onOpenAdmin: () => void;
}

export function AccountView({
  profile,
  orderCount,
  onSaveProfile,
  onOpenOrders,
  onOpenAdmin,
}: AccountViewProps) {
  const [draft, setDraft] = useState<CustomerProfile>(profile);
  const [saved, setSaved] = useState(false);

  const handleSave = (e: FormEvent) => {
    e.preventDefault();
    onSaveProfile(draft);
    setSaved(true);
    window.setTimeout(() => setSaved(false), 1800);
  };

  return (
    <div className="space-y-12 pb-24">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-slate-200 pb-6">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">Account</h1>
          <p className="text-sm text-slate-600 mt-1">
            Manage your delivery details, billing preferences, and GST information.
          </p>
        </div>
        <button
          type="button"
          onClick={onOpenOrders}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-[#2563EB] hover:text-[#1D4ED8] transition-colors whitespace-nowrap shrink-0"
        >
          View My Orders ({orderCount})
          <ArrowRight className="w-4 h-4" />
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
        <form
          onSubmit={handleSave}
          className="lg:col-span-7 bg-white border border-slate-200 rounded-lg p-6 space-y-5"
        >
          <h2 className="text-base font-semibold text-slate-900">Saved Delivery Profile</h2>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label htmlFor="acc-name" className="block text-xs font-medium text-slate-700">
                Full name
              </label>
              <input
                id="acc-name"
                type="text"
                value={draft.fullName}
                onChange={(e) => setDraft({ ...draft, fullName: e.target.value })}
                placeholder="Your full name"
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-md focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="acc-phone" className="block text-xs font-medium text-slate-700">
                Mobile number
              </label>
              <input
                id="acc-phone"
                type="tel"
                value={draft.phone}
                onChange={(e) => setDraft({ ...draft, phone: e.target.value })}
                placeholder="10-digit mobile number"
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-md focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="acc-email" className="block text-xs font-medium text-slate-700">
              Email address
            </label>
            <input
              id="acc-email"
              type="email"
              value={draft.email}
              onChange={(e) => setDraft({ ...draft, email: e.target.value })}
              placeholder="you@example.com"
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-md focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="acc-address" className="block text-xs font-medium text-slate-700">
              Street address
            </label>
            <input
              id="acc-address"
              type="text"
              value={draft.defaultAddress}
              onChange={(e) => setDraft({ ...draft, defaultAddress: e.target.value })}
              placeholder="12B HSR Layout Sector 2"
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-md focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="space-y-1.5">
              <label htmlFor="acc-city" className="block text-xs font-medium text-slate-700">
                City
              </label>
              <select
                id="acc-city"
                value={draft.defaultCity}
                onChange={(e) => setDraft({ ...draft, defaultCity: e.target.value })}
                className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-md focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
              >
                {INDIAN_CITIES.map((city) => (
                  <option key={city} value={city}>
                    {city}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="acc-pin" className="block text-xs font-medium text-slate-700">
                PIN Code
              </label>
              <input
                id="acc-pin"
                type="text"
                maxLength={6}
                value={draft.defaultPinCode}
                onChange={(e) =>
                  setDraft({ ...draft, defaultPinCode: e.target.value.replace(/\D/g, '') })
                }
                placeholder="560102"
                className="w-full px-3 py-2 text-sm font-mono border border-slate-200 rounded-md focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="acc-pay" className="block text-xs font-medium text-slate-700">
                Preferred payment
              </label>
              <select
                id="acc-pay"
                value={draft.defaultPayment}
                onChange={(e) =>
                  setDraft({ ...draft, defaultPayment: e.target.value as PaymentMethod })
                }
                className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-md focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
              >
                <option value="COD">Cash on Delivery</option>
              </select>
            </div>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="acc-gstin" className="block text-xs font-medium text-slate-700">
              Company GSTIN <span className="text-slate-400 font-normal">(optional)</span>
            </label>
            <input
              id="acc-gstin"
              type="text"
              maxLength={15}
              value={draft.gstin}
              onChange={(e) => setDraft({ ...draft, gstin: e.target.value.toUpperCase() })}
              placeholder="29ABCDE1234F1Z5"
              className="w-full px-3 py-2 text-sm font-mono border border-slate-200 rounded-md focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
            />
          </div>

          <div className="pt-2 flex items-center gap-3">
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 px-5 py-2.5 text-sm font-medium text-white bg-slate-900 hover:bg-[#2563EB] rounded-md transition-colors"
            >
              {saved ? (
                <>
                  <Check className="w-4 h-4" />
                  Saved
                </>
              ) : (
                'Save Preferences'
              )}
            </button>
            <span className="text-xs text-slate-500">Auto-fills your checkout form</span>
          </div>
        </form>

        <div className="lg:col-span-5 space-y-6">
          <div className="bg-white border border-slate-200 rounded-lg p-6 space-y-4">
            <h2 className="text-base font-semibold text-slate-900">Help & Policies</h2>
            <div className="divide-y divide-slate-100">
              {STORE_FAQS.slice(0, 3).map((faq) => (
                <div key={faq.question} className="py-3 first:pt-0 last:pb-0 space-y-1">
                  <div className="text-xs font-semibold text-slate-900">{faq.question}</div>
                  <p className="text-xs text-slate-600 leading-relaxed">{faq.answer}</p>
                </div>
              ))}
            </div>
            <div className="pt-3 border-t border-slate-100 text-xs text-slate-500">
              Support: <span className="text-slate-900 font-medium">support@kernelkart.in</span> · Mon–Sat, 9:30 AM – 6:30 PM IST
            </div>
          </div>

          <div className="border border-slate-200 rounded-lg p-5 bg-slate-50/70 flex items-center justify-between gap-4">
            <div className="space-y-0.5">
              <div className="text-xs font-semibold text-slate-900 flex items-center gap-1.5">
                <Lock className="w-3.5 h-3.5 text-slate-500" />
                Staff & Operations Access
              </div>
              <p className="text-xs text-slate-500">
                Protected portal for authorized team members.
              </p>
            </div>
            <button
              type="button"
              onClick={onOpenAdmin}
              className="px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:border-slate-300 hover:text-slate-900 rounded-md transition-colors whitespace-nowrap shrink-0"
            >
              Open Portal
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
