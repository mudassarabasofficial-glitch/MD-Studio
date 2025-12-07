
import { GoogleGenAI, Modality } from "@google/genai";
import { ApiConfig, GeneratedImage, LogEntry, ImageSize, SpeechSettings, TTSModel, STTModel } from "../types";

// Helper for emitting events to the UI
type LogCallback = (log: LogEntry) => void;
type StateCallback = (configs: ApiConfig[]) => void;

export class ApiManager {
  private apis: Map<string, ApiConfig>;
  private activeApiId: string | null;
  private logCallback: LogCallback | null;
  private stateCallback: StateCallback | null;
  private client: GoogleGenAI;

  constructor() {
    this.apis = new Map();
    this.activeApiId = null;
    this.logCallback = null;
    this.stateCallback = null;
    
    // Initialize Google GenAI with the environment key
    this.client = new GoogleGenAI({ apiKey: process.env.API_KEY });
  }

  public setCallbacks(onLog: LogCallback, onState: StateCallback) {
    this.logCallback = onLog;
    this.stateCallback = onState;
  }

  private log(level: LogEntry['level'], message: string, source: string = 'ApiManager') {
    if (this.logCallback) {
      this.logCallback({
        id: crypto.randomUUID(),
        timestamp: Date.now(),
        level,
        message,
        source
      });
    }
    console.log(`[${source}] ${message}`);
  }

  private updateState() {
    if (this.stateCallback) {
      this.stateCallback(Array.from(this.apis.values()));
    }
  }

  public addApi(apiConfig: ApiConfig) {
    this.apis.set(apiConfig.id, apiConfig);
    this.log('info', `Registered API config: ${apiConfig.name} (${apiConfig.model})`);
    
    if (!this.activeApiId) {
      this.activeApiId = apiConfig.id;
      this.apis.get(apiConfig.id)!.status = 'active';
    }
    this.updateState();
  }

  public async validateApi(apiConfig: ApiConfig): Promise<boolean> {
    this.log('info', `Validating connection for ${apiConfig.name}...`);
    const originalStatus = apiConfig.status;
    apiConfig.status = 'validating';
    this.updateState();

    const startTime = Date.now();
    try {
      // Light probe to check if model is responsive
      await this.client.models.generateContent({
        model: apiConfig.model,
        contents: "Test connection", 
        config: { maxOutputTokens: 1 }
      });

      apiConfig.latency = Date.now() - startTime;
      apiConfig.status = originalStatus === 'failed' ? 'standby' : originalStatus;
      this.log('success', `Validated ${apiConfig.name} in ${apiConfig.latency}ms`);
      this.updateState();
      return true;
    } catch (error: any) {
      apiConfig.status = 'failed';
      this.log('error', `Validation failed for ${apiConfig.name}: ${error.message}`);
      this.updateState();
      return false;
    }
  }

  public getWorkingApi(): ApiConfig {
    if (this.activeApiId && this.apis.get(this.activeApiId)?.status !== 'failed') {
      return this.apis.get(this.activeApiId)!;
    }

    // Fallback search
    const available = Array.from(this.apis.values()).find(api => api.status !== 'failed');
    if (available) {
      this.rotateApi(available.id);
      return available;
    }

    if (this.apis.size > 0) {
        return this.apis.values().next().value;
    }

    throw new Error("No working APIs available in pool.");
  }

  public markFailed(apiId: string) {
    const api = this.apis.get(apiId);
    if (api) {
      api.status = 'failed';
      this.log('warn', `Marked API ${api.name} as FAILED.`);
      this.updateState();
      this.rotateApi();
    }
  }

