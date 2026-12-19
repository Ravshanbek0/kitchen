// Tashqi audio fayl talab qilmaydigan oddiy "buyurtma tayyor" signali — Web Audio API orqali.
// Brauzerlar audio'ni faqat foydalanuvchi harakatidan keyin ishga tushiradi, shuning uchun
// AudioContext birinchi marta haqiqiy foydalanuvchi bosishida (login) yaratiladi.
let ctx = null;

function getContext() {
  if (!ctx) {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return null;
    ctx = new Ctx();
  }
  if (ctx.state === "suspended") ctx.resume().catch(() => {});
  return ctx;
}

export function unlockSound() {
  getContext();
}

export function playOrderReadyChime() {
  const audio = getContext();
  if (!audio) return;
  const notes = [1174.66, 880];
  notes.forEach((freq, i) => {
    const osc = audio.createOscillator();
    const gain = audio.createGain();
    osc.type = "sine";
    osc.frequency.value = freq;
    const start = audio.currentTime + i * 0.16;
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(0.35, start + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.32);
    osc.connect(gain).connect(audio.destination);
    osc.start(start);
    osc.stop(start + 0.34);
  });
}
