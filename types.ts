
export interface ApiConfig {
  id: string;
  name: string;
  model: string;
  status: 'active' | 'standby' | 'failed' | 'validating';
  latency?: number;
}

export interface GenerationRequest {
  prompt: string;
  ratio: string;
  tags: string[];
}

export interface GeneratedImage {
  id: string;
  url: string;
  prompt: string;
  timestamp: number;
  configId: string;
  size?: string;
}

export interface LogEntry {
  id: string;
  timestamp: number;
  level: 'info' | 'success' | 'warn' | 'error';
  message: string;
  source: string;
}

export enum AspectRatio {
  SQUARE = '1:1',
  PORTRAIT = '9:16',
  LANDSCAPE = '16:9',
  WIDE = '4:3',
  TALL = '3:4'
}

export type ImageSize = '1K' | '2K' | '4K';

export const PRESET_TAGS = [
  "Cyberpunk", "Photorealistic", "Anime", "Oil Painting", 
  "Cinematic", "Studio Lighting", "Vaporwave", "Minimalist"
];

// Allow string for custom cloned IDs, but keep presets for typing
export type VoiceName = 'Puck' | 'Charon' | 'Kore' | 'Fenrir' | 'Zephyr' | string;
export const VOICE_NAMES: VoiceName[] = ['Puck', 'Charon', 'Kore', 'Fenrir', 'Zephyr'];

export type TTSModel = 
  | 'eleven-labs' 
  | 'google-tts' 
  | 'gemini-2.5-flash-preview-tts' 
  | 'gemini-2.5-flash-native-audio-preview-09-2025'
  | 'gemini-1.5-pro-tts-preview' 
  | 'gemini-1.0-pro-voice';

export type STTModel =
  | 'gemini-2.5-flash'
  | 'gemini-1.5-pro'
  | 'gemini-1.5-flash'
  | 'gemini-1.5-flash-8b';

export const STT_MODELS: { id: STTModel, name: string, desc: string }[] = [
  { id: 'gemini-2.5-flash', name: 'Gemini 2.5 Flash', desc: 'Fastest, multimodal, high accuracy.' },
  { id: 'gemini-1.5-pro', name: 'Gemini 1.5 Pro', desc: 'Best for complex audio and reasoning.' },
  { id: 'gemini-1.5-flash', name: 'Gemini 1.5 Flash', desc: 'Balanced speed and cost.' },
  { id: 'gemini-1.5-flash-8b', name: 'Gemini 1.5 Flash-8B', desc: 'Ultra-lightweight and efficient.' },
];

export type SpeechEmotion = 
  | 'Neutral' 
  | 'Happy' 
  | 'Sad' 
  | 'Angry' 
  | 'Excited' 
  | 'Whisper' 
  | 'Professional' 
  | 'Fearful'
  | 'Philosophy'
  | 'Motivation'
  | 'Narration'
  | 'StoryTelling';

export interface CharacterData {
  voice: VoiceName;
  label: string;
  gender: 'Male' | 'Female' | 'Custom';
  referenceAudio?: string; // Base64
  referenceMimeType?: string;
}

export interface SpeechSettings {
  voice: VoiceName;
  pitch: number; // Range typically -20.0 to 20.0
  speed: number; // Range typically 0.25 to 4.0
  model: TTSModel;
  emotion: SpeechEmotion;
  language: string;
  referenceAudio?: string;
  referenceMimeType?: string;
}

export const SUPPORTED_LANGUAGES = [
  "English", "German", "French", "Spanish", "Italian", 
  "Portuguese", "Hindi", "Japanese", "Korean", "Chinese"
];
