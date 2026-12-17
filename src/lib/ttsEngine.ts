import type { AppLanguage } from '../shared/types';

export interface TTSSettings {
  enabled: boolean;
  volume: number; // 0..100
  rate: number; // 0.7..1.4
  language: AppLanguage;
}

class ThaiTTSEngine {
  private settings: TTSSettings = {
    enabled: true,
    volume: 85,
    rate: 1.0,
    language: 'th',
  };
  private speaking = false;
  private listeners = new Set<(speaking: boolean) => void>();

  isSupported(): boolean {
    return typeof window !== 'undefined' && 'speechSynthesis' in window && typeof SpeechSynthesisUtterance !== 'undefined';
  }

  configure(next: Partial<TTSSettings>): void {
    this.settings = { ...this.settings, ...next };
    if (!this.settings.enabled) {
      this.stop();
    }
  }

  subscribe(listener: (speaking: boolean) => void): () => void {
    this.listeners.add(listener);
    listener(this.speaking);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private setSpeaking(val: boolean): void {
    this.speaking = val;
    this.listeners.forEach((fn) => fn(val));
  }

  private pickVoice(lang: AppLanguage): SpeechSynthesisVoice | null {
    if (!this.isSupported()) return null;
    const voices = window.speechSynthesis.getVoices();
    if (!voices || voices.length === 0) return null;
    const targetPrefix = lang === 'en' ? 'en' : 'th';
    const exact = voices.find((v) => v.lang.toLowerCase().startsWith(targetPrefix));
    if (exact) return exact;
    return voices[0] || null;
  }

  speak(text: string, overrideLang?: AppLanguage): boolean {
    if (!this.settings.enabled || !text.trim() || !this.isSupported()) {
      return false;
    }
    try {
      const synth = window.speechSynthesis;
      synth.cancel();
      const lang = overrideLang ?? this.settings.language;
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = lang === 'en' ? 'en-US' : 'th-TH';
      utterance.volume = Math.max(0, Math.min(1, this.settings.volume / 100));
      utterance.rate = Math.max(0.7, Math.min(1.4, this.settings.rate));
      utterance.pitch = 1.02;

      const voice = this.pickVoice(lang);
      if (voice) utterance.voice = voice;

      utterance.onstart = () => this.setSpeaking(true);
      utterance.onend = () => this.setSpeaking(false);
      utterance.onerror = () => this.setSpeaking(false);

      synth.speak(utterance);
      return true;
    } catch {
      this.setSpeaking(false);
      return false;
    }
  }

  stop(): void {
    if (!this.isSupported()) return;
    try {
      window.speechSynthesis.cancel();
    } catch {
      // Ignore synthesis cancel errors
    }
    this.setSpeaking(false);
  }
}

export const ttsEngine = new ThaiTTSEngine();
