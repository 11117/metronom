// iPhone: a webes hangot a néma kapcsoló alapból elnémítja. Az Audio Session API-val (Safari 16.4+)
// jelezzük, hogy a metronóm „lejátszás”, amit néma módban is hallani kell. Más böngészőben nem tesz semmit.
let playing = false, recording = false;

function apply() {
  const session = globalThis.navigator?.audioSession;
  if (!session) return;
  // mikrofonhoz play-and-record kell; ha semmi nem szól, visszaadjuk az alapállapotot
  try { session.type = recording ? 'play-and-record' : playing ? 'playback' : 'auto'; } catch { /* nem támogatott */ }
}
export const setPlaying = (on) => { playing = on; apply(); };
export const setRecording = (on) => { recording = on; apply(); };
