import React, { useState } from 'react';
import {
  Cloud,
  Disc3,
  HardDrive,
  Heart,
  ListPlus,
  Music2,
  Pause,
  Pencil,
  Play,
  Trash2,
} from 'lucide-react';
import type { Track } from '../types/music';
import { getDemoPalette } from '../utils/demoAudio';
import { formatSeconds } from '../utils/playerLogic';

interface TrackRowProps {
  track: Track;
  rowNumber: number;
  isCurrent: boolean;
  isPlaying: boolean;
  coverSrc: string;
  onPlay: (trackId: string) => void;
  onToggleLike: (trackId: string) => void;
  onOpenRename: (track: Track) => void;
  onOpenAddToPlaylist: (track: Track) => void;
  onRemove: (trackId: string) => void;
}

const TrackRow: React.FC<TrackRowProps> = React.memo(
  ({
    track,
    rowNumber,
    isCurrent,
    isPlaying,
    coverSrc,
    onPlay,
    onToggleLike,
    onOpenRename,
    onOpenAddToPlaylist,
    onRemove,
  }) => {
    const [imgError, setImgError] = useState(false);
    const [c1, c2] = getDemoPalette(track.id);

    return (
      <div
        data-testid={`track-row-${track.id}`}
        className={`group grid grid-cols-12 items-center px-3 md:px-4 py-2 rounded-lg transition-colors duration-150 ${
          isCurrent ? 'bg-white/[0.08]' : 'hover:bg-white/[0.04]'
        }`}
      >
        {/* Index / Play trigger */}
        <div className="col-span-1 flex items-center">
          <button
            type="button"
            onClick={() => onPlay(track.id)}
            aria-label={
              isCurrent && isPlaying ? `Pause ${track.title}` : `Play ${track.title}`
            }
            className="w-7 h-7 rounded-md flex items-center justify-center text-zinc-400 hover:text-white cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1ed760]"
          >
            {isCurrent && isPlaying ? (
              <span className="flex items-end gap-[2px] h-4" aria-hidden="true">
                <span className="eq-bar" />
                <span className="eq-bar" />
                <span className="eq-bar" />
                <span className="eq-bar" />
              </span>
            ) : (
              <>
                <span className="text-xs font-mono tabular-nums group-hover:hidden">
                  {rowNumber}
                </span>
                <span className="hidden group-hover:flex items-center justify-center text-white">
                  {isCurrent ? (
                    <Pause className="w-3.5 h-3.5 fill-current" />
                  ) : (
                    <Play className="w-3.5 h-3.5 fill-current translate-x-[1px]" />
                  )}
                </span>
              </>
            )}
          </button>
        </div>

        {/* Title & Artist */}
        <div className="col-span-7 sm:col-span-6 md:col-span-5 min-w-0 pr-2">
          <button
            type="button"
            onClick={() => onPlay(track.id)}
            className="w-full flex items-center gap-3 text-left min-w-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1ed760] rounded-md"
          >
            {coverSrc && !imgError ? (
              <img
                src={coverSrc}
                alt={`${track.title} artwork`}
                referrerPolicy="no-referrer"
                onError={() => setImgError(true)}
                className="w-10 h-10 rounded-md object-cover shrink-0 border border-white/[0.08]"
              />
            ) : (
              <div
                className="w-10 h-10 rounded-md flex items-center justify-center shrink-0 border border-white/[0.06]"
                style={{
                  background: `linear-gradient(135deg, ${c1}, ${c2})`,
                }}
              >
                <Music2
                  className={`w-4 h-4 ${isCurrent ? 'text-[#1ed760]' : 'text-zinc-300'}`}
                />
              </div>
            )}

            <div className="min-w-0 flex-1">
              <div
                className={`text-sm font-medium truncate ${
                  isCurrent ? 'text-[#1ed760]' : 'text-zinc-100'
                }`}
              >
                {track.title}
              </div>
              <div className="text-xs text-zinc-400 truncate flex items-center gap-1.5">
                <span className="truncate">{track.artist}</span>
                <span aria-hidden="true" className="text-zinc-600">·</span>
                <span className="text-[11px] font-mono text-zinc-500 shrink-0">
                  {track.format}
                </span>
              </div>
            </div>
          </button>
        </div>

        {/* Album & Sync Origin */}
        <div className="col-span-3 hidden md:flex items-center gap-2 min-w-0 pr-3 text-xs text-zinc-400">
          {track.source === 'cloud' ? (
            <Cloud className="w-3.5 h-3.5 text-[#1ed760] shrink-0" aria-label="Cloud synced" />
          ) : track.source === 'local' ? (
            <HardDrive className="w-3.5 h-3.5 text-zinc-500 shrink-0" aria-label="Local offline storage" />
          ) : (
            <Disc3 className="w-3.5 h-3.5 text-zinc-500 shrink-0" aria-label="Built-in studio track" />
          )}
          <span className="truncate">{track.album || 'Single'}</span>
        </div>

        {/* Actions & Duration */}
        <div className="col-span-4 sm:col-span-5 md:col-span-3 flex items-center justify-end gap-1 md:gap-2">
          <button
            type="button"
            onClick={() => onToggleLike(track.id)}
            aria-label={track.liked ? `Unlike ${track.title}` : `Like ${track.title}`}
            className="p-2 rounded-md text-zinc-400 hover:text-white transition-colors cursor-pointer"
          >
            <Heart
              className={`w-4 h-4 ${
                track.liked ? 'text-[#1ed760] fill-[#1ed760]' : ''
              }`}
            />
          </button>

          <button
            type="button"
            onClick={() => onOpenAddToPlaylist(track)}
            aria-label={`Add ${track.title} to playlist`}
            title="Add to playlist"
            className="p-2 rounded-md text-zinc-500 hover:text-white transition-colors cursor-pointer hidden sm:inline-flex"
          >
            <ListPlus className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={() => onOpenRename(track)}
            aria-label={`Rename ${track.title}`}
            title="Rename"
            className="p-2 rounded-md text-zinc-500 hover:text-white transition-colors cursor-pointer"
          >
            <Pencil className="w-3.5 h-3.5" />
          </button>

          <span className="hidden sm:inline-block w-11 text-right text-xs font-mono tabular-nums text-zinc-400">
            {track.duration > 0 ? formatSeconds(track.duration) : '--:--'}
          </span>

          <button
            type="button"
            onClick={() => onRemove(track.id)}
            aria-label={`Remove ${track.title}`}
            title="Remove track"
            className="p-2 rounded-md text-zinc-500 hover:text-red-400 transition-colors cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    );
  }
);

TrackRow.displayName = 'TrackRow';

interface TrackListProps {
  tracks: Track[];
  currentTrackId: string | null;
  isPlaying: boolean;
  localCoverMap: Record<string, string>;
  searchQuery: string;
  emptyContext: string;
  onPlay: (trackId: string) => void;
  onToggleLike: (trackId: string) => void;
  onOpenRename: (track: Track) => void;
  onOpenAddToPlaylist: (track: Track) => void;
  onRemove: (trackId: string) => void;
  onAddMusic: () => void;
  onClearSearch: () => void;
}

export const TrackList: React.FC<TrackListProps> = ({
  tracks,
  currentTrackId,
  isPlaying,
  localCoverMap,
  searchQuery,
  emptyContext,
  onPlay,
  onToggleLike,
  onOpenRename,
  onOpenAddToPlaylist,
  onRemove,
  onAddMusic,
  onClearSearch,
}) => {
  if (tracks.length === 0) {
    return (
      <div className="border border-white/[0.06] bg-[#121215] rounded-xl p-10 text-center space-y-3">
        <div className="w-11 h-11 rounded-lg bg-zinc-800/80 mx-auto flex items-center justify-center text-zinc-400">
          <Music2 className="w-5 h-5" />
        </div>
        <div className="text-sm font-semibold text-white">
          {searchQuery ? `No tracks match "${searchQuery}"` : emptyContext}
        </div>
        <p className="text-xs text-zinc-400 max-w-sm mx-auto">
          {searchQuery
            ? 'Try searching by song title, artist, album, or audio format.'
            : 'Drop MP3, WAV, FLAC, M4A, or OGG files anywhere on the window or click below to import.'}
        </p>
        <div className="pt-1">
          {searchQuery ? (
            <button
              type="button"
              onClick={onClearSearch}
              className="px-4 py-2 rounded-lg bg-white/[0.08] hover:bg-white/[0.14] text-xs font-semibold text-white transition-colors cursor-pointer"
            >
              Clear Search
            </button>
          ) : (
            <button
              type="button"
              onClick={onAddMusic}
              className="px-4 py-2 rounded-lg bg-[#1ed760] hover:bg-[#1fdf64] text-xs font-bold text-black transition-colors cursor-pointer"
            >
              Add Audio Files
            </button>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="border border-white/[0.06] bg-[#121215] rounded-xl overflow-hidden">
      <div className="grid grid-cols-12 items-center px-3 md:px-4 py-2.5 border-b border-white/[0.06] text-[11px] font-medium text-zinc-500 tracking-wide">
        <div className="col-span-1 w-7 text-center">#</div>
        <div className="col-span-7 sm:col-span-6 md:col-span-5">Title & Artist</div>
        <div className="col-span-3 hidden md:block">Album</div>
        <div className="col-span-4 sm:col-span-5 md:col-span-3 text-right pr-2">
          Actions & Duration
        </div>
      </div>

      <div className="divide-y divide-white/[0.03] p-1.5">
        {tracks.map((track, idx) => (
          <TrackRow
            key={track.id}
            track={track}
            rowNumber={idx + 1}
            isCurrent={currentTrackId === track.id}
            isPlaying={isPlaying}
            coverSrc={track.coverUrl || localCoverMap[track.id] || ''}
            onPlay={onPlay}
            onToggleLike={onToggleLike}
            onOpenRename={onOpenRename}
            onOpenAddToPlaylist={onOpenAddToPlaylist}
            onRemove={onRemove}
          />
        ))}
      </div>
    </div>
  );
};
