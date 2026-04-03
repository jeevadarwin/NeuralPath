import { useEffect, useRef, useCallback, useState } from 'react';

interface UseQuizSecurityOptions {
  onSecurityBreach: () => void;
  enabled: boolean;
}

export function useQuizSecurity({ onSecurityBreach, enabled }: UseQuizSecurityOptions) {
  const initialWidth = useRef<number>(window.innerWidth);
  const initialHeight = useRef<number>(window.innerHeight);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const breachTriggered = useRef(false);

  const triggerBreach = useCallback(() => {
    if (!breachTriggered.current && enabled) {
      breachTriggered.current = true;
      onSecurityBreach();
    }
  }, [onSecurityBreach, enabled]);

  const enterFullscreen = useCallback(async () => {
    try {
      await document.documentElement.requestFullscreen();
      setIsFullscreen(true);
      breachTriggered.current = false;
      initialWidth.current = window.innerWidth;
      initialHeight.current = window.innerHeight;
    } catch (err) {
      console.error('Failed to enter fullscreen:', err);
    }
  }, []);

  const exitFullscreen = useCallback(async () => {
    try {
      if (document.fullscreenElement) {
        await document.exitFullscreen();
      }
      setIsFullscreen(false);
    } catch (err) {
      console.error('Failed to exit fullscreen:', err);
    }
  }, []);

  useEffect(() => {
    // Reset the breach lock whenever the enabled state changes,
    // so each new quiz attempt starts clean.
    if (!enabled) {
      breachTriggered.current = false;
    }
  }, [enabled]);

  useEffect(() => {
    if (!enabled) return;

    const handleFullscreenChange = () => {
      const isFs = !!document.fullscreenElement;
      setIsFullscreen(isFs);
      // Only fire a breach if we LOSE fullscreen (not when we enter it)
      if (!isFs && enabled && !breachTriggered.current) {
        triggerBreach();
      }
    };

    const handleResize = () => {
      if (!document.fullscreenElement || !enabled) return;
      const widthDiff = Math.abs(window.innerWidth - initialWidth.current);
      const heightDiff = Math.abs(window.innerHeight - initialHeight.current);
      // Allow small fluctuations (e.g., scrollbar appearance), flag anything > 50px
      if (widthDiff > 50 || heightDiff > 50) {
        triggerBreach();
      }
    };

    const handleVisibilityChange = () => {
      if (document.hidden && enabled) {
        triggerBreach();
      }
    };

    document.addEventListener('fullscreenchange', handleFullscreenChange);
    window.addEventListener('resize', handleResize);
    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      document.removeEventListener('fullscreenchange', handleFullscreenChange);
      window.removeEventListener('resize', handleResize);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [enabled, triggerBreach]);

  return { isFullscreen, enterFullscreen, exitFullscreen };
}
