"use client";

import { useState } from "react";
import { Eye, EyeOff, KeyRound, Loader2, Lock, ShieldAlert } from "lucide-react";
import { api, ApiError, type UserPublic } from "@/lib/api";

interface Props {
  user: UserPublic;
  onPasswordChanged: (updatedUser: UserPublic) => void;
  onLogout?: () => void;
}

export function ForcePasswordChangeCard({ user, onPasswordChanged, onLogout }: Props) {
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showCurrent, setShowCurrent] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    if (newPassword !== confirmPassword) {
      setErrorMessage("New passwords do not match.");
      return;
    }

    setSubmitting(true);
    try {
      const res = await api.auth.changePassword({
        current_password: currentPassword,
        new_password: newPassword,
      });
      onPasswordChanged(res.user);
    } catch (err) {
      if (err instanceof ApiError) {
        setErrorMessage(err.message);
      } else {
        setErrorMessage("Unable to update password. Please try again.");
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-lg mx-auto bg-white border border-amber-200 rounded-[2rem] p-8 shadow-xl space-y-6">
      <div className="flex items-start gap-4">
        <div className="w-12 h-12 rounded-2xl bg-amber-50 border border-amber-200 flex items-center justify-center shrink-0">
          <ShieldAlert className="w-6 h-6 text-amber-600" />
        </div>
        <div>
          <span className="text-xs font-bold uppercase tracking-widest text-amber-600 block">
            Required First-Login Security Step
          </span>
          <h2 className="text-2xl font-extrabold text-[#1A365D] mt-1">
            Change Temporary Password
          </h2>
          <p className="text-sm text-slate-600 mt-1">
            Signed in as <span className="font-semibold text-[#1A365D]">{user.email}</span>. You must
            set a permanent password before accessing administrative controls.
          </p>
        </div>
      </div>

      {errorMessage && (
        <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {errorMessage}
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="space-y-1.5">
          <label htmlFor="current-password" className="text-sm font-bold text-[#1A365D] block">
            Current Password
          </label>
          <div className="relative">
            <Lock className="w-4 h-4 text-slate-400 absolute left-4 top-1/2 -translate-y-1/2" />
            <input
              id="current-password"
              type={showCurrent ? "text" : "password"}
              required
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              placeholder="Enter current password"
              className="w-full h-11 bg-[#F8FAFC] border border-slate-200 rounded-xl pl-11 pr-11 text-sm focus:outline-none focus:ring-2 focus:ring-[#00B4D8]"
            />
            <button
              type="button"
              aria-label={showCurrent ? "Hide current password" : "Show current password"}
              onClick={() => setShowCurrent((prev) => !prev)}
              className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
            >
              {showCurrent ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            </button>
          </div>
        </div>

        <div className="space-y-1.5">
          <label htmlFor="new-password" className="text-sm font-bold text-[#1A365D] block">
            New Password
          </label>
          <div className="relative">
            <KeyRound className="w-4 h-4 text-slate-400 absolute left-4 top-1/2 -translate-y-1/2" />
            <input
              id="new-password"
              type={showNew ? "text" : "password"}
              required
              minLength={8}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder="At least 8 chars, upper, lower, number & symbol"
              className="w-full h-11 bg-[#F8FAFC] border border-slate-200 rounded-xl pl-11 pr-11 text-sm focus:outline-none focus:ring-2 focus:ring-[#00B4D8]"
            />
            <button
              type="button"
              aria-label={showNew ? "Hide new password" : "Show new password"}
              onClick={() => setShowNew((prev) => !prev)}
              className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
            >
              {showNew ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            </button>
          </div>
        </div>

        <div className="space-y-1.5">
          <label htmlFor="confirm-new-password" className="text-sm font-bold text-[#1A365D] block">
            Confirm New Password
          </label>
          <div className="relative">
            <KeyRound className="w-4 h-4 text-slate-400 absolute left-4 top-1/2 -translate-y-1/2" />
            <input
              id="confirm-new-password"
              type={showConfirm ? "text" : "password"}
              required
              minLength={8}
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="Re-enter new password"
              className="w-full h-11 bg-[#F8FAFC] border border-slate-200 rounded-xl pl-11 pr-11 text-sm focus:outline-none focus:ring-2 focus:ring-[#00B4D8]"
            />
            <button
              type="button"
              aria-label={showConfirm ? "Hide confirm password" : "Show confirm password"}
              onClick={() => setShowConfirm((prev) => !prev)}
              className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
            >
              {showConfirm ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
          {onLogout && (
            <button
              type="button"
              onClick={onLogout}
              className="px-4 h-11 rounded-xl border border-slate-200 text-sm font-semibold text-slate-600 hover:bg-slate-50"
            >
              Sign out
            </button>
          )}
          <button
            type="submit"
            disabled={submitting}
            className="flex-1 h-11 rounded-xl bg-[#1A365D] hover:bg-[#0c1f3a] text-white font-bold text-sm flex items-center justify-center gap-2 transition-colors disabled:opacity-60"
          >
            {submitting ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" /> Updating password...
              </>
            ) : (
              "Update Password & Continue"
            )}
          </button>
        </div>
      </form>
    </div>
  );
}
