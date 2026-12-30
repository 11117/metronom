import { t } from '../i18n.js';
const CONSTRAINTS = { audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false, channelCount: 1 } };

// Felhasználói kattintásból hívd (iOS miatt a kontextus még az első await előtt indul).
export async function openMic(fftSize, onEnded) {
  if (!navigator.mediaDevices?.getUserMedia) throw new Error(t('A mikrofon itt nem érhető el (HTTPS szükséges).'));
  const Context = window.AudioContext ?? window.webkitAudioContext;
  const context = new Context();
  const resumed = context.resume();
  let stream;
  try {
    stream = await navigator.mediaDevices.getUserMedia(CONSTRAINTS);
    await resumed;
  } catch (e) {
    stream?.getTracks().forEach((t) => t.stop());
    await context.close();
    throw e;
  }
  const source = context.createMediaStreamSource(stream);
  const analyser = context.createAnalyser();
  analyser.fftSize = fftSize;
  source.connect(analyser); // nincs kimenetre kötve: nem gerjed
  const track = stream.getAudioTracks()[0];
  track.addEventListener('ended', onEnded);
  return {
    context, analyser, settings: track.getSettings(),
    async close() {
      stream.getTracks().forEach((t) => t.stop());
      source.disconnect();
      if (context.state !== 'closed') await context.close();
    },
  };
}
