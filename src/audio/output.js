// Közös lejátszási kimenet: a főhangerő minden hangforrásra hat.
let context = null, master = null, volume = 0.8;

export function getOutput() {
  if (!context) {
    context = new (window.AudioContext ?? window.webkitAudioContext)();
    master = context.createGain();
    master.gain.value = volume;
    master.connect(context.destination);
  }
  return { context, master };
}
export function setMasterVolume(value) {
  volume = Math.min(1, Math.max(0, value));
  if (master) master.gain.setTargetAtTime(volume, context.currentTime, 0.02);
}
export const getMasterVolume = () => volume;
