export function speak(text: string, rate = 1) {
  if (typeof speechSynthesis === 'undefined') return;
  const u = new SpeechSynthesisUtterance(text);
  u.lang = 'ja-JP';
  u.rate = rate;
  speechSynthesis.cancel();
  speechSynthesis.speak(u);
}

/** Reads one line and resolves when it is done (or speech was cancelled). Unlike `speak` it queues behind what is playing. */
export function speakAsync(text: string, rate = 1): Promise<void> {
  if (typeof speechSynthesis === 'undefined') return Promise.resolve();
  return new Promise((done) => {
    const u = new SpeechSynthesisUtterance(text);
    u.lang = 'ja-JP';
    u.rate = rate;
    u.onend = u.onerror = () => done();
    speechSynthesis.speak(u);
  });
}
