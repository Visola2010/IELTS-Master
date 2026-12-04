export interface AudioSegment {
  id: string;
  speaker: string;
  accent: 'en-GB' | 'en-AU' | 'en-US' | 'en-CA';
  accentLabel: string;
  text: string;
}

export function speakSingleWord(word: string, accent: 'en-GB' | 'en-US' = 'en-GB'): void {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
  window.speechSynthesis.cancel();
  const utter = new SpeechSynthesisUtterance(word);
  utter.lang = accent;
  utter.rate = 0.92;
  const voices = window.speechSynthesis.getVoices();
  const match = voices.find((v) => v.lang.toLowerCase().startsWith(accent.toLowerCase())) || voices.find((v) => v.lang.startsWith('en'));
  if (match) utter.voice = match;
  window.speechSynthesis.speak(utter);
}

export class ListeningAudioController {
  private segments: AudioSegment[] = [];
  private currentIndex = 0;
  private playing = false;
  private rate = 1.0;
  private fallbackTimer: number | null = null;
  private onLineChange?: (index: number, lineId: string) => void;
  private onStatusChange?: (playing: boolean) => void;

  constructor(
    segments: AudioSegment[],
    callbacks: {
      onLineChange?: (index: number, lineId: string) => void;
      onStatusChange?: (playing: boolean) => void;
    }
  ) {
    this.segments = segments;
    this.onLineChange = callbacks.onLineChange;
    this.onStatusChange = callbacks.onStatusChange;
  }

  public setSegments(segments: AudioSegment[]) {
    this.stop();
    this.segments = segments;
    this.currentIndex = 0;
  }

  public setRate(rate: number) {
    this.rate = rate;
    if (this.playing) {
      const idx = this.currentIndex;
      this.pause();
      this.playFrom(idx);
    }
  }

  public playFrom(index: number) {
    if (index < 0 || index >= this.segments.length) {
      this.stop();
      return;
    }
    this.clearTimers();
    if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    this.currentIndex = index;
    this.playing = true;
    this.onStatusChange?.(true);
    this.speakCurrent();
  }

  public pause() {
    this.playing = false;
    this.clearTimers();
    if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    this.onStatusChange?.(false);
  }

  public stop() {
    this.pause();
    this.currentIndex = 0;
  }

  private clearTimers() {
    if (this.fallbackTimer !== null) {
      window.clearTimeout(this.fallbackTimer);
      this.fallbackTimer = null;
    }
  }

  private pickVoice(accent: string, speaker: string): SpeechSynthesisVoice | undefined {
    if (!('speechSynthesis' in window)) return undefined;
    const voices = window.speechSynthesis.getVoices();
    const enVoices = voices.filter((v) => v.lang.toLowerCase().startsWith('en'));
    if (enVoices.length === 0) return undefined;

    const exact = enVoices.filter((v) => v.lang.toLowerCase().replace('_', '-').startsWith(accent.toLowerCase()));
    const pool = exact.length > 0 ? exact : enVoices;

    // Give different speakers slightly distinct voice indices when multiple voices exist
    const hash = speaker.split('').reduce((acc, ch) => acc + ch.charCodeAt(0), 0);
    return pool[hash % pool.length];
  }

  private speakCurrent() {
    if (!this.playing) return;
    if (this.currentIndex >= this.segments.length) {
      this.playing = false;
      this.onStatusChange?.(false);
      return;
    }

    const seg = this.segments[this.currentIndex];
    this.onLineChange?.(this.currentIndex, seg.id);

    const hasSpeech = typeof window !== 'undefined' && 'speechSynthesis' in window;
    const voices = hasSpeech ? window.speechSynthesis.getVoices() : [];

    if (hasSpeech) {
      const utter = new SpeechSynthesisUtterance(seg.text);
      utter.lang = seg.accent;
      utter.rate = this.rate;
      const voice = this.pickVoice(seg.accent, seg.speaker);
      if (voice) utter.voice = voice;

      // Slight pitch differentiation per speaker
      const speakerHash = seg.speaker.length % 3;
      utter.pitch = speakerHash === 0 ? 1.0 : speakerHash === 1 ? 0.94 : 1.07;

      let advanced = false;
      const advance = () => {
        if (advanced || !this.playing) return;
        advanced = true;
        this.clearTimers();
        this.currentIndex += 1;
        this.fallbackTimer = window.setTimeout(() => this.speakCurrent(), 350);
      };

      utter.onend = advance;
      utter.onerror = advance;

      // Safety fallback in case a browser speech engine never fires onend (e.g. headless environments)
      const approxMs = Math.max(2500, Math.round((seg.text.split(/\s+/).length / (2.3 * this.rate)) * 1000) + 1800);
      if (voices.length === 0) {
        this.fallbackTimer = window.setTimeout(advance, Math.min(approxMs, 4500));
      } else {
        this.fallbackTimer = window.setTimeout(advance, approxMs + 4000);
      }

      window.speechSynthesis.speak(utter);
    } else {
      const approxMs = Math.max(2200, Math.round((seg.text.split(/\s+/).length / (2.4 * this.rate)) * 1000));
      this.fallbackTimer = window.setTimeout(() => {
        this.currentIndex += 1;
        this.speakCurrent();
      }, approxMs);
    }
  }
}
