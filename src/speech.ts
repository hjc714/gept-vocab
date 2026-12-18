let voice: SpeechSynthesisVoice | null = null;
let slow = false;

function pick() {
  const vs = window.speechSynthesis?.getVoices() ?? [];
  const us = vs.filter(v => /en[-_]US/i.test(v.lang));
  voice = us.find(v => /Samantha|Ava|Allison|Google US/i.test(v.name)) ?? us[0] ?? vs.find(v => /^en/i.test(v.lang)) ?? null;
}

if (typeof window !== 'undefined' && window.speechSynthesis) {
  pick();
  window.speechSynthesis.onvoiceschanged = pick;
}

export function setSlow(v: boolean) { slow = v; }

export function say(text: string, opts: { slow?: boolean } = {}) {
  try {
    const s = window.speechSynthesis;
    if (!s) return;
    s.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = 'en-US';
    if (voice) u.voice = voice;
    const isSentence = text.includes(' ') && text.split(' ').length > 3;
    u.rate = opts.slow || slow ? 0.6 : isSentence ? 0.9 : 0.85;
    s.speak(u);
  } catch { /* speech not available */ }
}
