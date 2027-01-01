// Bridge to the Android app. In a browser `Native.on` is false and everything falls back to web APIs.
const A = typeof window !== 'undefined' ? window.ChaddNative : null;
export const Native = {
  on: !!A, amp: !!A && !!A.hasAmplitude?.(),
  vibrate(times, levels) { try { A.vibrate(times.join(','), levels ? levels.map(v => Math.max(0, Math.min(255, Math.round(v)))).join(',') : ''); } catch { } },
  stop() { try { A.stopVibration(); } catch { } },
  /** Turning speed of the phone in radians per second: around its x, y and z axes. */
  gyro() { try { const p = A.gyro().split(','); return [+p[0], +p[1], +p[2]]; } catch { return null; } },
  /** A line in the phone's log, which the emulator test reads. */
  note(t) { if (A) console.info(t); },
  sensors(on) { try { A.sensors(!!on); } catch { } }, ready(kind) { try { A.ready(kind); } catch { } }, failed(why) { try { A.failed(String(why)); } catch { } },
};
