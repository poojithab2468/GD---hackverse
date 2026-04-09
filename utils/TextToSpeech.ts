/**
 * TextToSpeech Utility
 * Wrapper for Web Speech API (speechSynthesis)
 */

export interface VoiceOptions {
    rate?: number;
    pitch?: number;
    volume?: number;
    lang?: string;
    voiceIndex?: number;
}

class TextToSpeech {
    private synth: SpeechSynthesis | null = typeof window !== 'undefined' ? window.speechSynthesis : null;
    private isSpeakingInternal: boolean = false;

    public get isSpeaking(): boolean {
        return this.isSpeakingInternal;
    }

    public speak(text: string, options: VoiceOptions = {}, onEnd?: () => void): void {
        if (!this.synth) return;

        this.stop();

        const utterance = new SpeechSynthesisUtterance(text);
        utterance.rate = options.rate || 1.0;
        utterance.pitch = options.pitch || 1.0;
        utterance.volume = options.volume || 1.0;
        utterance.lang = options.lang || 'en-US';

        const voices = this.synth.getVoices();
        if (options.voiceIndex !== undefined && voices[options.voiceIndex]) {
            utterance.voice = voices[options.voiceIndex];
        } else if (voices.length > 0) {
            // Find a good English voice if available
            const preferred = voices.find(v => v.lang.startsWith('en') && v.name.includes('Google'));
            if (preferred) utterance.voice = preferred;
        }

        utterance.onstart = () => {
            this.isSpeakingInternal = true;
        };

        utterance.onend = () => {
            this.isSpeakingInternal = false;
            if (onEnd) onEnd();
        };

        utterance.onerror = (e) => {
            console.error("TTS Error:", e);
            this.isSpeakingInternal = false;
            if (onEnd) onEnd();
        };

        this.synth.speak(utterance);
    }

    public stop(): void {
        if (this.synth) {
            this.synth.cancel();
            this.isSpeakingInternal = false;
        }
    }

    public getVoices(): SpeechSynthesisVoice[] {
        return this.synth ? this.synth.getVoices() : [];
    }
}

export const tts = new TextToSpeech();
