import React, { useState } from 'react';
import { User } from 'firebase/auth';
import { ArrowRight, Check, MapPin, ShieldCheck, Sprout } from 'lucide-react';
import {
  DEFAULT_CENTER,
  DONOR_ORG_TYPES,
  UserRole,
} from '../types/zerowaste';
import {
  saveUserProfileAndPrivateInfo,
  submitNgoApplication,
} from '../services/firestoreService';
import { LocationPickerMap } from './MapsView';

interface LandingViewProps {
  onGoogleSignIn: () => void;
  authLoading: boolean;
  authError: string;
}

export function LandingView({
  onGoogleSignIn,
  authLoading,
  authError,
}: LandingViewProps) {
  return (
    <div className="min-h-screen bg-[#F5F8F5] text-[#263238]">
      {/* 3-Zone Top Bar Contract */}
      <header className="border-b border-[#DCE5DC] bg-white">
        <div className="max-w-6xl mx-auto px-6 py-4 flex items-center justify-between gap-8">
          <a
            href="#top"
            className="text-xl font-bold tracking-tight text-[#1B5E20] font-display whitespace-nowrap shrink-0"
          >
            ZeroWaste
          </a>
          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-[#546E7A]">
            <a href="#mission" className="hover:text-[#1B5E20] transition-colors whitespace-nowrap shrink-0">
              Mission
            </a>
            <a href="#workflows" className="hover:text-[#1B5E20] transition-colors whitespace-nowrap shrink-0">
              Workflows
            </a>
            <a href="#safety" className="hover:text-[#1B5E20] transition-colors whitespace-nowrap shrink-0">
              Safety & Maps
            </a>
            <a href="#about" className="hover:text-[#1B5E20] transition-colors whitespace-nowrap shrink-0">
              Academic Team
            </a>
          </nav>
          <div className="shrink-0">
            <button
              type="button"
              onClick={onGoogleSignIn}
              disabled={authLoading}
              className="px-4 py-2 text-xs font-semibold rounded-lg bg-[#1B5E20] text-white hover:bg-[#226B27] transition-colors whitespace-nowrap shrink-0 disabled:opacity-60"
            >
              {authLoading ? 'Signing in...' : 'Sign In'}
            </button>
          </div>
        </div>
      </header>

      {/* Hero Split */}
      <section id="mission" className="max-w-6xl mx-auto px-6 pt-12 pb-10">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
          <div className="lg:col-span-6 flex flex-col justify-between bg-white border border-[#DCE5DC] rounded-2xl p-8">
            <div>
              <p className="text-xs font-medium text-[#43A047] mb-3">
                Save Food, Share Hope · Karachi Redistribution Network
              </p>
              <h1
                className="font-display font-bold text-[#263238] leading-tight tracking-tight"
                style={{ fontSize: 'clamp(2.15rem, 3.6vw, 3.25rem)', textWrap: 'balance' }}
              >
                Surplus food, routed to verified NGOs before it spoils.
              </h1>
              <p className="text-base text-[#546E7A] leading-relaxed mt-5 max-w-xl">
                ZeroWaste connects restaurants, wedding halls, bakeries, and households with verified non-profits through live expiry tracking, Google Maps routing, and advisory food photo screening.
              </p>
            </div>

            <div className="mt-8 space-y-3">
              {authError && (
                <p className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
                  {authError}
                </p>
              )}
              <button
                type="button"
                onClick={onGoogleSignIn}
                disabled={authLoading}
                className="inline-flex items-center justify-center gap-2.5 px-6 py-3 rounded-lg bg-[#1B5E20] text-white text-sm font-semibold hover:bg-[#226B27] transition-colors disabled:opacity-60"
              >
                <span>{authLoading ? 'Connecting Account...' : 'Continue with Google'}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
              <p className="text-xs text-[#546E7A]">
                Verified Google Sign-In · Role-based access for Donors, NGOs, and Administrators
              </p>
            </div>
          </div>

          <div className="lg:col-span-6 rounded-2xl overflow-hidden border border-[#DCE5DC] bg-white">
            <img
              src="/src/assets/images/hero_zerowaste_community_1795889112306.jpg"
              alt="Volunteers packing surplus produce and meal containers at ZeroWaste hub"
              referrerPolicy="no-referrer"
              className="w-full h-72 lg:h-full object-cover"
            />
          </div>
        </div>

        {/* 4-column Strip Below Hero */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mt-6">
          {[
            {
              num: '01',
              title: 'Real-Time Listings',
              desc: 'Donors log quantity, allergens, storage needs, and collection deadlines.',
            },
            {
              num: '02',
              title: 'Verified NGOs Only',
              desc: 'Administrators audit registration certificates before unlocking food claims.',
            },
            {
              num: '03',
              title: 'Atomic Allocation',
              desc: 'Firestore transactions prevent duplicate claims and over-allocation.',
            },
            {
              num: '04',
              title: '6-Digit Handover',
              desc: 'Hashed pickup verification codes confirm collection at the donor gate.',
            },
          ].map((item) => (
            <div
              key={item.num}
              className="bg-white border border-[#DCE5DC] rounded-xl p-5"
            >
              <p className="text-xs font-mono text-[#1B5E20] font-semibold">{item.num}</p>
              <h2 className="text-base font-semibold text-[#263238] mt-1">{item.title}</h2>
              <p className="text-xs text-[#546E7A] mt-1.5 leading-relaxed">{item.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Workflows Section */}
      <section id="workflows" className="max-w-6xl mx-auto px-6 py-10 border-t border-[#DCE5DC]">
        <div className="max-w-2xl mb-8">
          <h2 className="text-2xl font-bold text-[#263238]">
            Three coordinated portals on one real-time ledger
          </h2>
          <p className="text-sm text-[#546E7A] mt-2">
            Every role operates on synchronized Cloud Firestore rules with strict ownership and state transitions.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="bg-white border border-[#DCE5DC] rounded-xl p-6">
            <Sprout className="w-5 h-5 text-[#1B5E20] mb-3" />
            <h3 className="text-lg font-semibold text-[#263238]">01. Food Donors</h3>
            <p className="text-sm text-[#546E7A] mt-2 leading-relaxed">
              Restaurants, banquet halls, bakeries, and households post surplus batches with photo screening and pickup coordinates, then approve NGO requests.
            </p>
          </div>
          <div className="bg-white border border-[#DCE5DC] rounded-xl p-6">
            <MapPin className="w-5 h-5 text-[#1B5E20] mb-3" />
            <h3 className="text-lg font-semibold text-[#263238]">02. Receiver NGOs</h3>
            <p className="text-sm text-[#546E7A] mt-2 leading-relaxed">
              Verified charities filter nearby donations by category, quantity, radius, and expiry countdown, navigate via Google Maps, and confirm collection.
            </p>
          </div>
          <div className="bg-white border border-[#DCE5DC] rounded-xl p-6">
            <ShieldCheck className="w-5 h-5 text-[#1B5E20] mb-3" />
            <h3 className="text-lg font-semibold text-[#263238]">03. Administrators</h3>
            <p className="text-sm text-[#546E7A] mt-2 leading-relaxed">
              Supervisors vet NGO documents, moderate flagged listings, sweep expired batches, track category charts, and export PDF impact reports.
            </p>
          </div>
        </div>
      </section>

      {/* Safety & Academic Attribution */}
      <section id="safety" className="max-w-6xl mx-auto px-6 py-10 border-t border-[#DCE5DC]">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="bg-white border border-[#DCE5DC] rounded-xl p-6">
            <h3 className="text-lg font-semibold text-[#263238]">
              Responsible Food Safety & AI Guardrails
            </h3>
            <ul className="mt-3 space-y-2 text-sm text-[#546E7A]">
              <li className="flex items-start gap-2">
                <Check className="w-4 h-4 text-[#1B5E20] mt-0.5 shrink-0" />
                <span>AI visual screening flags visible indicators only; physical inspection remains mandatory.</span>
              </li>
              <li className="flex items-start gap-2">
                <Check className="w-4 h-4 text-[#1B5E20] mt-0.5 shrink-0" />
                <span>Automated expiry sweep marks past-deadline listings and blocks stale requests.</span>
              </li>
              <li className="flex items-start gap-2">
                <Check className="w-4 h-4 text-[#1B5E20] mt-0.5 shrink-0" />
                <span>Estimated kg metrics are clearly labeled rather than unverified carbon claims.</span>
              </li>
            </ul>
          </div>

          <div id="about" className="bg-white border border-[#DCE5DC] rounded-xl p-6">
            <h3 className="text-lg font-semibold text-[#263238]">
              Final Year Project — SMIU Karachi
            </h3>
            <p className="text-sm text-[#546E7A] mt-2 leading-relaxed">
              Department of Computer Science · BS Computer Science (8th Semester, 2025–2026) · Sindh Madarsatul Islam University, Karachi.
            </p>
            <div className="mt-4 pt-4 border-t border-[#DCE5DC] grid grid-cols-2 gap-4 text-xs">
              <div>
                <p className="text-[#546E7A]">Supervisor</p>
                <p className="font-semibold text-[#263238] mt-0.5">Sir Azeem Inam</p>
              </div>
              <div>
                <p className="text-[#546E7A]">Development Team</p>
                <p className="font-semibold text-[#263238] mt-0.5">
                  Hafsa Kareem · Waqar Ali · Aliyan Pervaiz
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      <footer className="border-t border-[#DCE5DC] bg-white py-6 mt-8">
        <div className="max-w-6xl mx-auto px-6 flex flex-wrap items-center justify-between gap-4 text-xs text-[#546E7A]">
          <span>ZeroWaste — Save Food, Share Hope</span>
          <span>Sindh Madarsatul Islam University, Karachi · 2025–2026</span>
        </div>
      </footer>
    </div>
  );
}

interface OnboardingScreenProps {
  firebaseUser: User;
  mapsApiKey: string;
  onCompleted: () => void;
  onSignOut: () => void;
}

export function OnboardingScreen({
  firebaseUser,
  mapsApiKey,
  onCompleted,
  onSignOut,
}: OnboardingScreenProps) {
  const [role, setRole] = useState<UserRole>('donor');
  const [fullName, setFullName] = useState(firebaseUser.displayName || '');
  const [orgType, setOrgType] = useState(DONOR_ORG_TYPES[0]);
  const [phone, setPhone] = useState('');
  const [city, setCity] = useState('Karachi');
  const [address, setAddress] = useState('Saddar Town, Karachi');

  // NGO fields
  const [ngoName, setNgoName] = useState('');
  const [regNumber, setRegNumber] = useState('');
  const [serviceRadius, setServiceRadius] = useState(15);
  const [lat, setLat] = useState(DEFAULT_CENTER.lat);
  const [lng, setLng] = useState(DEFAULT_CENTER.lng);
  const [docName, setDocName] = useState('NGO_Registration_Certificate.pdf');
  const [docDataUrl, setDocDataUrl] = useState('');

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const handleDocUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setDocName(file.name);
    const reader = new FileReader();
    reader.onload = () => {
      const val = String(reader.result || '');
      if (val.length <= 180000) {
        setDocDataUrl(val);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (fullName.trim().length < 2) {
      setError('Please enter your full name or organization display name.');
      return;
    }
    if (role === 'ngo' && (ngoName.trim().length < 2 || regNumber.trim().length < 2)) {
      setError('NGO organization name and registration number are required.');
      return;
    }

    setSaving(true);
    setError('');
    try {
      await saveUserProfileAndPrivateInfo({
        uid: firebaseUser.uid,
        fullName: role === 'ngo' ? ngoName.trim() : fullName.trim(),
        role,
        organizationType: role === 'donor' ? orgType : 'Verified Non-Profit / NGO',
        city,
        email: firebaseUser.email || '',
        phone,
        address,
        isNew: true,
      });

      if (role === 'ngo') {
        await submitNgoApplication({
          uid: firebaseUser.uid,
          organizationName: ngoName.trim(),
          registrationNumber: regNumber.trim(),
          documentName: docName,
          documentDataUrl: docDataUrl,
          contactPerson: fullName.trim(),
          contactPhone: phone,
          contactEmail: firebaseUser.email || '',
          address,
          latitude: lat,
          longitude: lng,
          serviceRadiusKm: serviceRadius,
        });
      }
      onCompleted();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save registration.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F5F8F5] py-10 px-6">
      <div className="max-w-3xl mx-auto bg-white border border-[#DCE5DC] rounded-2xl p-8">
        <div className="flex items-center justify-between gap-4 pb-6 border-b border-[#DCE5DC]">
          <div>
            <p className="text-xs font-medium text-[#1B5E20]">ZeroWaste Registration</p>
            <h1 className="text-2xl font-bold text-[#263238] mt-1">
              Select Your Platform Role
            </h1>
            <p className="text-sm text-[#546E7A] mt-1">
              Signed in as {firebaseUser.email}
            </p>
          </div>
          <button
            type="button"
            onClick={onSignOut}
            className="text-xs font-medium text-[#546E7A] hover:text-[#263238]"
          >
            Sign Out
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-6 pt-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <button
              type="button"
              onClick={() => setRole('donor')}
              className={`text-left p-5 rounded-xl border transition-colors ${
                role === 'donor'
                  ? 'border-[#1B5E20] bg-[#F5F8F5]'
                  : 'border-[#DCE5DC] bg-white hover:bg-[#F5F8F5]'
              }`}
            >
              <p className="font-semibold text-base text-[#263238]">Food Donor</p>
              <p className="text-xs text-[#546E7A] mt-1 leading-relaxed">
                Restaurants, wedding halls, bakeries, supermarkets, and households donating surplus food.
              </p>
            </button>

            <button
              type="button"
              onClick={() => setRole('ngo')}
              className={`text-left p-5 rounded-xl border transition-colors ${
                role === 'ngo'
                  ? 'border-[#1B5E20] bg-[#F5F8F5]'
                  : 'border-[#DCE5DC] bg-white hover:bg-[#F5F8F5]'
              }`}
            >
              <p className="font-semibold text-base text-[#263238]">Receiver / NGO</p>
              <p className="text-xs text-[#546E7A] mt-1 leading-relaxed">
                Charitable organizations collecting and distributing surplus food (requires admin verification).
              </p>
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="block">
              <span className="text-xs font-medium text-[#263238]">
                {role === 'ngo' ? 'Focal Person Full Name' : 'Donor / Business Name'}
              </span>
              <input
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="mt-1.5 w-full px-3.5 py-2 text-sm border border-[#DCE5DC] rounded-lg"
              />
            </label>

            {role === 'donor' ? (
              <label className="block">
                <span className="text-xs font-medium text-[#263238]">Donor Category</span>
                <select
                  value={orgType}
                  onChange={(e) => setOrgType(e.target.value)}
                  className="mt-1.5 w-full px-3.5 py-2 text-sm border border-[#DCE5DC] rounded-lg bg-white"
                >
                  {DONOR_ORG_TYPES.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
              </label>
            ) : (
              <label className="block">
                <span className="text-xs font-medium text-[#263238]">NGO Organization Name</span>
                <input
                  type="text"
                  required
                  value={ngoName}
                  onChange={(e) => setNgoName(e.target.value)}
                  placeholder="e.g., Edhi Food Aid Karachi"
                  className="mt-1.5 w-full px-3.5 py-2 text-sm border border-[#DCE5DC] rounded-lg"
                />
              </label>
            )}

            <label className="block">
              <span className="text-xs font-medium text-[#263238]">Contact Phone</span>
              <input
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+92 300 0000000"
                className="mt-1.5 w-full px-3.5 py-2 text-sm border border-[#DCE5DC] rounded-lg"
              />
            </label>

            <label className="block">
              <span className="text-xs font-medium text-[#263238]">City</span>
              <input
                type="text"
                value={city}
                onChange={(e) => setCity(e.target.value)}
                className="mt-1.5 w-full px-3.5 py-2 text-sm border border-[#DCE5DC] rounded-lg"
              />
            </label>
          </div>

          <label className="block">
            <span className="text-xs font-medium text-[#263238]">Street Address</span>
            <input
              type="text"
              required
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              className="mt-1.5 w-full px-3.5 py-2 text-sm border border-[#DCE5DC] rounded-lg"
            />
          </label>

          {role === 'ngo' && (
            <div className="space-y-4 pt-4 border-t border-[#DCE5DC]">
              <h2 className="text-sm font-semibold text-[#263238]">
                NGO Verification Details
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <label className="block">
                  <span className="text-xs font-medium text-[#263238]">
                    Registration / Charity License Number
                  </span>
                  <input
                    type="text"
                    required
                    value={regNumber}
                    onChange={(e) => setRegNumber(e.target.value)}
                    placeholder="SW-KHI-2026-441"
                    className="mt-1.5 w-full px-3.5 py-2 text-sm border border-[#DCE5DC] rounded-lg"
                  />
                </label>

                <label className="block">
                  <span className="text-xs font-medium text-[#263238]">
                    Service Radius (km)
                  </span>
                  <input
                    type="number"
                    min={1}
                    max={200}
                    value={serviceRadius}
                    onChange={(e) => setServiceRadius(Number(e.target.value))}
                    className="mt-1.5 w-full px-3.5 py-2 text-sm font-mono border border-[#DCE5DC] rounded-lg"
                  />
                </label>
              </div>

              <label className="block">
                <span className="text-xs font-medium text-[#263238]">
                  Upload NGO Registration Document (Image or PDF)
                </span>
                <input
                  type="file"
                  accept="image/*,.pdf"
                  onChange={handleDocUpload}
                  className="mt-1.5 block w-full text-xs text-[#546E7A]"
                />
                <span className="text-xs text-[#546E7A] mt-1 block">
                  Selected: {docName}
                </span>
              </label>

              <div>
                <p className="text-xs font-medium text-[#263238] mb-2">
                  Set NGO Distribution Hub Coordinates
                </p>
                <LocationPickerMap
                  mapsApiKey={mapsApiKey}
                  latitude={lat}
                  longitude={lng}
                  address={address}
                  onChange={(newLat, newLng, newAddr) => {
                    setLat(newLat);
                    setLng(newLng);
                    if (newAddr) setAddress(newAddr);
                  }}
                />
              </div>
            </div>
          )}

          {error && (
            <p className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={saving}
            className="w-full py-2.5 rounded-lg bg-[#1B5E20] text-white text-sm font-semibold hover:bg-[#226B27] transition-colors disabled:opacity-60"
          >
            {saving
              ? 'Creating Profile...'
              : role === 'ngo'
              ? 'Submit NGO Application for Verification'
              : 'Complete Donor Registration'}
          </button>
        </form>
      </div>
    </div>
  );
}