  public rotateApi(forceId?: string) {
    if (forceId && this.apis.has(forceId)) {
      if (this.activeApiId) {
        const prev = this.apis.get(this.activeApiId);
        if (prev && prev.status === 'active') prev.status = 'standby';
      }
      this.activeApiId = forceId;
      const next = this.apis.get(forceId)!;
      next.status = 'active';
      this.log('info', `Rotated active API to: ${next.name}`);
      this.updateState();
      return;
    }

    const all = Array.from(this.apis.values());
    const candidates = all.filter(a => a.status !== 'failed' && a.id !== this.activeApiId);
    
    if (candidates.length > 0) {
      if (this.activeApiId) {
        const prev = this.apis.get(this.activeApiId);
        if (prev && prev.status === 'active') prev.status = 'standby';
      }
      this.activeApiId = candidates[0].id;
      candidates[0].status = 'active';
      this.log('info', `Auto-rotated to next available API: ${candidates[0].name}`);
      this.updateState();
    } else {
      this.log('error', 'Rotation failed: No healthy APIs available.');
    }
  }

  public async generateImage(prompt: string, ratio: string, tags: string[], size: ImageSize = '1K'): Promise<GeneratedImage> {
    const api = this.getWorkingApi();
    
    let modelToUse = api.model;
    if (size !== '1K') {
       modelToUse = 'gemini-3-pro-image-preview'; 
    } else if (api.model === 'gemini-2.5-flash-image') {
       modelToUse = 'gemini-3-pro-image-preview';
    }

    this.log('info', `Requesting generation (${size}) from ${modelToUse}...`, 'Generator');

    const enhancedPrompt = `${prompt}. Style tags: ${tags.join(', ')}. High quality, detailed.`;
    
    try {
        const response = await this.client.models.generateContent({
            model: modelToUse,
            contents: {
                parts: [{ text: enhancedPrompt }]
            },
            config: {
                imageConfig: {
                    aspectRatio: ratio as any,
                    imageSize: size
                }
            }
        });

        let base64Image: string | null = null;
        
        if (response.candidates && response.candidates[0].content.parts) {
            for (const part of response.candidates[0].content.parts) {
                if (part.inlineData && part.inlineData.data) {
                    base64Image = part.inlineData.data;
                    break;
                }
            }
        }

        if (!base64Image) {
            throw new Error("No image data found in response");
        }

        const dataUrl = `data:image/jpeg;base64,${base64Image}`;
        this.log('success', 'Image generation successful.', 'Generator');

        return {
            id: crypto.randomUUID(),
            url: dataUrl,
            prompt: prompt,
            timestamp: Date.now(),
            configId: api.id,
            size
        };

    } catch (error: any) {
        this.log('error', `Generation failed: ${error.message}`, 'Generator');
        if (api.model === modelToUse) {
            this.markFailed(api.id);
        }
        throw error;
    }
  }

