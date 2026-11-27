import React, { useState } from 'react';
import type { User } from 'firebase/auth';
import {
  Cloud,
  CloudOff,
  FolderOpen,
  Heart,
  Home,
  Library,
  ListMusic,
  LogIn,
  LogOut,
  MonitorDown,
  Plus,
  Sliders,
  Trash2,
} from 'lucide-react';
import type { NavView, Playlist } from '../types/music';

interface SidebarProps {
  activeNav: NavView;
  activeCategory: string;
  activePlaylistId: string | null;
  likedCount: number;
  playlists: Playlist[];
  user: User | null;
  authLoading: boolean;
  syncStatus: 'local' | 'syncing' | 'synced' | 'error';
  onSelectHome: () => void;
  onSelectLibrary: () => void;
  onSelectLiked: () => void;
  onSelectPlaylist: (playlistId: string) => void;
  onDeletePlaylist: (playlistId: string) => void;
  onOpenCreatePlaylist: () => void;
  onOpenEqualizer: () => void;
  onOpenDesktopModal: () => void;
  onTriggerFolderPicker: () => void;
  onSignIn: () => void;
  onSignOut: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({
  activeNav,
  activeCategory,
  activePlaylistId,
  likedCount,
  playlists,
  user,
  authLoading,
  syncStatus,
  onSelectHome,
  onSelectLibrary,
  onSelectLiked,
  onSelectPlaylist,
  onDeletePlaylist,
  onOpenCreatePlaylist,
  onOpenEqualizer,
  onOpenDesktopModal,
  onTriggerFolderPicker,
  onSignIn,
  onSignOut,
}) => {
  const [logoFailed, setLogoFailed] = useState(false);

  return (
    <aside className="hidden md:flex w-[264px] shrink-0 flex-col gap-2 h-full select-none">
      {/* Brand & Primary Navigation */}
      <div className="bg-[#121215] border border-white/[0.06] rounded-xl p-4 flex flex-col gap-4">
        <button
          type="button"
          onClick={onSelectHome}
          aria-label="Spotify Studio Home"
          className="flex items-center gap-2.5 text-left group cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1ed760] rounded-lg"
        >
          {!logoFailed ? (
            <div className="h-9 w-36 overflow-hidden flex items-center justify-start shrink-0">
              <img
                src="/assets/aistudio/logo_1226c956.webp"
                alt="Spotify Studio"
                referrerPolicy="no-referrer"
                onError={() => setLogoFailed(true)}
                className="w-full h-full object-cover object-center scale-[1.18] mix-blend-screen"
              />
            </div>
          ) : (
            <span className="text-lg font-extrabold tracking-tight text-white">
              Spotify Studio
            </span>
          )}
        </button>

        <nav aria-label="Primary navigation" className="flex flex-col gap-1">
          <button
            type="button"
            onClick={onSelectHome}
            className={`flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium transition-colors cursor-pointer whitespace-nowrap ${
              activeNav === 'home' && activeCategory === 'all' && !activePlaylistId
                ? 'bg-white/[0.08] text-white'
                : 'text-zinc-400 hover:text-white hover:bg-white/[0.04]'
            }`}
          >
            <Home className={`w-4 h-4 shrink-0 ${activeNav === 'home' && activeCategory === 'all' ? 'text-[#1ed760]' : ''}`} />
            <span>Home</span>
          </button>

          <button
            type="button"
            onClick={onSelectLibrary}
            className={`flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium transition-colors cursor-pointer whitespace-nowrap ${
              activeNav === 'library' && !activePlaylistId
                ? 'bg-white/[0.08] text-white'
                : 'text-zinc-400 hover:text-white hover:bg-white/[0.04]'
            }`}
          >
            <Library className={`w-4 h-4 shrink-0 ${activeNav === 'library' ? 'text-[#1ed760]' : ''}`} />
            <span>Your Library</span>
          </button>

          <button
            type="button"
            onClick={onOpenEqualizer}
            className="flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium text-zinc-400 hover:text-white hover:bg-white/[0.04] transition-colors cursor-pointer whitespace-nowrap"
          >
            <Sliders className="w-4 h-4 shrink-0" />
            <span>Studio Equalizer</span>
          </button>

          <button
            type="button"
            onClick={onOpenDesktopModal}
            className="flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium text-zinc-400 hover:text-white hover:bg-white/[0.04] transition-colors cursor-pointer whitespace-nowrap"
          >
            <MonitorDown className="w-4 h-4 shrink-0" />
            <span>Desktop App (.exe)</span>
          </button>
        </nav>
      </div>

      {/* Library & Playlists */}
      <div className="bg-[#121215] border border-white/[0.06] rounded-xl flex-1 flex flex-col overflow-hidden p-3">
        <div className="flex items-center justify-between px-2 pb-2.5 border-b border-white/[0.06]">
          <span className="text-xs font-semibold text-zinc-400 tracking-wide">
            Playlists
          </span>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={onTriggerFolderPicker}
              aria-label="Import local audio folder"
              title="Import folder"
              className="p-1.5 rounded-md text-zinc-400 hover:text-white hover:bg-white/[0.06] transition-colors cursor-pointer"
            >
              <FolderOpen className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={onOpenCreatePlaylist}
              aria-label="Create new playlist"
              title="Create playlist"
              className="p-1.5 rounded-md text-zinc-400 hover:text-[#1ed760] hover:bg-white/[0.06] transition-colors cursor-pointer"
            >
              <Plus className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto mt-2 space-y-1 pr-0.5">
          {/* Pinned Liked Songs */}
          <button
            type="button"
            onClick={onSelectLiked}
            className={`w-full flex items-center gap-3 p-2 rounded-lg text-left transition-colors cursor-pointer ${
              activeCategory === 'liked' && !activePlaylistId
                ? 'bg-white/[0.08] text-white'
                : 'hover:bg-white/[0.04] text-zinc-200'
            }`}
          >
            <div className="w-10 h-10 rounded-md bg-gradient-to-br from-emerald-600 to-teal-900 flex items-center justify-center shrink-0">
              <Heart className="w-4 h-4 text-white fill-white" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="text-sm font-medium truncate">Liked Songs</div>
              <div className="text-xs text-zinc-400 font-mono tabular-nums">
                {likedCount} {likedCount === 1 ? 'track' : 'tracks'}
              </div>
            </div>
          </button>

          {/* Custom Playlists */}
          {playlists.map((pl) => {
            const isSelected = activePlaylistId === pl.id;
            return (
              <div
                key={pl.id}
                className={`group flex items-center gap-1 rounded-lg transition-colors ${
                  isSelected ? 'bg-white/[0.08]' : 'hover:bg-white/[0.04]'
                }`}
              >
                <button
                  type="button"
                  onClick={() => onSelectPlaylist(pl.id)}
                  className="flex-1 min-w-0 flex items-center gap-3 p-2 text-left cursor-pointer"
                >
                  <div className="w-10 h-10 rounded-md bg-zinc-800/90 border border-white/[0.06] flex items-center justify-center shrink-0 text-zinc-300">
                    <ListMusic className="w-4 h-4" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className={`text-sm font-medium truncate ${isSelected ? 'text-[#1ed760]' : 'text-zinc-200'}`}>
                      {pl.name}
                    </div>
                    <div className="text-xs text-zinc-400 font-mono tabular-nums">
                      {pl.trackIds.length} {pl.trackIds.length === 1 ? 'track' : 'tracks'}
                    </div>
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => onDeletePlaylist(pl.id)}
                  aria-label={`Delete playlist ${pl.name}`}
                  className="opacity-0 group-hover:opacity-100 focus-visible:opacity-100 p-2 text-zinc-500 hover:text-red-400 transition-opacity cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            );
          })}

          {playlists.length === 0 && (
            <div className="px-2 py-4 text-xs text-zinc-500 leading-relaxed">
              Create custom playlists to organize tracks and sync them across every device.
            </div>
          )}
        </div>

        {/* Cloud Sync Account Bar */}
        <div className="pt-3 mt-2 border-t border-white/[0.06]">
          {user ? (
            <div className="flex items-center gap-2.5 px-1">
              {user.photoURL ? (
                <img
                  src={user.photoURL}
                  alt={user.displayName || 'Account avatar'}
                  referrerPolicy="no-referrer"
                  className="w-8 h-8 rounded-full object-cover shrink-0 border border-white/10"
                />
              ) : (
                <div className="w-8 h-8 rounded-full bg-emerald-900/60 text-[#1ed760] flex items-center justify-center text-xs font-bold shrink-0">
                  {(user.displayName || 'U').slice(0, 1).toUpperCase()}
                </div>
              )}
              <div className="min-w-0 flex-1">
                <div className="text-xs font-semibold text-zinc-100 truncate">
                  {user.displayName || 'Synced Account'}
                </div>
                <div className="text-[11px] text-zinc-400 flex items-center gap-1">
                  <Cloud className="w-3 h-3 text-[#1ed760] shrink-0" />
                  <span className="truncate">
                    {syncStatus === 'syncing'
                      ? 'Syncing cloud...'
                      : syncStatus === 'error'
                        ? 'Sync paused'
                        : 'Cloud Sync On'}
                  </span>
                </div>
              </div>
              <button
                type="button"
                onClick={onSignOut}
                aria-label="Sign out of cloud sync"
                title="Sign out"
                className="p-1.5 rounded-md text-zinc-400 hover:text-white hover:bg-white/[0.06] transition-colors cursor-pointer"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={onSignIn}
              disabled={authLoading}
              className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-lg bg-white/[0.06] hover:bg-white/[0.11] text-xs font-semibold text-zinc-100 transition-colors cursor-pointer disabled:opacity-50"
            >
              {authLoading ? (
                <span>Connecting...</span>
              ) : (
                <>
                  <LogIn className="w-3.5 h-3.5 text-[#1ed760]" />
                  <span>Sign in for Cloud Sync</span>
                </>
              )}
            </button>
          )}
          {!user && (
            <div className="mt-2 px-1 flex items-center gap-1.5 text-[11px] text-zinc-500">
              <CloudOff className="w-3 h-3 shrink-0" />
              <span>Offline IndexedDB mode active</span>
            </div>
          )}
        </div>
      </div>
    </aside>
  );
};
