import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  Building2,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  ShieldCheck,
  User as UserIcon,
} from 'lucide-react';

interface AuthGateProps {
  isCheckingStatus: boolean;
  requiresBootstrap: boolean;
  defaultAdminUsername: string;
  appName?: string;
  companyName?: string;
  logoUrl?: string;
  connectedSheetTitle?: string;
  isSubmitting: boolean;
  errorMessage: string | null;
  onClearError: () => void;
  onBootstrapAdmin: (username: string, displayName: string, password: string) => Promise<boolean>;
  onLogin: (username: string, password: string) => Promise<boolean>;
  onForgotPassword: (username: string, note: string) => Promise<string | null>;
}

const SYSTEM_ADVANTAGES: Array<{ number: string; title: string; description: string }> = [
  {
    number: '01',
    title: 'Database Terpusat di Google Sheets & Excel',
    description:
      'Data master, spesifikasi per kategori, dan histori aset tersimpan rapi di Google Sheets dengan dukungan template dan import/export Excel.',
  },
  {
    number: '02',
    title: 'Kode Otomatis, Label QR & Alur Transaksi',
    description:
      'Kode aset dibuat otomatis dan siap cetak label QR, dilengkapi pencatatan Penambahan, Pengurangan, serta Perpindahan Lokasi berjejak audit.',
  },
  {
    number: '03',
    title: 'Monitor Jatuh Tempo, Laporan & Hak Akses',
    description:
      'Pantau jatuh tempo STNK, dokumen, servis APAR, dan laporan per kategori dengan pembagian akses Admin, Staff, dan Viewer.',
  },
];

const ARCHITECTURE_SPECS: Array<{ value: string; label: string }> = [
  { value: '41', label: 'Sheet Database Standar' },
  { value: '25 / 297', label: 'Kategori & Subkategori' },
  { value: '3 Level', label: 'Role Admin · Staff · Viewer' },
  { value: '2 Arah', label: 'Sinkron Google Sheets & Excel' },
];

