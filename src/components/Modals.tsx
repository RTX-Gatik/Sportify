import React, { useEffect, useState } from 'react';
import { ListMusic, Moon, Pencil, Plus, Trash2, X } from 'lucide-react';
import type { Playlist, Track } from '../types/music';
import { BLUEPRINT_LIMITS, formatCountdown } from '../utils/playerLogic';

interface RenameModalProps {
  track: Track | null;
  onSave: (trackId: string, title: string, artist: string, album: string) => void;
  onClose: () => void;
}

export const RenameTrackModal: React.FC<RenameModalProps> = ({
  track,
  onSave,
  onClose,
}) => {
  const [title, setTitle] = useState('');
  const [artist, setArtist] = useState('');
  const [album, setAlbum] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (track) {
      setTitle(track.title);
      setArtist(track.artist);
      setAlbum(track.album);
      setError('');
    }
  }, [track]);

  if (!track) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanTitle = title.trim();
    const cleanArtist = artist.trim();
    if (!cleanTitle) {
      setError('Track title cannot be empty.');
      return;
    }
    if (!cleanArtist) {
      setError('Artist name cannot be empty.');
      return;
    }
    onSave(track.id, cleanTitle, cleanArtist, album.trim());
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={onClose}
    >
      <form
        role="dialog"
        aria-modal="true"
        aria-labelledby="rename-modal-title"
        onClick={(e) => e.stopPropagation()}
        onSubmit={handleSubmit}
        className="w-full max-w-sm bg-[#141418] border border-white/10 rounded-xl p-6 space-y-4 shadow-2xl"
      >
        <div className="flex items-center justify-between pb-3 border-b border-white/[0.08]">
          <div className="flex items-center gap-2">
            <Pencil className="w-4 h-4 text-[#1ed760]" />
            <h2 id="rename-modal-title" className="text-base font-bold text-white">
              Edit Track Details
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close rename dialog"
            className="p-1.5 rounded-md text-zinc-400 hover:text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="space-y-3">
          <div>
            <label htmlFor="rename-title-input" className="block text-xs font-medium text-zinc-400 mb-1">
              Song Title
            </label>
            <input
              id="rename-title-input"
              type="text"
              maxLength={BLUEPRINT_LIMITS.TITLE_MAX}
              value={title}
              onChange={(e) => {
                setTitle(e.target.value);
                setError('');
              }}
              autoFocus
              className="w-full bg-[#0c0c0f] border border-white/10 focus:border-[#1ed760] rounded-lg px-3 py-2 text-sm text-white outline-none transition-colors"
            />
          </div>

          <div>
            <label htmlFor="rename-artist-input" className="block text-xs font-medium text-zinc-400 mb-1">
              Artist
            </label>
            <input
              id="rename-artist-input"
              type="text"
              maxLength={BLUEPRINT_LIMITS.ARTIST_MAX}
              value={artist}
              onChange={(e) => {
                setArtist(e.target.value);
                setError('');
              }}
              className="w-full bg-[#0c0c0f] border border-white/10 focus:border-[#1ed760] rounded-lg px-3 py-2 text-sm text-white outline-none transition-colors"
            />
          </div>

          <div>
            <label htmlFor="rename-album-input" className="block text-xs font-medium text-zinc-400 mb-1">
              Album
            </label>
            <input
              id="rename-album-input"
              type="text"
              maxLength={BLUEPRINT_LIMITS.ALBUM_MAX}
              value={album}
              onChange={(e) => setAlbum(e.target.value)}
              className="w-full bg-[#0c0c0f] border border-white/10 focus:border-[#1ed760] rounded-lg px-3 py-2 text-sm text-white outline-none transition-colors"
            />
          </div>

          {error && <p className="text-xs text-red-400">{error}</p>}
        </div>

        <div className="flex items-center justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-lg text-xs font-medium text-zinc-400 hover:text-white transition-colors cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="submit"
            className="px-4 py-2 rounded-lg bg-[#1ed760] hover:bg-[#1fdf64] text-black text-xs font-bold transition-colors cursor-pointer"
          >
            Save Changes
          </button>
        </div>
      </form>
    </div>
  );
};

interface SleepTimerModalProps {
  open: boolean;
  secondsLeft: number;
  onSetMinutes: (minutes: number) => void;
  onCancelTimer: () => void;
  onClose: () => void;
}

