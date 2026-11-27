import React, { useState } from 'react';
import {
  Heart,
  Moon,
  Music2,
  Pause,
  Play,
  Repeat,
  Repeat1,
  Shuffle,
  SkipBack,
  SkipForward,
  Sliders,
  Volume1,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type { RepeatMode, Track } from '../types/music';
import { getDemoPalette } from '../utils/demoAudio';
import { formatCountdown, formatSeconds } from '../utils/playerLogic';

interface PlayerBarProps {
  track: Track | null;
  coverSrc: string;
  isPlaying: boolean;
  currentTime: number;
  duration: number;
  volume: number;
  isMuted: boolean;
  isShuffle: boolean;
  repeatMode: RepeatMode;
  sleepSecondsLeft: number;
  eqPreset: string;
  onTogglePlay: () => void;
  onNext: () => void;
  onPrev: () => void;
  onSeek: (timeSec: number) => void;
  onVolumeChange: (vol: number) => void;
  onToggleMute: () => void;
  onToggleShuffle: () => void;
  onCycleRepeat: () => void;
  onToggleLikeCurrent: () => void;
  onOpenEqualizer: () => void;
  onOpenSleepTimer: () => void;
  onJumpToActiveTrack: () => void;
}

export const PlayerBar: React.FC<PlayerBarProps> = ({
  track,
  coverSrc,
  isPlaying,
  currentTime,
  duration,
  volume,
  isMuted,
  isShuffle,
  repeatMode,
  sleepSecondsLeft,
  eqPreset,
  onTogglePlay,
  onNext,
  onPrev,
  onSeek,
  onVolumeChange,
  onToggleMute,
  onToggleShuffle,
  onCycleRepeat,
  onToggleLikeCurrent,
  onOpenEqualizer,
  onOpenSleepTimer,
  onJumpToActiveTrack,
}) => {
  const [imgError, setImgError] = useState(false);
  const progressPct = duration > 0 ? Math.min(100, (currentTime / duration) * 100) : 0;
  const effectiveVolume = isMuted ? 0 : volume;
  const [c1, c2] = track ? getDemoPalette(track.id) : ['#27272a', '#09090b'];

  return (
    <footer className="h-[78px] bg-[#0e0e11] border-t border-white/[0.08] px-3 md:px-5 flex items-center justify-between gap-3 shrink-0 z-30">
      {/* Left: Now Playing Track */}
      <div className="flex items-center gap-3 w-[34%] md:w-[28%] min-w-[130px]">
        <button
          type="button"
          onClick={onJumpToActiveTrack}
          disabled={!track}
          aria-label={track ? `Show active track ${track.title}` : 'No track selected'}
          className="flex items-center gap-3 min-w-0 text-left group cursor-pointer disabled:cursor-default focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1ed760] rounded-md"
        >
          {coverSrc && !imgError ? (
            <img
              src={coverSrc}
              alt={track ? `${track.title} cover` : 'Cover art'}
              referrerPolicy="no-referrer"
              onError={() => setImgError(true)}
              className="w-11 h-11 md:w-12 md:h-12 rounded-md object-cover shrink-0 border border-white/10"
            />
          ) : (
            <div
              className="w-11 h-11 md:w-12 md:h-12 rounded-md flex items-center justify-center shrink-0 border border-white/[0.08]"
              style={{ background: `linear-gradient(135deg, ${c1}, ${c2})` }}
            >
              <Music2 className="w-5 h-5 text-[#1ed760]" />
            </div>
          )}

          <div className="min-w-0">
            <div
              data-testid="now-playing-title"
              className="text-xs md:text-sm font-semibold text-white truncate group-hover:underline"
            >
              {track ? track.title : 'No track selected'}
            </div>
            <div className="text-[11px] text-zinc-400 truncate">
              {track ? track.artist : 'Choose a track to begin'}
            </div>
          </div>
        </button>

        {track && (
          <button
            type="button"
            onClick={onToggleLikeCurrent}
            aria-label={track.liked ? `Unlike ${track.title}` : `Like ${track.title}`}
            className="p-2 rounded-md text-zinc-400 hover:text-white transition-colors shrink-0 cursor-pointer"
          >
            <Heart
              className={`w-4 h-4 ${
                track.liked ? 'text-[#1ed760] fill-[#1ed760]' : ''
              }`}
            />
          </button>
        )}
      </div>

      {/* Center: Playback Controls & Precision Scrubber */}
      <div className="flex flex-col items-center gap-1.5 flex-1 max-w-xl">
        <div className="flex items-center gap-3 md:gap-5">
          <button
            type="button"
            onClick={onToggleShuffle}
            aria-label={isShuffle ? 'Disable shuffle' : 'Enable shuffle'}
            aria-pressed={isShuffle}
            className={`hidden sm:inline-flex p-1.5 rounded-md transition-colors cursor-pointer ${
              isShuffle ? 'text-[#1ed760]' : 'text-zinc-400 hover:text-white'
            }`}
          >
            <Shuffle className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={onPrev}
            aria-label="Previous track"
            className="p-1.5 rounded-md text-zinc-300 hover:text-white transition-colors cursor-pointer"
          >
            <SkipBack className="w-4 h-4 fill-current" />
          </button>

          <button
            type="button"
            onClick={onTogglePlay}
            aria-label={isPlaying ? 'Pause playback' : 'Play playback'}
            className="w-9 h-9 rounded-full bg-white hover:bg-zinc-200 text-black flex items-center justify-center transition-transform duration-150 active:scale-95 cursor-pointer"
          >
            {isPlaying ? (
              <Pause className="w-4 h-4 fill-current" />
            ) : (
              <Play className="w-4 h-4 fill-current translate-x-[1px]" />
            )}
          </button>

          <button
            type="button"
            onClick={onNext}
            aria-label="Next track"
            className="p-1.5 rounded-md text-zinc-300 hover:text-white transition-colors cursor-pointer"
          >
            <SkipForward className="w-4 h-4 fill-current" />
          </button>

          <button
            type="button"
            onClick={onCycleRepeat}
            aria-label={`Repeat mode: ${repeatMode}`}
            className={`hidden sm:inline-flex p-1.5 rounded-md transition-colors cursor-pointer ${
              repeatMode !== 'off' ? 'text-[#1ed760]' : 'text-zinc-400 hover:text-white'
            }`}
          >
            {repeatMode === 'one' ? (
              <Repeat1 className="w-4 h-4" />
            ) : (
              <Repeat className="w-4 h-4" />
            )}
          </button>
        </div>

        {/* Scrubber */}
        <div className="w-full flex items-center gap-2.5">
          <span
            data-testid="current-time-label"
            className="w-9 text-right text-[11px] font-mono tabular-nums text-zinc-400 shrink-0"
          >
            {formatSeconds(currentTime)}
          </span>
          <input
            type="range"
            aria-label="Seek timeline"
            min={0}
            max={duration || 100}
            step={0.1}
            value={Math.min(currentTime, duration || 100)}
            onChange={(e) => onSeek(parseFloat(e.target.value))}
            className="studio-range flex-1 h-4"
            style={{
              backgroundImage: `linear-gradient(to right, #1ed760 ${progressPct}%, #27272a ${progressPct}%)`,
              backgroundSize: '100% 4px',
              backgroundPosition: 'center',
              backgroundRepeat: 'no-repeat',
            }}
          />
          <span className="w-9 text-[11px] font-mono tabular-nums text-zinc-400 shrink-0">
            {formatSeconds(duration)}
          </span>
        </div>
      </div>

      {/* Right: EQ, Sleep Timer & Master Volume */}
      <div className="hidden md:flex items-center justify-end gap-2.5 w-[28%] min-w-[180px]">
        <button
          type="button"
          onClick={onOpenEqualizer}
          aria-label={`Open equalizer (${eqPreset})`}
          title={`Equalizer: ${eqPreset}`}
          className={`p-2 rounded-md transition-colors cursor-pointer ${
            eqPreset !== 'Flat' ? 'text-[#1ed760]' : 'text-zinc-400 hover:text-white'
          }`}
        >
          <Sliders className="w-4 h-4" />
        </button>

        <button
          type="button"
          onClick={onOpenSleepTimer}
          aria-label={
            sleepSecondsLeft > 0
              ? `Sleep timer active: ${formatCountdown(sleepSecondsLeft)} remaining`
              : 'Open sleep timer'
          }
          className={`inline-flex items-center gap-1.5 p-2 rounded-md text-xs font-mono tabular-nums transition-colors cursor-pointer ${
            sleepSecondsLeft > 0 ? 'text-[#1ed760]' : 'text-zinc-400 hover:text-white'
          }`}
        >
          <Moon className="w-4 h-4" />
          {sleepSecondsLeft > 0 && <span>{formatCountdown(sleepSecondsLeft)}</span>}
        </button>

        <button
          type="button"
          onClick={onToggleMute}
          aria-label={isMuted || volume === 0 ? 'Unmute volume' : 'Mute volume'}
          className="p-2 rounded-md text-zinc-400 hover:text-white transition-colors cursor-pointer"
        >
          {effectiveVolume === 0 ? (
            <VolumeX className="w-4 h-4 text-red-400" />
          ) : effectiveVolume < 0.5 ? (
            <Volume1 className="w-4 h-4" />
          ) : (
            <Volume2 className="w-4 h-4" />
          )}
        </button>

        <input
          type="range"
          aria-label="Master volume"
          min={0}
          max={1}
          step={0.01}
          value={effectiveVolume}
          onChange={(e) => onVolumeChange(parseFloat(e.target.value))}
          className="studio-range w-24 h-4"
          style={{
            backgroundImage: `linear-gradient(to right, #e4e4e7 ${effectiveVolume * 100}%, #27272a ${effectiveVolume * 100}%)`,
            backgroundSize: '100% 4px',
            backgroundPosition: 'center',
            backgroundRepeat: 'no-repeat',
          }}
        />
      </div>
    </footer>
  );
};