export const AuthGate: React.FC<AuthGateProps> = ({
  isCheckingStatus,
  requiresBootstrap,
  defaultAdminUsername,
  appName,
  companyName,
  logoUrl,
  connectedSheetTitle,
  isSubmitting,
  errorMessage,
  onClearError,
  onBootstrapAdmin,
  onLogin,
  onForgotPassword,
}) => {
  const displayAppName = appName?.trim() || 'Sistem Inventaris Aset';
  const displayCompanyName = companyName?.trim() || 'Sistem Inventaris & Aset Perusahaan';
  const [view, setView] = useState<'login' | 'forgot'>('login');
  const [username, setUsername] = useState(defaultAdminUsername || '');
  const [displayName, setDisplayName] = useState('Administrator Aset');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [resetNote, setResetNote] = useState('');
  const [localError, setLocalError] = useState<string | null>(null);
  const [forgotSuccessMsg, setForgotSuccessMsg] = useState<string | null>(null);

  useEffect(() => {
    if (requiresBootstrap && !username) {
      setUsername(defaultAdminUsername || 'admin');
    }
  }, [requiresBootstrap, defaultAdminUsername, username]);

  const displayedError = localError || errorMessage;

  const handleBootstrapSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalError(null);
    onClearError();

    const cleanUser = username.trim().toLowerCase();
    if (cleanUser.length < 3) {
      setLocalError('Username minimal 3 karakter.');
      return;
    }
    if (!displayName.trim()) {
      setLocalError('Nama lengkap Admin wajib diisi.');
      return;
    }
    if (password.length < 8) {
      setLocalError('Kata sandi minimal 8 karakter.');
      return;
    }
    if (password !== confirmPassword) {
      setLocalError('Konfirmasi kata sandi tidak cocok.');
      return;
    }

    await onBootstrapAdmin(cleanUser, displayName.trim(), password);
  };

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalError(null);
    onClearError();

    const cleanUser = username.trim().toLowerCase();
    if (!cleanUser) {
      setLocalError('Masukkan username atau email Anda.');
      return;
    }
    if (!password) {
      setLocalError('Masukkan kata sandi Anda.');
      return;
    }

    await onLogin(cleanUser, password);
  };

  const handleForgotSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalError(null);
    setForgotSuccessMsg(null);
    onClearError();

    const cleanUser = username.trim().toLowerCase();
    if (cleanUser.length < 3) {
      setLocalError('Masukkan username atau email yang terdaftar.');
      return;
    }

    const msg = await onForgotPassword(cleanUser, resetNote.trim());
    if (msg) {
      setForgotSuccessMsg(msg);
      setResetNote('');
    }
  };

  return (
    <div className="min-h-screen w-full max-w-full overflow-x-clip grid grid-cols-1 lg:grid-cols-12 bg-[#F8FAFC] text-slate-900">
      {/* LEFT PANEL: Simple Login / First-Run Level 1 Admin Activation */}
      <section
        aria-label="Formulir Masuk Aplikasi"
        className="lg:col-span-5 bg-white lg:border-r lg:border-slate-200 flex flex-col justify-between px-4 sm:px-8 lg:px-12 py-6 sm:py-10 min-w-0"
      >
        {/* Top Brand Lockup */}
        <header className="flex items-center gap-3">
          {logoUrl ? (
            <img
              src={logoUrl}
              alt={displayCompanyName}
              className="h-10 w-10 rounded-lg border border-slate-200 object-contain bg-white p-0.5 shrink-0"
            />
          ) : (
            <div className="h-10 w-10 rounded-lg bg-[#0F294A] flex items-center justify-center shrink-0">
              <Building2 className="h-5 w-5 text-white" />
            </div>
          )}
          <div className="min-w-0">
            <div className="text-base font-semibold text-[#0F294A] tracking-tight leading-tight truncate">
              {displayAppName}
            </div>
            <div className="text-xs text-slate-500 truncate">
              {displayCompanyName}
            </div>
          </div>
        </header>

        {/* Center Form Body */}
        <div className="w-full max-w-sm mx-auto my-10 lg:my-8">
          {isCheckingStatus ? (
            <div className="py-10 text-center text-sm text-slate-500">
              Menyiapkan halaman masuk...
            </div>
          ) : requiresBootstrap ? (
            /* FIRST-RUN LEVEL 1 ADMIN ACTIVATION */
            <form onSubmit={handleBootstrapSubmit} className="space-y-4">
              <div className="space-y-1.5 pb-1">
                <div className="flex items-center gap-2 text-xs font-medium text-[#1D4ED8]">
                  <ShieldCheck className="h-4 w-4 shrink-0" />
                  <span>Pengaturan Awal · Level 1 Admin</span>
                </div>
                <h1 className="text-2xl font-semibold text-slate-900 tracking-tight text-balance">
                  Aktivasi Akun Admin Pertama
                </h1>
                <p className="text-sm text-slate-500 leading-relaxed">
                  Buat akun <strong>Level 1 Admin</strong> untuk mulai menggunakan sistem. Pengaturan Token / Script &amp; koneksi Google Sheets tersedia di menu <strong>Pengaturan</strong>.
                </p>
              </div>

              {displayedError && (
                <div className="rounded-md border border-red-200 bg-red-50 px-3.5 py-2.5 flex items-start gap-2 text-xs text-red-800">
                  <AlertCircle className="h-4 w-4 text-red-600 shrink-0 mt-0.5" />
                  <span>{displayedError}</span>
                </div>
              )}

              <div>
                <label
                  htmlFor="bootstrap-username"
                  className="block text-xs font-medium text-slate-700 mb-1.5"
                >
                  Username Admin Level 1 *
                </label>
                <div className="relative">
                  <UserIcon className="h-4 w-4 text-slate-400 absolute left-3 top-3" />
                  <input
                    id="bootstrap-username"
                    type="text"
                    required
                    autoComplete="username"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    placeholder="Contoh: admin atau email kantor"
                    className="w-full rounded-md border border-slate-300 pl-9 pr-3 py-2.5 text-sm text-slate-900 focus:border-[#1D4ED8] focus:ring-2 focus:ring-[#1D4ED8]/15 focus:outline-none transition-colors"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="bootstrap-name"
                  className="block text-xs font-medium text-slate-700 mb-1.5"
                >
                  Nama Lengkap *
                </label>
                <input
                  id="bootstrap-name"
                  type="text"
                  required
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  placeholder="Contoh: Administrator Aset"
                  className="w-full rounded-md border border-slate-300 px-3 py-2.5 text-sm text-slate-900 focus:border-[#1D4ED8] focus:ring-2 focus:ring-[#1D4ED8]/15 focus:outline-none transition-colors"
                />
              </div>

              <div>
                <label
                  htmlFor="bootstrap-password"
                  className="block text-xs font-medium text-slate-700 mb-1.5"
                >
                  Kata Sandi (Min. 8 Karakter) *
                </label>
                <div className="relative">
                  <Lock className="h-4 w-4 text-slate-400 absolute left-3 top-3" />
                  <input
                    id="bootstrap-password"
                    type={showPassword ? 'text' : 'password'}
                    required
                    minLength={8}
                    autoComplete="new-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Buat kata sandi minimal 8 karakter"
                    className="w-full rounded-md border border-slate-300 pl-9 pr-10 py-2.5 text-sm text-slate-900 focus:border-[#1D4ED8] focus:ring-2 focus:ring-[#1D4ED8]/15 focus:outline-none transition-colors"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    className="absolute right-2.5 top-2.5 text-slate-400 hover:text-slate-600 p-1 cursor-pointer"
                    aria-label="Tampilkan atau sembunyikan kata sandi"
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              <div>
                <label
                  htmlFor="bootstrap-confirm"
                  className="block text-xs font-medium text-slate-700 mb-1.5"
                >
                  Konfirmasi Kata Sandi *
                </label>
                <div className="relative">
                  <Lock className="h-4 w-4 text-slate-400 absolute left-3 top-3" />
                  <input
                    id="bootstrap-confirm"
                    type={showPassword ? 'text' : 'password'}
                    required
                    minLength={8}
                    autoComplete="new-password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Ulangi kata sandi"
                    className="w-full rounded-md border border-slate-300 pl-9 pr-3 py-2.5 text-sm text-slate-900 focus:border-[#1D4ED8] focus:ring-2 focus:ring-[#1D4ED8]/15 focus:outline-none transition-colors"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={isSubmitting}
                className="w-full rounded-md bg-[#0F294A] px-4 py-2.5 text-sm font-medium text-white hover:bg-[#163965] disabled:opacity-60 transition-colors cursor-pointer whitespace-nowrap"
              >
                {isSubmitting ? 'Mengaktifkan Akun...' : 'Aktifkan Admin Level 1 & Masuk'}
              </button>
            </form>
          ) : view === 'login' ? (
            /* SIMPLE USERNAME & PASSWORD LOGIN */
            <form onSubmit={handleLoginSubmit} className="space-y-5">
              <div className="space-y-1.5">
                <h1 className="text-2xl font-semibold text-slate-900 tracking-tight text-balance">
                  Masuk ke Sistem
                </h1>
                <p className="text-sm text-slate-500 leading-relaxed">
                  Ketik username atau email beserta kata sandi akun Anda untuk mengakses dashboard inventaris.
                </p>
              </div>

              {displayedError && (
                <div className="rounded-md border border-red-200 bg-red-50 px-3.5 py-2.5 flex items-start gap-2 text-xs text-red-800">
                  <AlertCircle className="h-4 w-4 text-red-600 shrink-0 mt-0.5" />
                  <span>{displayedError}</span>
                </div>
              )}

              <div className="space-y-4">
                <div>
                  <label
                    htmlFor="login-username"
                    className="block text-xs font-medium text-slate-700 mb-1.5"
                  >
                    Username atau Email *
                  </label>
                  <div className="relative">
                    <UserIcon className="h-4 w-4 text-slate-400 absolute left-3 top-3" />
                    <input
                      id="login-username"
                      type="text"
                      required
                      autoComplete="username"
                      value={username}
                      onChange={(e) => setUsername(e.target.value)}
                      placeholder="Ketik username atau email"
                      className="w-full rounded-md border border-slate-300 pl-9 pr-3 py-2.5 text-sm text-slate-900 focus:border-[#1D4ED8] focus:ring-2 focus:ring-[#1D4ED8]/15 focus:outline-none transition-colors"
                    />
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label
                      htmlFor="login-password"
                      className="block text-xs font-medium text-slate-700"
                    >
                      Kata Sandi *
                    </label>
                    <button
                      type="button"
                      onClick={() => {
                        setView('forgot');
                        setLocalError(null);
                        setForgotSuccessMsg(null);
                        onClearError();
                      }}
                      className="text-xs font-medium text-[#1D4ED8] hover:underline cursor-pointer whitespace-nowrap"
                    >
                      Lupa kata sandi?
                    </button>
                  </div>
                  <div className="relative">
                    <Lock className="h-4 w-4 text-slate-400 absolute left-3 top-3" />
                    <input
                      id="login-password"
                      type={showPassword ? 'text' : 'password'}
                      required
                      autoComplete="current-password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Ketik kata sandi"
                      className="w-full rounded-md border border-slate-300 pl-9 pr-10 py-2.5 text-sm text-slate-900 focus:border-[#1D4ED8] focus:ring-2 focus:ring-[#1D4ED8]/15 focus:outline-none transition-colors"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      className="absolute right-2.5 top-2.5 text-slate-400 hover:text-slate-600 p-1 cursor-pointer"
                      aria-label="Tampilkan atau sembunyikan kata sandi"
                    >
                      {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                </div>
              </div>

              <button
                type="submit"
                disabled={isSubmitting}
                className="w-full rounded-md bg-[#0F294A] px-4 py-2.5 text-sm font-medium text-white hover:bg-[#163965] disabled:opacity-60 transition-colors cursor-pointer whitespace-nowrap"
              >
                {isSubmitting ? 'Memverifikasi...' : 'Masuk'}
              </button>
            </form>
          ) : (
            /* FORGOT PASSWORD REQUEST */
            <form onSubmit={handleForgotSubmit} className="space-y-4">
              <div className="space-y-1.5">
                <button
                  type="button"
                  onClick={() => {
                    setView('login');
                    setLocalError(null);
                    setForgotSuccessMsg(null);
                    onClearError();
                  }}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-slate-900 mb-1 cursor-pointer whitespace-nowrap"
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                  <span>Kembali ke Login</span>
                </button>
                <h1 className="text-2xl font-semibold text-slate-900 tracking-tight text-balance">
                  Lupa Kata Sandi
                </h1>
                <p className="text-sm text-slate-500 leading-relaxed">
                  Ajukan permintaan reset kata sandi. Level 1 Admin akan menyetel kata sandi sementara melalui menu Pengaturan → Manajemen Pengguna.
                </p>
              </div>

              {displayedError && (
                <div className="rounded-md border border-red-200 bg-red-50 px-3.5 py-2.5 flex items-start gap-2 text-xs text-red-800">
                  <AlertCircle className="h-4 w-4 text-red-600 shrink-0 mt-0.5" />
                  <span>{displayedError}</span>
                </div>
              )}

              {forgotSuccessMsg && (
                <div className="rounded-md border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 flex items-start gap-2 text-xs text-emerald-900">
                  <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0 mt-0.5" />
                  <span className="leading-relaxed">{forgotSuccessMsg}</span>
                </div>
              )}

              <div>
                <label
                  htmlFor="forgot-username"
                  className="block text-xs font-medium text-slate-700 mb-1.5"
                >
                  Username atau Email Terdaftar *
                </label>
                <input
                  id="forgot-username"
                  type="text"
                  required
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="Ketik username atau email Anda"
                  className="w-full rounded-md border border-slate-300 px-3 py-2.5 text-sm text-slate-900 focus:border-[#1D4ED8] focus:ring-2 focus:ring-[#1D4ED8]/15 focus:outline-none transition-colors"
                />
              </div>

              <div>
                <label
                  htmlFor="forgot-note"
                  className="block text-xs font-medium text-slate-700 mb-1.5"
                >
                  Catatan untuk Admin (Opsional)
                </label>
                <input
                  id="forgot-note"
                  type="text"
                  maxLength={240}
                  value={resetNote}
                  onChange={(e) => setResetNote(e.target.value)}
                  placeholder="Contoh: Lupa password akun staf operasional"
                  className="w-full rounded-md border border-slate-300 px-3 py-2.5 text-sm text-slate-900 focus:border-[#1D4ED8] focus:ring-2 focus:ring-[#1D4ED8]/15 focus:outline-none transition-colors"
                />
              </div>

              <button
                type="submit"
                disabled={isSubmitting}
                className="w-full inline-flex items-center justify-center gap-2 rounded-md bg-[#0F294A] px-4 py-2.5 text-sm font-medium text-white hover:bg-[#163965] disabled:opacity-60 transition-colors cursor-pointer whitespace-nowrap"
              >
                <KeyRound className="h-4 w-4" />
                <span>{isSubmitting ? 'Mengirim Permintaan...' : 'Ajukan Reset Kata Sandi'}</span>
              </button>
            </form>
          )}
        </div>

        {/* Quiet Footer Note */}
        <footer className="pt-4 border-t border-slate-100 text-xs text-slate-500 leading-relaxed">
          {connectedSheetTitle ? (
            <span>
              Database Google Sheets terhubung:{' '}
              <strong className="font-medium text-slate-700">{connectedSheetTitle}</strong>. Masuk sesuai role akun Anda.
            </span>
          ) : (
            <span className="text-slate-400">
              Koneksi Google Sheets diatur sekali oleh Level 1 Admin pada menu Pengaturan.
            </span>
          )}
        </footer>
      </section>

      {/* RIGHT PANEL: Enterprise Narrative & System Strengths */}
      <aside
        aria-label={`Keunggulan ${displayAppName}`}
        className="lg:col-span-7 bg-[#0F294A] text-white flex flex-col justify-between px-6 sm:px-10 lg:px-14 xl:px-16 py-10 sm:py-12 lg:py-14"
      >
        <div className="max-w-2xl space-y-8">
          {/* Editorial Intro Narrative */}
          <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-2 text-xs text-sky-200/80 tracking-wide">
              <span>Tata Kelola Aset Terintegrasi</span>
              <span aria-hidden="true">·</span>
              <span>Multi-Lokasi &amp; Multi-Departemen</span>
              <span aria-hidden="true">·</span>
              <span>Siap Audit</span>
            </div>

            <h2 className="text-2xl sm:text-3xl xl:text-[2.15rem] font-semibold tracking-tight leading-[1.2] text-white text-balance">
              Kendali Penuh Seluruh Aset Perusahaan dalam Satu Sistem yang Rapi, Transparan, dan Terukur
            </h2>

            <p className="text-sm sm:text-[15px] text-slate-300 leading-relaxed">
              {displayAppName} membantu tim operasional dan manajemen mengelola inventaris perusahaan secara rapi—mulai dari pencatatan, mutasi lokasi, hingga pelaporan aset siap audit.
            </p>
          </div>

          {/* Numbered System Advantages (Clean Hairline List — Zero Nested Cards) */}
          <div className="divide-y divide-white/10 border-t border-b border-white/10">
            {SYSTEM_ADVANTAGES.map((item) => (
              <div
                key={item.number}
                className="py-4 grid grid-cols-[2.25rem_1fr] gap-3 sm:gap-4 items-start"
              >
                <span className="font-mono text-xs font-semibold text-sky-300 tabular-nums pt-0.5">
                  {item.number}.
                </span>
                <div className="space-y-1">
                  <h3 className="text-sm sm:text-[15px] font-semibold text-white tracking-wide">
                    {item.title}
                  </h3>
                  <p className="text-xs sm:text-[13px] text-slate-300/90 leading-relaxed">
                    {item.description}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Bottom Architectural Facts Strip */}
        <div className="max-w-2xl pt-8 mt-8 lg:mt-10 border-t border-white/15 grid grid-cols-2 sm:grid-cols-4 gap-6">
          {ARCHITECTURE_SPECS.map((spec) => (
            <div key={spec.label} className="space-y-1">
              <div className="font-mono text-lg sm:text-xl font-semibold text-white tabular-nums">
                {spec.value}
              </div>
              <div className="text-xs text-slate-300/80 leading-snug">
                {spec.label}
              </div>
            </div>
          ))}
        </div>
      </aside>
    </div>
  );
};
