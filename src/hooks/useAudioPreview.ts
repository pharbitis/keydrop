import { useCallback, useEffect, useRef, useState } from 'react';

export function useAudioPreview() {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [playingSid, setPlayingSid] = useState<number | null>(null);

  useEffect(() => {
    const audio = new Audio();
    audio.volume = 0.45;
    audio.addEventListener('ended', () => setPlayingSid(null));
    audio.addEventListener('error', () => setPlayingSid(null));
    audioRef.current = audio;
    return () => {
      audio.pause();
      audio.src = '';
    };
  }, []);

  const togglePreview = useCallback(
    (sid: number, url: string) => {
      const audio = audioRef.current;
      if (!audio) return;

      if (playingSid === sid) {
        audio.pause();
        setPlayingSid(null);
        return;
      }

      audio.pause();
      audio.src = url;
      setPlayingSid(sid);
      void audio.play().catch(() => {
        setPlayingSid(null);
      });
    },
    [playingSid]
  );

  const stopPreview = useCallback(() => {
    audioRef.current?.pause();
    setPlayingSid(null);
  }, []);

  return { playingSid, togglePreview, stopPreview };
}