  public async generateSpeech(text: string, settings: SpeechSettings): Promise<string> {
    const { voice, pitch, speed, model, emotion, language, referenceAudio, referenceMimeType } = settings;
    
    this.log('info', `Starting speech generation. Lang: ${language}, Emotion: ${emotion}, Cloned: ${!!referenceAudio}`, 'TTS');

    // PATH 1: Real Voice Cloning (Native Audio Model)
    // If reference audio is provided, we MUST use a model capable of audio input + audio output.
    // The safest best currently is gemini-2.5-flash-native-audio-preview-09-2025.
    if (referenceAudio && referenceMimeType) {
        this.log('info', 'Using Voice Cloning with Native Audio Model...', 'TTS');
        const cloneModel = 'gemini-2.5-flash-native-audio-preview-09-2025';
        
        try {
            // Highly specific prompt for mimicking
            const prompt = `Task: Voice Mimicry / Text-to-Speech
Instructions:
1. Listen to the provided audio to understand the speaker's voice characteristics (pitch, tone, accent, prosody).
2. Speak the following "Target Text" using the EXACT SAME VOICE as the reference audio.
3. Language: ${language}.
4. Do NOT add any introductory text, purely output the speech.

Target Text: "${text}"`;
            
            const response = await this.client.models.generateContent({
                model: cloneModel,
                contents: {
                    parts: [
                        {
                            inlineData: {
                                mimeType: referenceMimeType,
                                data: referenceAudio
                            }
                        },
                        { text: prompt }
                    ]
                },
                config: {
                    responseModalities: [Modality.AUDIO],
                }
            });

            const audioData = response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
            if (!audioData) throw new Error("No cloned audio returned from model. It may have refused the request.");
            
            this.log('success', 'Voice clone generation successful.', 'TTS');
            return audioData;

        } catch (error: any) {
             this.log('error', `Cloning failed: ${error.message}`, 'TTS');
             throw error;
        }
    }

    // PATH 2: Standard TTS (Prebuilt Voices)
    let targetModel = 'gemini-2.5-flash-preview-tts';
    // If user explicitly chose a native audio model without cloning, we can use it, but strictly speaking TTS model is better for text-only input.
    if (model.includes('native-audio')) {
         targetModel = 'gemini-2.5-flash-native-audio-preview-09-2025';
    } else if (model.startsWith('gemini-') && !model.includes('1.0')) {
        targetModel = model;
    }

    // Prompt Engineering for Style & Language
    let finalPrompt = text;
    let styleInstruction = "";

    if (emotion && emotion !== 'Neutral') {
        const stylePrefixes: Record<string, string> = {
            'Happy': 'Say cheerfully',
            'Sad': 'Say sadly',
            'Angry': 'Say angrily',
            'Excited': 'Say excitedly',
            'Whisper': 'Whisper',
            'Professional': 'Say professionally',
            'Fearful': 'Say forcefully',
            'Philosophy': 'Speak in a deep, philosophical, and contemplative tone, like Alan Watts',
            'Motivation': 'Speak in an inspiring, powerful, and motivational tone',
            'Narration': 'Read this in a clear, neutral, and professional narrator voice',
            'StoryTelling': 'Read this in an engaging, dramatic storytelling voice'
        };
        const prefix = stylePrefixes[emotion];
        if (prefix) {
            styleInstruction = `${prefix}`;
        }
    }

    // Construct final prompt with language instruction
    if (styleInstruction) {
        finalPrompt = `${styleInstruction} in ${language}: ${text}`;
    } else {
        // If no emotion, just ensure language
        finalPrompt = `Say in ${language}: ${text}`;
    }
    
    try {
      const response = await this.client.models.generateContent({
        model: targetModel,
        contents: {
          parts: [{ text: finalPrompt }]
        },
        config: {
          responseModalities: [Modality.AUDIO],
          speechConfig: {
            voiceConfig: {
              prebuiltVoiceConfig: { voiceName: voice as any }
            }
          }
        }
      });

      const audioData = response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
      if (!audioData) throw new Error("No audio data received from model.");

      this.log('success', 'Standard TTS generation successful.', 'TTS');
      return audioData;

    } catch (error: any) {
      this.log('error', `TTS failed with model ${targetModel}: ${error.message}`, 'TTS');
      throw error;
    }
  }

  public async transcribeAudio(audioBase64: string, mimeType: string, model: STTModel = 'gemini-2.5-flash'): Promise<string> {
    this.log('info', `Transcribing audio using ${model}...`, 'Transcriber');
    try {
      const response = await this.client.models.generateContent({
        model: model,
        contents: {
          parts: [
            {
              inlineData: {
                data: audioBase64,
                mimeType: mimeType
              }
            },
            { text: "Generate a verbatim transcript of the speech in this audio. Do not add timestamps or speaker labels unless clear." }
          ]
        }
      });
      const text = response.text || "No transcription generated.";
      this.log('success', 'Transcription successful.', 'Transcriber');
      return text;
    } catch (error: any) {
      this.log('error', `Transcription failed: ${error.message}`, 'Transcriber');
      throw error;
    }
  }

  public async generateStory(prompt: string): Promise<string> {
    this.log('info', 'Generating story...', 'Writer');
    try {
      const response = await this.client.models.generateContent({
        model: 'gemini-2.5-flash',
        contents: prompt,
        config: {
          systemInstruction: 'You are a creative writer. Write a compelling, unique story based on the user prompt. Keep it engaging.',
        }
      });
      const text = response.text || "No story generated.";
      this.log('success', 'Story generated.', 'Writer');
      return text;
    } catch (error: any) {
      this.log('error', `Story generation failed: ${error.message}`, 'Writer');
      throw error;
    }
  }
}

export const apiManager = new ApiManager();