export const SleepTimerModal: React.FC<SleepTimerModalProps> = ({
  open,
  secondsLeft,
  onSetMinutes,
  onCancelTimer,
  onClose,
}) => {
  if (!open) return null;

  const options = [
    { mins: 5, label: '5 minutes', note: 'Quick break' },
    { mins: 15, label: '15 minutes', note: 'Short session' },
    { mins: 30, label: '30 minutes', note: 'Standard' },
    { mins: 60, label: '1 hour', note: 'Extended' },
  ];

  return (
    <div
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="sleep-modal-title"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-xs bg-[#141418] border border-white/10 rounded-xl p-6 space-y-4 shadow-2xl"
      >
        <div className="flex items-center justify-between pb-3 border-b border-white/[0.08]">
          <div className="flex items-center gap-2">
            <Moon className="w-4 h-4 text-[#1ed760]" />
            <h2 id="sleep-modal-title" className="text-base font-bold text-white">
              Sleep Timer
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close sleep timer"
            className="p-1.5 rounded-md text-zinc-400 hover:text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <p className="text-xs text-zinc-400">
          {secondsLeft > 0
            ? `Playback will pause automatically in ${formatCountdown(secondsLeft)}.`
            : 'Automatically pause audio after a set duration.'}
        </p>

        <div className="space-y-1.5">
          {options.map((opt) => (
            <button
              key={opt.mins}
              type="button"
              onClick={() => {
                onSetMinutes(opt.mins);
                onClose();
              }}
              className="w-full flex items-center justify-between px-3.5 py-2.5 rounded-lg bg-[#0c0c0f] hover:bg-white/[0.08] border border-white/[0.06] text-xs font-medium text-white transition-colors cursor-pointer"
            >
              <span>{opt.label}</span>
              <span className="text-zinc-500">{opt.note}</span>
            </button>
          ))}

          {secondsLeft > 0 && (
            <button
              type="button"
              onClick={() => {
                onCancelTimer();
                onClose();
              }}
              className="w-full mt-2 px-3.5 py-2 rounded-lg bg-red-500/15 hover:bg-red-500/25 text-red-400 text-xs font-semibold transition-colors cursor-pointer"
            >
              Turn Off Timer
            </button>
          )}
        </div>
      </div>
    </div>
  );
};

interface CreatePlaylistModalProps {
  open: boolean;
  onCreate: (name: string, description: string) => void;
  onClose: () => void;
}

export const CreatePlaylistModal: React.FC<CreatePlaylistModalProps> = ({
  open,
  onCreate,
  onClose,
}) => {
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (open) {
      setName('');
      setDescription('');
      setError('');
    }
  }, [open]);

  if (!open) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = name.trim();
    if (!clean) {
      setError('Please enter a playlist name.');
      return;
    }
    onCreate(clean, description.trim());
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={onClose}
    >
      <form
        role="dialog"
        aria-modal="true"
        aria-labelledby="create-pl-title"
        onClick={(e) => e.stopPropagation()}
        onSubmit={handleSubmit}
        className="w-full max-w-sm bg-[#141418] border border-white/10 rounded-xl p-6 space-y-4 shadow-2xl"
      >
        <div className="flex items-center justify-between pb-3 border-b border-white/[0.08]">
          <div className="flex items-center gap-2">
            <Plus className="w-4 h-4 text-[#1ed760]" />
            <h2 id="create-pl-title" className="text-base font-bold text-white">
              Create Playlist
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close create playlist dialog"
            className="p-1.5 rounded-md text-zinc-400 hover:text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="space-y-3">
          <div>
            <label htmlFor="playlist-name-input" className="block text-xs font-medium text-zinc-400 mb-1">
              Playlist Name
            </label>
            <input
              id="playlist-name-input"
              type="text"
              maxLength={BLUEPRINT_LIMITS.PLAYLIST_NAME_MAX}
              placeholder="Late Night Coding"
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                setError('');
              }}
              autoFocus
              className="w-full bg-[#0c0c0f] border border-white/10 focus:border-[#1ed760] rounded-lg px-3 py-2 text-sm text-white outline-none transition-colors"
            />
          </div>

          <div>
            <label htmlFor="playlist-desc-input" className="block text-xs font-medium text-zinc-400 mb-1">
              Description (optional)
            </label>
            <input
              id="playlist-desc-input"
              type="text"
              maxLength={BLUEPRINT_LIMITS.PLAYLIST_DESC_MAX}
              placeholder="Ambient synth and focus instrumentals"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full bg-[#0c0c0f] border border-white/10 focus:border-[#1ed760] rounded-lg px-3 py-2 text-sm text-white outline-none transition-colors"
            />
          </div>

          {error && <p className="text-xs text-red-400">{error}</p>}
        </div>

        <div className="flex items-center justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-lg text-xs font-medium text-zinc-400 hover:text-white cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="submit"
            className="px-4 py-2 rounded-lg bg-[#1ed760] hover:bg-[#1fdf64] text-black text-xs font-bold cursor-pointer"
          >
            Create Playlist
          </button>
        </div>
      </form>
    </div>
  );
};

