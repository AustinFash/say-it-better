import { startTalking, stopTalking } from '../lib/practice';
import { isLocked, useApp } from '../lib/store';

export function MicButton({ hasWords, timeUp = false }: { hasWords: boolean; timeUp?: boolean }) {
  const mic = useApp((s) => s.mic);
  const phase = useApp((s) => s.phase);
  if (mic === null) return null;
  const recording = phase === 'recording';
  return (
    <button className="go" disabled={!mic || (isLocked(phase) && !recording) || (!recording && timeUp)} onClick={() => (recording ? void stopTalking() : startTalking())}>
      {recording ? 'Stop' : mic === undefined ? 'Connecting mic…' : phase === 'starting' ? 'Starting…' : hasWords ? 'Keep talking' : 'Start talking'}
    </button>
  );
}
