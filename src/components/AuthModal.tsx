import { useState } from 'react';
import { AlertCircle, CheckCircle2, LogIn, ShieldCheck, X } from 'lucide-react';
import type { UserRole } from '../types/zerowaste';
import { signInWithGooglePopup } from '../services/firebase';

interface AuthModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: (preferredRole: UserRole) => void;
}

export function AuthModal({ isOpen, onClose, onSuccess }: AuthModalProps) {
  const [selectedRole, setSelectedRole] = useState<UserRole>('donor');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleGoogleSignIn = async () => {
    setError(null);
    setLoading(true);
    try {
      // Trigger popup synchronously inside click flow to avoid popup blockers
      await signInWithGooglePopup();
      onSuccess(selectedRole);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to sign in with Google.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-[2px] flex items-center justify-center p-4">
      <div className="bg-white border border-[#E2E8E2] rounded-xl max-w-md w-full p-6 space-y-5 shadow-lg">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 className="text-xl font-semibold text-[#263238]">Sign in to ZeroWaste</h2>
            <p className="text-sm text-[#546E7A] mt-1">
              Use Google Sign-In to post surplus food, request donations as an NGO, or submit safety reports.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close sign in dialog"
            className="p-1.5 rounded-lg text-[#546E7A] hover:text-[#263238] hover:bg-[#F5F8F5] transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="space-y-2.5">
          <p className="text-xs font-medium text-[#546E7A]">Select primary workspace role for new accounts</p>
          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => setSelectedRole('donor')}
              className={`text-left p-3.5 rounded-lg border transition-colors ${
                selectedRole === 'donor'
                  ? 'border-[#1B5E20] bg-[#F5F8F5]'
                  : 'border-[#E2E8E2] bg-white hover:bg-[#F5F8F5]/60'
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="text-sm font-semibold text-[#263238]">Food Donor</span>
                {selectedRole === 'donor' && <CheckCircle2 className="w-4 h-4 text-[#1B5E20]" />}
              </div>
              <p className="text-xs text-[#546E7A] mt-1">
                Restaurants, bakeries, wedding halls & households
              </p>
            </button>

            <button
              type="button"
              onClick={() => setSelectedRole('ngo')}
              className={`text-left p-3.5 rounded-lg border transition-colors ${
                selectedRole === 'ngo'
                  ? 'border-[#1B5E20] bg-[#F5F8F5]'
                  : 'border-[#E2E8E2] bg-white hover:bg-[#F5F8F5]/60'
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="text-sm font-semibold text-[#263238]">NGO / Receiver</span>
                {selectedRole === 'ngo' && <CheckCircle2 className="w-4 h-4 text-[#1B5E20]" />}
              </div>
              <p className="text-xs text-[#546E7A] mt-1">
                Verified trusts & food relief teams
              </p>
            </button>
          </div>
        </div>

        {error && (
          <div className="flex items-start gap-2.5 p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-red-600" />
            <span>{error}</span>
          </div>
        )}

        <div className="space-y-3 pt-1">
          <button
            type="button"
            disabled={loading}
            onClick={handleGoogleSignIn}
            className="w-full flex items-center justify-center gap-2.5 py-2.5 px-4 rounded-lg bg-[#1B5E20] text-white text-sm font-semibold hover:bg-[#154A19] disabled:opacity-60 transition-colors cursor-pointer"
          >
            <LogIn className="w-4 h-4" />
            {loading ? 'Opening Google Sign-In...' : 'Continue with Google'}
          </button>

          <div className="flex items-center gap-2 text-xs text-[#546E7A]">
            <ShieldCheck className="w-4 h-4 text-[#43A047] shrink-0" />
            <span>
              Popup authentication keeps your session secure inside the preview frame without failing redirects.
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
