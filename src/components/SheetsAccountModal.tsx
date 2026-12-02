import React, { useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  KeyRound,
  Lock,
  ShieldCheck,
  User as UserIcon,
  Users,
  X,
} from 'lucide-react';
import { ActiveAppSession, UserRecord } from '../types/inventory';

export type AccountTabMode = 'login' | 'forgot';

interface AccountSwitcherModalProps {
  isOpen: boolean;
  activeSession: ActiveAppSession | null;
  users: UserRecord[];
  isSubmitting: boolean;
  errorMessage: string | null;
  onClearError: () => void;
  onClose: () => void;
  onLogin: (username: string, password: string) => Promise<boolean>;
  onForgotPassword: (username: string, note: string) => Promise<string | null>;
}

export const AccountSwitcherModal: React.FC<AccountSwitcherModalProps> = ({
  isOpen,
  activeSession,
  users,
  isSubmitting,
  errorMessage,
  onClearError,
  onClose,
  onLogin,
  onForgotPassword,
}) => {
  const [mode, setMode] = useState<AccountTabMode>('login');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [resetNote, setResetNote] = useState('');
  const [localError, setLocalError] = useState<string | null>(null);
  const [forgotSuccessMsg, setForgotSuccessMsg] = useState<string | null>(null);

  if (!isOpen) return null;

  const switchMode = (next: AccountTabMode) => {
    setMode(next);
    setLocalError(null);
    setForgotSuccessMsg(null);
    onClearError();
  };

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalError(null);
    onClearError();
    const cleanUser = username.trim().toLowerCase();
    if (cleanUser.length < 3) {
      setLocalError('Masukkan username atau email yang valid.');
      return;
    }
    if (!password) {
      setLocalError('Masukkan kata sandi Anda.');
      return;
    }
    const ok = await onLogin(cleanUser, password);
    if (ok) {
      setPassword('');
      onClose();
    }
  };

  const handleForgotSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalError(null);
    setForgotSuccessMsg(null);
    onClearError();
    const cleanUser = username.trim().toLowerCase();
    if (cleanUser.length < 3) {
      setLocalError('Masukkan username atau email terdaftar yang valid.');
      return;
    }
    const msg = await onForgotPassword(cleanUser, resetNote.trim());
    if (msg) {
      setForgotSuccessMsg(msg);
      setResetNote('');
    }
  };

  const activeError = localError || errorMessage;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 overflow-y-auto">
      <div className="bg-white border border-slate-200 rounded-lg shadow-xl w-full max-w-md overflow-hidden my-auto">
        <div className="px-6 py-4 bg-[#0F294A] text-white flex items-center justify-between gap-3">
          <div className="min-w-0">
            <h2 className="text-sm font-semibold tracking-tight">Ganti Akun Pengguna</h2>
            <p className="text-xs text-slate-300 truncate mt-0.5">
              Aktif: {activeSession?.email || '-'} · {users.length} akun terdaftar
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded text-slate-300 hover:text-white hover:bg-white/10 cursor-pointer"
            aria-label="Tutup modal ganti akun"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="p-6 space-y-5">
          <div className="grid grid-cols-2 border-b border-slate-200">
            <button
              type="button"
              onClick={() => switchMode('login')}
              className={`py-2 text-xs font-medium border-b-2 transition-colors cursor-pointer ${
                mode === 'login'
                  ? 'border-[#0F294A] text-[#0F294A]'
                  : 'border-transparent text-slate-500 hover:text-slate-800'
              }`}
            >
              Masuk Akun Lain
            </button>
            <button
              type="button"
              onClick={() => switchMode('forgot')}
              className={`py-2 text-xs font-medium border-b-2 transition-colors cursor-pointer ${
                mode === 'forgot'
                  ? 'border-[#0F294A] text-[#0F294A]'
                  : 'border-transparent text-slate-500 hover:text-slate-800'
              }`}
            >
              Lupa Password
            </button>
          </div>

          {activeError && (
            <div className="rounded-md border border-red-200 bg-red-50 px-3.5 py-2.5 flex items-start gap-2 text-xs text-red-800">
              <AlertCircle className="h-4 w-4 text-red-600 shrink-0 mt-0.5" />
              <span className="leading-relaxed">{activeError}</span>
            </div>
          )}

          {forgotSuccessMsg && (
            <div className="rounded-md border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 flex items-start gap-2 text-xs text-emerald-900">
              <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0 mt-0.5" />
              <span className="leading-relaxed">{forgotSuccessMsg}</span>
            </div>
          )}

          {mode === 'login' && (
            <form onSubmit={handleLoginSubmit} className="space-y-3.5">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Username atau Email *
                </label>
                <div className="relative">
                  <UserIcon className="h-4 w-4 text-slate-400 absolute left-3 top-2.5" />
                  <input
                    type="text"
                    required
                    autoComplete="username"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    placeholder="Ketik username atau email"
                    className="w-full rounded-md border border-slate-300 pl-9 pr-3 py-2 text-sm text-slate-900 focus:border-[#1D4ED8] focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Kata Sandi *
                </label>
                <div className="relative">
                  <Lock className="h-4 w-4 text-slate-400 absolute left-3 top-2.5" />
                  <input
                    type="password"
                    required
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Masukkan kata sandi"
                    className="w-full rounded-md border border-slate-300 pl-9 pr-3 py-2 text-sm text-slate-900 focus:border-[#1D4ED8] focus:outline-none"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={isSubmitting}
                className="w-full inline-flex items-center justify-center gap-2 rounded-md bg-[#0F294A] px-4 py-2.5 text-sm font-medium text-white hover:bg-[#173A66] disabled:opacity-60 transition-colors cursor-pointer"
              >
                <Users className="h-4 w-4" />
                <span>{isSubmitting ? 'Memverifikasi...' : 'Ganti & Masuk'}</span>
              </button>
            </form>
          )}

          {mode === 'forgot' && (
            <form onSubmit={handleForgotSubmit} className="space-y-3.5">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Username atau Email Terdaftar *
                </label>
                <input
                  type="text"
                  required
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="Ketik username atau email"
                  className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-[#1D4ED8] focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Catatan untuk Level 1 Admin (Opsional)
                </label>
                <input
                  type="text"
                  maxLength={240}
                  value={resetNote}
                  onChange={(e) => setResetNote(e.target.value)}
                  placeholder="Contoh: Lupa password divisi GA"
                  className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-[#1D4ED8] focus:outline-none"
                />
              </div>

              <button
                type="submit"
                disabled={isSubmitting}
                className="w-full inline-flex items-center justify-center gap-2 rounded-md bg-[#0F294A] px-4 py-2.5 text-sm font-medium text-white hover:bg-[#173A66] disabled:opacity-60 transition-colors cursor-pointer"
              >
                <KeyRound className="h-4 w-4" />
                <span>{isSubmitting ? 'Mengirim...' : 'Ajukan Reset Password'}</span>
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};

interface ChangePasswordModalProps {
  isOpen: boolean;
  email: string;
  forceChange: boolean;
  isSubmitting: boolean;
  errorMessage: string | null;
  onClearError: () => void;
  onClose: () => void;
  onSubmit: (currentPassword: string, newPassword: string) => Promise<boolean>;
}

export const ChangePasswordModal: React.FC<ChangePasswordModalProps> = ({
  isOpen,
  email,
  forceChange,
  isSubmitting,
  errorMessage,
  onClearError,
  onClose,
  onSubmit,
}) => {
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  const [localError, setLocalError] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalError(null);
    onClearError();

    if (!forceChange && !currentPassword) {
      setLocalError('Masukkan kata sandi saat ini.');
      return;
    }
    if (newPassword.length < 8) {
      setLocalError('Kata sandi baru minimal 8 karakter.');
      return;
    }
    if (newPassword !== confirmNewPassword) {
      setLocalError('Konfirmasi kata sandi baru tidak cocok.');
      return;
    }

    const ok = await onSubmit(currentPassword, newPassword);
    if (ok) {
      setCurrentPassword('');
      setNewPassword('');
      setConfirmNewPassword('');
      onClose();
    }
  };

  const activeError = localError || errorMessage;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
      <div className="bg-white border border-slate-200 rounded-lg shadow-xl w-full max-w-md overflow-hidden">
        <div className="px-6 py-4 bg-[#0F294A] text-white flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 text-sky-300" />
            <h2 className="text-sm font-semibold">
              {forceChange ? 'Wajib Perbarui Kata Sandi' : 'Ubah Kata Sandi Akun'}
            </h2>
          </div>
          {!forceChange && (
            <button
              type="button"
              onClick={onClose}
              className="p-1 rounded text-slate-300 hover:text-white cursor-pointer"
              aria-label="Tutup modal ubah kata sandi"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <p className="text-xs text-slate-600 leading-relaxed">
            {forceChange ? (
              <>
                Level 1 Admin telah menyetel kata sandi sementara untuk <strong>{email}</strong>. Buat kata sandi pribadi baru Anda sebelum melanjutkan.
              </>
            ) : (
              <>
                Perbarui kata sandi login untuk akun <strong>{email}</strong>.
              </>
            )}
          </p>

          {activeError && (
            <div className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800 flex items-start gap-2">
              <AlertCircle className="h-4 w-4 text-red-600 shrink-0 mt-0.5" />
              <span>{activeError}</span>
            </div>
          )}

          {!forceChange && (
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Kata Sandi Saat Ini *
              </label>
              <input
                type="password"
                required
                autoComplete="current-password"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                placeholder="Masukkan kata sandi lama"
                className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-[#1D4ED8] focus:outline-none"
              />
            </div>
          )}

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Kata Sandi Baru (Min. 8 Karakter) *
            </label>
            <input
              type="password"
              required
              minLength={8}
              autoComplete="new-password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder="Minimal 8 karakter"
              className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-[#1D4ED8] focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Konfirmasi Kata Sandi Baru *
            </label>
            <input
              type="password"
              required
              minLength={8}
              autoComplete="new-password"
              value={confirmNewPassword}
              onChange={(e) => setConfirmNewPassword(e.target.value)}
              placeholder="Ulangi kata sandi baru"
              className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-[#1D4ED8] focus:outline-none"
            />
          </div>

          <div className="flex items-center justify-end gap-2 pt-2">
            {!forceChange && (
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 text-xs font-medium text-slate-700 border border-slate-300 rounded-md hover:bg-slate-50 cursor-pointer"
              >
                Batal
              </button>
            )}
            <button
              type="submit"
              disabled={isSubmitting}
              className="px-4 py-2 text-xs font-medium text-white bg-[#0F294A] rounded-md hover:bg-[#173A66] disabled:opacity-60 cursor-pointer"
            >
              {isSubmitting ? 'Menyimpan...' : 'Simpan Kata Sandi Baru'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
