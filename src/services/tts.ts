export function speak(
  text: string,
  onEnd?: () => void
): SpeechSynthesisUtterance {
  stop();

  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = 'fr-FR';
  utterance.rate = 0.9;
  utterance.pitch = 1.1;

  // Try to find a French voice
  const voices = speechSynthesis.getVoices();
  const frenchVoice = voices.find(
    (v) => v.lang.startsWith('fr') && v.name.includes('female')
  ) || voices.find((v) => v.lang.startsWith('fr'));

  if (frenchVoice) {
    utterance.voice = frenchVoice;
  }

  if (onEnd) {
    utterance.onend = onEnd;
  }

  speechSynthesis.speak(utterance);
  return utterance;
}

export function stop() {
  speechSynthesis.cancel();
}

export function pause() {
  speechSynthesis.pause();
}

export function resume() {
  speechSynthesis.resume();
}

export function isSpeaking(): boolean {
  return speechSynthesis.speaking;
}
