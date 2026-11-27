import React, { useState } from 'react';
import { Check, Copy, Download, Laptop, MonitorDown, Terminal, X } from 'lucide-react';

interface DesktopExeModalProps {
  open: boolean;
  canInstallPwa: boolean;
  onTriggerPwaInstall: () => void;
  onClose: () => void;
}

const BUILD_COMMAND = 'npm install && npm install -D electron electron-builder && npm run build:electron';

const WINDOWS_BAT_SCRIPT = `@echo off
echo ======================================================
echo   Spotify Studio - Windows Desktop (.exe) Builder
echo ======================================================
echo.
echo [1/3] Installing dependencies...
call npm install
if errorlevel 1 goto :error

echo [2/3] Installing Electron and Electron Builder...
call npm install -D electron electron-builder
if errorlevel 1 goto :error

echo [3/3] Building hardware-accelerated Windows .exe installer...
call npm run build:electron
if errorlevel 1 goto :error

echo.
echo Build complete! Check the "release" folder for your .exe installer and portable .exe.
pause
exit /b 0

:error
echo.
echo Build failed. Please ensure Node.js 20+ is installed and try again.
pause
exit /b 1
`;

export const DesktopExeModal: React.FC<DesktopExeModalProps> = ({
  open,
  canInstallPwa,
  onTriggerPwaInstall,
  onClose,
}) => {
  const [copied, setCopied] = useState(false);

  if (!open) return null;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(BUILD_COMMAND);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard fallback ignored
    }
  };

  const handleDownloadBuilder = () => {
    const blob = new Blob([WINDOWS_BAT_SCRIPT], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'build-spotify-studio-exe.bat';
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="desktop-modal-title"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg bg-[#141418] border border-white/10 rounded-xl p-6 space-y-5 shadow-2xl"
      >
        <div className="flex items-center justify-between pb-3 border-b border-white/[0.08]">
          <div className="flex items-center gap-2.5">
            <MonitorDown className="w-4 h-4 text-[#1ed760]" />
            <h2 id="desktop-modal-title" className="text-base font-bold text-white">
              Windows Desktop App (.exe)
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close desktop app modal"
            className="p-1.5 rounded-md text-zinc-400 hover:text-white hover:bg-white/[0.06] transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="space-y-4">
          {/* Option 1: Instant Standalone Desktop App */}
          <div className="bg-[#0d0d10] border border-white/[0.07] rounded-lg p-4 space-y-2.5">
            <div className="flex items-center gap-2 text-sm font-semibold text-white">
              <Laptop className="w-4 h-4 text-[#1ed760]" />
              <span>1. Instant Desktop Window (Zero Build)</span>
            </div>
            <p className="text-xs text-zinc-400 leading-relaxed">
              Install Spotify Studio directly as a standalone Windows desktop app with its own taskbar shortcut, offline IndexedDB library, and cloud sync.
            </p>
            {canInstallPwa ? (
              <button
                type="button"
                onClick={onTriggerPwaInstall}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#1ed760] hover:bg-[#1fdf64] text-black text-xs font-bold transition-colors cursor-pointer"
              >
                <MonitorDown className="w-3.5 h-3.5" />
                Install Desktop App Now
              </button>
            ) : (
              <p className="text-xs text-zinc-300">
                In Chrome or Edge, click the <span className="font-semibold text-white">Install</span> icon in the address bar (or Menu &rarr; Cast, save, and share &rarr; Install page as app).
              </p>
            )}
          </div>

          {/* Option 2: Native Electron .exe Installer */}
          <div className="bg-[#0d0d10] border border-white/[0.07] rounded-lg p-4 space-y-3">
            <div className="flex items-center gap-2 text-sm font-semibold text-white">
              <Terminal className="w-4 h-4 text-[#1ed760]" />
              <span>2. Build Native Windows .exe Installer</span>
            </div>
            <p className="text-xs text-zinc-400 leading-relaxed">
              This project includes <span className="font-mono text-zinc-200">electron/main.cjs</span>,{' '}
              <span className="font-mono text-zinc-200">electron/preload.cjs</span>, and{' '}
              <span className="font-mono text-zinc-200">electron-builder.yml</span> configured with GPU rasterization, zero-copy compositing, global hardware media keys, and both NSIS installer &amp; portable <span className="font-mono text-zinc-200">.exe</span> targets.
            </p>

            <div className="bg-black/70 border border-white/[0.08] rounded-md p-2.5 flex items-center justify-between gap-2">
              <code className="text-[11px] font-mono text-zinc-200 truncate">
                {BUILD_COMMAND}
              </code>
              <button
                type="button"
                onClick={handleCopy}
                aria-label="Copy Electron build command"
                className="shrink-0 inline-flex items-center gap-1 px-2.5 py-1 rounded bg-white/[0.08] hover:bg-white/[0.15] text-[11px] font-medium text-white transition-colors cursor-pointer"
              >
                {copied ? <Check className="w-3.5 h-3.5 text-[#1ed760]" /> : <Copy className="w-3.5 h-3.5" />}
                {copied ? 'Copied' : 'Copy'}
              </button>
            </div>

            <div className="flex items-center justify-between gap-3 pt-1">
              <span className="text-[11px] text-zinc-500">
                Outputs to <span className="font-mono text-zinc-400">release/Spotify Studio-1.0.0-Windows-x64.exe</span>
              </span>
              <button
                type="button"
                onClick={handleDownloadBuilder}
                className="shrink-0 inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-white/[0.09] hover:bg-white/[0.16] text-xs font-semibold text-white transition-colors cursor-pointer"
              >
                <Download className="w-3.5 h-3.5 text-[#1ed760]" />
                Download .bat Builder
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