interface AddToPlaylistModalProps {
  track: Track | null;
  playlists: Playlist[];
  onToggleTrackInPlaylist: (playlistId: string, trackId: string) => void;
  onCreateNew: () => void;
  onClose: () => void;
}

export const AddToPlaylistModal: React.FC<AddToPlaylistModalProps> = ({
  track,
  playlists,
  onToggleTrackInPlaylist,
  onCreateNew,
  onClose,
}) => {
  if (!track) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="add-pl-title"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-sm bg-[#141418] border border-white/10 rounded-xl p-6 space-y-4 shadow-2xl"
      >
        <div className="flex items-center justify-between pb-3 border-b border-white/[0.08]">
          <div className="flex items-center gap-2 min-w-0">
            <ListMusic className="w-4 h-4 text-[#1ed760] shrink-0" />
            <h2 id="add-pl-title" className="text-base font-bold text-white truncate">
              Add to Playlist
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close add to playlist dialog"
            className="p-1.5 rounded-md text-zinc-400 hover:text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="text-xs text-zinc-400 truncate">
          Track: <span className="text-zinc-200 font-medium">{track.title}</span>
        </div>

        {playlists.length === 0 ? (
          <div className="py-4 text-center space-y-3">
            <p className="text-xs text-zinc-400">You have no playlists yet.</p>
            <button
              type="button"
              onClick={() => {
                onClose();
                onCreateNew();
              }}
              className="px-4 py-2 rounded-lg bg-[#1ed760] text-black text-xs font-bold cursor-pointer"
            >
              Create First Playlist
            </button>
          </div>
        ) : (
          <div className="space-y-1.5 max-h-60 overflow-y-auto">
            {playlists.map((pl) => {
              const included = pl.trackIds.includes(track.id);
              return (
                <button
                  key={pl.id}
                  type="button"
                  onClick={() => onToggleTrackInPlaylist(pl.id, track.id)}
                  className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-lg border text-xs font-medium transition-colors cursor-pointer ${
                    included
                      ? 'bg-[#1ed760]/15 border-[#1ed760]/40 text-white'
                      : 'bg-[#0c0c0f] border-white/[0.06] text-zinc-300 hover:bg-white/[0.08]'
                  }`}
                >
                  <span className="truncate pr-2">{pl.name}</span>
                  <span className={included ? 'text-[#1ed760] font-semibold' : 'text-zinc-500'}>
                    {included ? 'Added' : 'Add'}
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};

interface ConfirmClearModalProps {
  open: boolean;
  trackCount: number;
  onConfirm: () => void;
  onClose: () => void;
}

export const ConfirmClearModal: React.FC<ConfirmClearModalProps> = ({
  open,
  trackCount,
  onConfirm,
  onClose,
}) => {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="clear-modal-title"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-sm bg-[#141418] border border-white/10 rounded-xl p-6 space-y-4 shadow-2xl"
      >
        <div className="flex items-center gap-2 text-red-400">
          <Trash2 className="w-4 h-4" />
          <h2 id="clear-modal-title" className="text-base font-bold text-white">
            Clear Library?
          </h2>
        </div>
        <p className="text-xs text-zinc-400 leading-relaxed">
          This removes all {trackCount} {trackCount === 1 ? 'track' : 'tracks'} from your current library and stops playback.
        </p>
        <div className="flex items-center justify-end gap-2 pt-1">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-lg text-xs font-medium text-zinc-400 hover:text-white cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={() => {
              onConfirm();
              onClose();
            }}
            className="px-4 py-2 rounded-lg bg-red-500 hover:bg-red-400 text-white text-xs font-bold cursor-pointer"
          >
            Remove All
          </button>
        </div>
      </div>
    </div>
  );
};
