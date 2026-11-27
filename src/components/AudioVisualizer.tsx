import React, { useEffect, useRef } from 'react';

interface AudioVisualizerProps {
  analyser: AnalyserNode | null;
  isPlaying: boolean;
  accentHex?: string;
}

export const AudioVisualizer: React.FC<AudioVisualizerProps> = React.memo(
  ({ analyser, isPlaying, accentHex = '#1ed760' }) => {
    const canvasRef = useRef<HTMLCanvasElement | null>(null);
    const peaksRef = useRef<Float32Array>(new Float32Array(48));

    useEffect(() => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const prefersReduced =
        typeof window !== 'undefined' &&
        window.matchMedia('(prefers-reduced-motion: reduce)').matches;

      let rafId = 0;
      let width = 0;
      let height = 0;
      let drawRef: ((ts: number) => void) | null = null;

      const resize = () => {
        const rect = canvas.getBoundingClientRect();
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        width = Math.max(120, Math.floor(rect.width));
        height = Math.max(48, Math.floor(rect.height));
        canvas.width = Math.floor(width * dpr);
        canvas.height = Math.floor(height * dpr);
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        if (drawRef) drawRef(performance.now());
      };

      const barCount = 44;
      const freqData = analyser ? new Uint8Array(analyser.frequencyBinCount) : null;
      const peaks = peaksRef.current;

      const drawFrame = (ts: number) => {
        ctx.clearRect(0, 0, width, height);

        // Subtle studio reference dB grid lines
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.05)';
        ctx.lineWidth = 1;
        for (const ratio of [0.25, 0.5, 0.75]) {
          const gy = Math.round(height * ratio) + 0.5;
          ctx.beginPath();
          ctx.moveTo(0, gy);
          ctx.lineTo(width, gy);
          ctx.stroke();
        }

        const gap = 3;
        const barWidth = Math.max(2, (width - gap * (barCount - 1)) / barCount);

        if (analyser && freqData && isPlaying) {
          analyser.getByteFrequencyData(freqData);
        }

        const gradient = ctx.createLinearGradient(0, height, 0, 0);
        gradient.addColorStop(0, 'rgba(30, 215, 96, 0.25)');
        gradient.addColorStop(0.55, accentHex);
        gradient.addColorStop(1, '#86efac');

        const idleGradient = ctx.createLinearGradient(0, height, 0, 0);
        idleGradient.addColorStop(0, 'rgba(30, 215, 96, 0.14)');
        idleGradient.addColorStop(1, 'rgba(30, 215, 96, 0.45)');

        for (let i = 0; i < barCount; i++) {
          let level = 0.16;

          if (isPlaying && freqData && freqData.length > 0) {
            const binStart = Math.floor((i / barCount) * (freqData.length * 0.65));
            const binEnd = Math.max(binStart + 1, Math.floor(((i + 1) / barCount) * (freqData.length * 0.65)));
            let sum = 0;
            for (let b = binStart; b < binEnd; b++) {
              sum += freqData[b];
            }
            const avg = sum / Math.max(1, binEnd - binStart) / 255;
            const harmonicFallback =
              0.22 +
              0.32 * Math.abs(Math.sin(ts * 0.0044 + i * 0.34)) +
              0.22 * Math.abs(Math.cos(ts * 0.0028 - i * 0.21));
            level = avg > 0.02 ? Math.max(0.12, avg) : harmonicFallback;
          } else {
            // Crisp symmetric studio resting profile
            const norm = i / (barCount - 1);
            const bell = Math.sin(norm * Math.PI);
            const ripple = 0.5 + 0.5 * Math.sin(i * 0.55);
            level = 0.14 + bell * 0.28 + ripple * 0.12;
          }

          if (level > peaks[i]) {
            peaks[i] = level;
          } else {
            peaks[i] = Math.max(level, peaks[i] - 0.014);
          }

          const barH = Math.max(4, Math.round(level * (height - 8)));
          const x = i * (barWidth + gap);
          const y = height - barH;

          ctx.fillStyle = isPlaying ? gradient : idleGradient;
          ctx.beginPath();
          ctx.roundRect(x, y, barWidth, barH, 2);
          ctx.fill();

          if (isPlaying) {
            const peakY = Math.max(2, height - Math.round(peaks[i] * (height - 8)) - 3);
            ctx.fillStyle = 'rgba(255, 255, 255, 0.78)';
            ctx.fillRect(x, peakY, barWidth, 2);
          }
        }

      };

      drawRef = drawFrame;
      resize();
      const observer = new ResizeObserver(resize);
      observer.observe(canvas);

      const tick = (ts: number) => {
        drawFrame(ts);
        if (isPlaying && !prefersReduced) {
          rafId = requestAnimationFrame(tick);
        }
      };

      if (isPlaying && !prefersReduced) {
        rafId = requestAnimationFrame(tick);
      }

      return () => {
        cancelAnimationFrame(rafId);
        observer.disconnect();
      };
    }, [analyser, isPlaying, accentHex]);

    return (
      <canvas
        ref={canvasRef}
        data-testid="audio-visualizer-canvas"
        aria-label={isPlaying ? 'Live audio frequency spectrum' : 'Audio spectrum idle'}
        className="w-full h-20 md:h-24 block rounded-lg"
      />
    );
  }
);

AudioVisualizer.displayName = 'AudioVisualizer';
