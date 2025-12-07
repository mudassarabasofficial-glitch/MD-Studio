
import React, { useState, useRef, useEffect } from 'react';
import { Play, Volume2, Loader2, User, Box, Sparkles, Upload, Smile, Frown, Zap, UserCheck, BookOpen, Brain, Flame, Radio, Globe, Save, Trash2, Plus, Mic, FileAudio, AlignLeft, Download } from 'lucide-react';
import { VOICE_NAMES, VoiceName, SpeechSettings, TTSModel, SpeechEmotion, CharacterData, SUPPORTED_LANGUAGES, STTModel, STT_MODELS } from '../types';

interface AudioStudioProps {
  onTranscribe: (audioBase64: string, mimeType: string, model: STTModel) => Promise<string>;
  onGenerateSpeech: (text: string, settings: SpeechSettings) => Promise<string>;
}

// Utility to decode raw PCM from Gemini TTS
async function decodeAudioData(
  base64: string,
  ctx: AudioContext,
): Promise<AudioBuffer> {
  const binaryString = atob(base64);
  const len = binaryString.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    bytes[i] = binaryString.charCodeAt(i);
  }
  
  const dataInt16 = new Int16Array(bytes.buffer);
  const numChannels = 1;
  const sampleRate = 24000;
  
  const frameCount = dataInt16.length / numChannels;
  const buffer = ctx.createBuffer(numChannels, frameCount, sampleRate);

  for (let channel = 0; channel < numChannels; channel++) {
    const channelData = buffer.getChannelData(channel);
    for (let i = 0; i < frameCount; i++) {
      channelData[i] = dataInt16[i * numChannels + channel] / 32768.0;
    }
  }
  return buffer;
}

// Convert AudioBuffer to WAV Blob for download
function bufferToWav(buffer: AudioBuffer): Blob {
  const numOfChan = buffer.numberOfChannels;
  const length = buffer.length * numOfChan * 2 + 44;
  const bufferArr = new ArrayBuffer(length);
  const view = new DataView(bufferArr);
  const channels = [];
  let i;
  let sample;
  let offset = 0;
  let pos = 0;

  // write WAVE header
  setUint32(0x46464952); // "RIFF"
  setUint32(length - 8); // file length - 8
  setUint32(0x45564157); // "WAVE"

  setUint32(0x20746d66); // "fmt " chunk
  setUint32(16); // length = 16
  setUint16(1); // PCM (uncompressed)
  setUint16(numOfChan);
  setUint32(buffer.sampleRate);
  setUint32(buffer.sampleRate * 2 * numOfChan); // avg. bytes/sec
  setUint16(numOfChan * 2); // block-align
  setUint16(16); // 16-bit (hardcoded)

  setUint32(0x61746164); // "data" - chunk
  setUint32(length - pos - 4); // chunk length

  // write interleaved data
  for(i = 0; i < buffer.numberOfChannels; i++)
    channels.push(buffer.getChannelData(i));

  while(pos < buffer.length) {
    for(i = 0; i < numOfChan; i++) {
      sample = Math.max(-1, Math.min(1, channels[i][pos])); // clamp
      sample = (0.5 + sample < 0 ? sample * 32768 : sample * 32767)|0; // scale to 16-bit signed int
      view.setInt16(44 + offset, sample, true);
      offset += 2;
    }
    pos++;
  }

  return new Blob([bufferArr], { type: 'audio/wav' });

  function setUint16(data: any) {
    view.setUint16(pos, data, true);
    pos += 2;
  }
  function setUint32(data: any) {
    view.setUint32(pos, data, true);
    pos += 4;
  }
}

// Initial Character Data
const INITIAL_CHARACTERS: Record<string, CharacterData> = {
  'adam': { voice: 'Charon', label: 'Adam (Deep)', gender: 'Male' },
  'antoni': { voice: 'Fenrir', label: 'Antoni (Intense)', gender: 'Male' },
  'josh': { voice: 'Puck', label: 'Josh (Energetic)', gender: 'Male' },
  'bella': { voice: 'Kore', label: 'Bella (Soft)', gender: 'Female' },
  'rachel': { voice: 'Zephyr', label: 'Rachel (Clear)', gender: 'Female' },
};

const TTS_MODELS: { id: TTSModel, name: string, desc: string }[] = [
  { id: 'eleven-labs', name: 'Eleven Labs (Simulated)', desc: 'High-fidelity voice synthesis engine simulation.' },
  { id: 'gemini-2.5-flash-native-audio-preview-09-2025', name: 'Native Audio (Cloning Capable)', desc: 'Multimodal Audio-to-Audio model.' },
  { id: 'gemini-2.5-flash-preview-tts', name: 'Gemini 2.5 Flash TTS', desc: 'Latest low-latency speech model.' },
  { id: 'google-tts', name: 'Google TTS', desc: 'Standard Google Cloud Text-to-Speech v2.' },
  { id: 'gemini-1.5-pro-tts-preview', name: 'Gemini 1.5 Pro TTS', desc: 'Reasoning-optimized speech synthesis.' },
];

const EMOTIONS: { id: SpeechEmotion, label: string, icon: any }[] = [
    { id: 'Neutral', label: 'Neutral', icon: UserCheck },
    { id: 'Happy', label: 'Happy', icon: Smile },
    { id: 'Sad', label: 'Sad', icon: Frown },
    { id: 'Excited', label: 'Excited', icon: Zap },
    { id: 'Professional', label: 'Professional', icon: User },
    { id: 'Whisper', label: 'Whisper', icon: Volume2 },
    { id: 'Philosophy', label: 'Alan Watts', icon: Brain },
    { id: 'Motivation', label: 'Motivation', icon: Flame },
    { id: 'Narration', label: 'Narration', icon: Radio },
    { id: 'StoryTelling', label: 'Storytelling', icon: BookOpen },
];

const AudioStudio: React.FC<AudioStudioProps> = ({ onGenerateSpeech, onTranscribe }) => {
  const [activeTab, setActiveTab] = useState<'tts' | 'stt'>('tts');

  // TTS State
  const [textToSpeak, setTextToSpeak] = useState('');
  const [isGeneratingSpeech, setIsGeneratingSpeech] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const [audioBuffer, setAudioBuffer] = useState<AudioBuffer | null>(null);
  
  // STT State
  const [transcription, setTranscription] = useState('');
  const [isTranscribing, setIsTranscribing] = useState(false);
  const [sttModel, setSttModel] = useState<STTModel>('gemini-2.5-flash');
  const [isRecording, setIsRecording] = useState(false);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);

  // Settings & Characters
  const [characters, setCharacters] = useState<Record<string, CharacterData>>(INITIAL_CHARACTERS);
  const [selectedCharKey, setSelectedCharKey] = useState<string>('adam');
  const [selectedModel, setSelectedModel] = useState<TTSModel>('gemini-2.5-flash-preview-tts');
  const [pitch, setPitch] = useState<number>(0);
  const [speed, setSpeed] = useState<number>(1);
  const [selectedEmotion, setSelectedEmotion] = useState<SpeechEmotion>('Neutral');
  const [selectedLanguage, setSelectedLanguage] = useState('English');

  // Voice Clone State
  const [cloneName, setCloneName] = useState('');
  const [cloneFile, setCloneFile] = useState<File | null>(null);
  const [isCloning, setIsCloning] = useState(false);
  const cloneSectionRef = useRef<HTMLDivElement>(null);

  // Audio Playback
  const audioContextRef = useRef<AudioContext | null>(null);

  // Load Persisted Characters
  useEffect(() => {
    const saved = localStorage.getItem('nexgen_characters');
    if (saved) {
        try {
            const parsed = JSON.parse(saved);
            setCharacters({ ...INITIAL_CHARACTERS, ...parsed });
        } catch (e) {
            console.error("Failed to load saved characters", e);
        }
    }
  }, []);

  useEffect(() => {
    localStorage.setItem('nexgen_characters', JSON.stringify(characters));
  }, [characters]);

  useEffect(() => {
    return () => {
      if (audioContextRef.current) {
        audioContextRef.current.close();
      }
    };
  }, []);

  const handleSpeak = async () => {
    if (!textToSpeak.trim()) return;
    setIsGeneratingSpeech(true);
    setAudioBuffer(null);
    
    try {
      const character = characters[selectedCharKey];
      
      const audioBase64 = await onGenerateSpeech(textToSpeak, {
        voice: character.voice,
        pitch,
        speed,
        model: selectedModel,
        emotion: selectedEmotion,
        language: selectedLanguage,
        referenceAudio: character.referenceAudio,
        referenceMimeType: character.referenceMimeType
      });
      
      if (!audioContextRef.current) {
        audioContextRef.current = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 24000 });
      } else if (audioContextRef.current.state === 'suspended') {
        await audioContextRef.current.resume();
      }

      const buffer = await decodeAudioData(audioBase64, audioContextRef.current);
      setAudioBuffer(buffer);
      
      const source = audioContextRef.current.createBufferSource();
      source.buffer = buffer;
      source.playbackRate.value = speed; 
      source.connect(audioContextRef.current.destination);
      
      source.onended = () => setIsPlaying(false);
      
      setIsPlaying(true);
      source.start();

    } catch (err) {
      console.error("TTS failed", err);
      alert("Generation failed. Check console for details.");
    } finally {
      setIsGeneratingSpeech(false);
    }
  };

  const handleDownload = () => {
    if (!audioBuffer) return;
    const wavBlob = bufferToWav(audioBuffer);
    const url = URL.createObjectURL(wavBlob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `generated-speech-${Date.now()}.wav`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleCloneVoice = () => {
      if (!cloneFile || !cloneName) return;
      setIsCloning(true);

      const reader = new FileReader();
      reader.onload = () => {
          const base64Data = (reader.result as string).split(',')[1];
          const mimeType = cloneFile.type;
          
          const id = cloneName.toLowerCase().replace(/[^a-z0-9]/g, '-');
          
          const newCharacter: CharacterData = {
              voice: 'Custom',
              label: `${cloneName}`,
              gender: 'Custom',
              referenceAudio: base64Data,
              referenceMimeType: mimeType
          };

          setCharacters(prev => ({
              ...prev,
              [id]: newCharacter
          }));
          
          setSelectedCharKey(id);
          // Auto select native audio for best results when cloning
          setSelectedModel('gemini-2.5-flash-native-audio-preview-09-2025');
          
          setIsCloning(false);
          setCloneFile(null);
          setCloneName('');
          
          window.scrollTo({ top: 0, behavior: 'smooth' });
      };
      
      reader.readAsDataURL(cloneFile);
  };

  const handleDeleteCharacter = (key: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (Object.keys(characters).length <= 1) {
        alert("Cannot delete the last character.");
        return;
    }
    
    if (window.confirm(`Are you sure you want to remove ${characters[key].label}?`)) {
        setCharacters(prev => {
            const next = { ...prev };
            delete next[key];
            return next;
        });
        if (selectedCharKey === key) {
            const first = Object.keys(characters).find(k => k !== key);
            if (first) setSelectedCharKey(first);
        }
    }
  };

  // STT Functions
  const handleSttFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    processAudioFile(file);
  };

  const processAudioFile = (file: File) => {
    setIsTranscribing(true);
    const reader = new FileReader();
    reader.onload = async () => {
      try {
        const base64 = (reader.result as string).split(',')[1];
        const result = await onTranscribe(base64, file.type, sttModel);
        setTranscription(result);
      } catch (e) {
        console.error(e);
        alert("Transcription failed.");
      } finally {
        setIsTranscribing(false);
      }
    };
    reader.readAsDataURL(file);
  };

  const toggleRecording = async () => {
    if (isRecording) {
      mediaRecorderRef.current?.stop();
      setIsRecording(false);
    } else {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        const mediaRecorder = new MediaRecorder(stream);
        mediaRecorderRef.current = mediaRecorder;
        chunksRef.current = [];

        mediaRecorder.ondataavailable = (e) => {
          if (e.data.size > 0) chunksRef.current.push(e.data);
        };

        mediaRecorder.onstop = () => {
          const blob = new Blob(chunksRef.current, { type: 'audio/webm' });
          const file = new File([blob], "recording.webm", { type: 'audio/webm' });
          processAudioFile(file);
          stream.getTracks().forEach(track => track.stop());
        };

        mediaRecorder.start();
        setIsRecording(true);
      } catch (e) {
        console.error("Mic access denied", e);
        alert("Microphone access is required.");
      }
    }
  };

  return (
    <div className="max-w-4xl mx-auto flex flex-col h-full space-y-6">
        
        {/* Top Tab Switcher */}
        <div className="bg-slate-900/50 p-1 rounded-xl border border-slate-800 flex shadow-sm">
            <button
                onClick={() => setActiveTab('tts')}
                className={`flex-1 py-3 text-sm font-bold uppercase tracking-wider rounded-lg transition-all flex items-center justify-center gap-2 ${activeTab === 'tts' ? 'bg-blue-600 text-white shadow-lg' : 'text-slate-500 hover:text-slate-300'}`}
            >
                <Volume2 className="w-4 h-4" /> Text to Speech
            </button>
            <button
                onClick={() => setActiveTab('stt')}
                className={`flex-1 py-3 text-sm font-bold uppercase tracking-wider rounded-lg transition-all flex items-center justify-center gap-2 ${activeTab === 'stt' ? 'bg-purple-600 text-white shadow-lg' : 'text-slate-500 hover:text-slate-300'}`}
            >
                <Mic className="w-4 h-4" /> Voice to Text
            </button>
        </div>

        {activeTab === 'tts' && (
        <div className="bg-slate-900/50 p-8 rounded-xl border border-slate-800 flex-1 flex flex-col space-y-6 shadow-2xl animate-fade-in">
            <div className="flex items-center gap-3 mb-2">
                <div className="p-2 bg-blue-500/20 rounded-lg">
                    <Volume2 className="w-6 h-6 text-blue-400" />
                </div>
                <div>
                    <h3 className="text-xl font-bold text-slate-200">Audio Studio Pro</h3>
                    <p className="text-xs text-slate-500">Advanced Neural Speech Synthesis</p>
                </div>
            </div>

            {/* Model & Language Row */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2">
                    <label className="text-xs font-medium text-slate-400 flex items-center gap-2">
                        <Box className="w-3 h-3" /> Synthesis Model
                    </label>
                    <div className="relative">
                        <select
                            value={selectedModel}
                            onChange={(e) => setSelectedModel(e.target.value as TTSModel)}
                            className="w-full bg-slate-950 border border-slate-800 rounded-lg p-2.5 text-sm text-slate-200 focus:ring-2 focus:ring-blue-500 outline-none"
                        >
                            {TTS_MODELS.map(m => (
                                <option key={m.id} value={m.id}>{m.name}</option>
                            ))}
                        </select>
                    </div>
                </div>
                <div className="space-y-2">
                    <label className="text-xs font-medium text-slate-400 flex items-center gap-2">
                        <Globe className="w-3 h-3" /> Output Language
                    </label>
                    <div className="relative">
                        <select
                            value={selectedLanguage}
                            onChange={(e) => setSelectedLanguage(e.target.value)}
                            className="w-full bg-slate-950 border border-slate-800 rounded-lg p-2.5 text-sm text-slate-200 focus:ring-2 focus:ring-blue-500 outline-none"
                        >
                            {SUPPORTED_LANGUAGES.map(l => (
                                <option key={l} value={l}>{l}</option>
                            ))}
                        </select>
                    </div>
                </div>
            </div>

             {/* Emotion Selector */}
             <div className="space-y-2">
                <label className="text-xs font-medium text-slate-400 flex items-center gap-2">
                    <Smile className="w-3 h-3" /> Emotion & Tone
                </label>
                <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 gap-2">
                    {EMOTIONS.map((em) => {
                         const Icon = em.icon;
                         return (
                            <button
                                key={em.id}
                                onClick={() => setSelectedEmotion(em.id)}
                                className={`
                                    flex flex-col items-center justify-center gap-1 py-2.5 rounded-lg text-[10px] font-medium transition-all border
                                    ${selectedEmotion === em.id 
                                        ? 'bg-blue-600/20 border-blue-500 text-blue-300' 
                                        : 'bg-slate-950 border-slate-800 text-slate-400 hover:border-slate-600'}
                                `}
                            >
                                <Icon className="w-4 h-4" />
                                {em.label}
                            </button>
                         )
                    })}
                </div>
            </div>

            {/* Character Selector */}
            <div className="space-y-2">
                <div className="flex justify-between items-center">
                    <label className="text-xs font-medium text-slate-400 flex items-center gap-2">
                        <User className="w-3 h-3" /> Voice Character
                    </label>
                </div>
                <div className="grid grid-cols-2 md:grid-cols-3 gap-3 max-h-48 overflow-y-auto custom-scrollbar p-1">
                    {(Object.entries(characters) as [string, CharacterData][]).map(([key, info]) => (
                        <div
                            key={key}
                            onClick={() => setSelectedCharKey(key)}
                            className={`
                                cursor-pointer px-3 py-3 rounded-lg text-xs font-medium transition-all border text-left flex flex-col relative overflow-hidden shrink-0 group
                                ${selectedCharKey === key 
                                    ? 'bg-blue-600 border-blue-500 text-white shadow-lg shadow-blue-900/50' 
                                    : 'bg-slate-950 border-slate-800 text-slate-400 hover:border-slate-600 hover:text-slate-200'}
                            `}
                        >
                            <span className="font-bold truncate w-[85%]">{info.label}</span>
                            <span className="text-[10px] opacity-70">{info.gender}</span>
                            
                            {/* Tags */}
                            {info.gender === 'Custom' && (
                                <div className="absolute top-0 right-0 p-0.5 bg-purple-500/20 rounded-bl backdrop-blur-sm">
                                    <Sparkles className="w-2 h-2 text-purple-400" />
                                </div>
                            )}
                            {info.referenceAudio && (
                                <div className="absolute bottom-1 right-1">
                                   <div className="w-1.5 h-1.5 bg-green-400 rounded-full animate-pulse shadow-md shadow-green-400/50"></div>
                                </div>
                            )}

                            {/* Delete Button */}
                            <button
                                onClick={(e) => handleDeleteCharacter(key, e)}
                                className={`
                                    absolute top-1 right-1 p-1 rounded-full hover:bg-white/20 transition-colors
                                    ${selectedCharKey === key ? 'text-white' : 'text-slate-500 group-hover:text-slate-300'}
                                `}
                                title="Remove Voice"
                            >
                                <Trash2 className="w-3 h-3" />
                            </button>
                        </div>
                    ))}
                    
                    {/* Add Button */}
                     <button
                        onClick={() => cloneSectionRef.current?.scrollIntoView({ behavior: 'smooth' })}
                        className="flex flex-col items-center justify-center gap-2 px-3 py-3 rounded-lg border-2 border-dashed border-slate-800 text-slate-600 hover:border-slate-600 hover:text-slate-400 transition-all"
                     >
                        <Plus className="w-5 h-5" />
                        <span className="text-[10px] uppercase font-bold">Add Voice</span>
                     </button>
                </div>
            </div>

            {/* Voice Controls */}
            <div className="grid grid-cols-2 gap-4 p-4 bg-slate-950 rounded-lg border border-slate-800">
                <div className="space-y-2">
                    <label className="text-[10px] font-bold text-slate-500 uppercase flex items-center gap-1">
                         Pitch ({pitch})
                    </label>
                    <input 
                        type="range" min="-20" max="20" 
                        value={pitch} onChange={(e) => setPitch(parseInt(e.target.value))}
                        className="w-full h-1 bg-slate-800 rounded-lg appearance-none cursor-pointer accent-blue-500"
                    />
                </div>
                <div className="space-y-2">
                    <label className="text-[10px] font-bold text-slate-500 uppercase flex items-center gap-1">
                         Speed ({speed}x)
                    </label>
                    <input 
                        type="range" min="0.25" max="4.0" step="0.25"
                        value={speed} onChange={(e) => setSpeed(parseFloat(e.target.value))}
                        className="w-full h-1 bg-slate-800 rounded-lg appearance-none cursor-pointer accent-blue-500"
                    />
                </div>
            </div>

            {/* Text Input */}
            <div className="relative flex-1 min-h-[120px]">
                <textarea
                    value={textToSpeak}
                    onChange={(e) => setTextToSpeak(e.target.value)}
                    placeholder="Enter text to synthesize... (Supports long-form content)"
                    className="w-full h-full bg-slate-950 border border-slate-800 rounded-lg p-4 text-slate-200 focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none resize-none transition-all placeholder:text-slate-600 font-sans text-sm leading-relaxed"
                />
            </div>

            {/* Action Buttons */}
            <div className="flex gap-3">
                <button
                    onClick={handleSpeak}
                    disabled={isGeneratingSpeech || !textToSpeak.trim() || isPlaying}
                    className={`
                        flex-1 py-4 rounded-lg font-bold text-white uppercase tracking-wider transition-all
                        flex items-center justify-center gap-2 shadow-lg
                        ${isGeneratingSpeech || isPlaying
                        ? 'bg-blue-900/50 cursor-not-allowed border border-blue-800' 
                        : 'bg-gradient-to-r from-blue-600 via-indigo-600 to-cyan-600 hover:shadow-blue-500/25 transform hover:-translate-y-0.5'}
                    `}
                >
                    {isGeneratingSpeech ? (
                        <>
                        <Loader2 className="w-5 h-5 animate-spin" />
                        Processing...
                        </>
                    ) : isPlaying ? (
                        <>
                        <Volume2 className="w-5 h-5 animate-pulse" />
                        Speaking...
                        </>
                    ) : (
                        <>
                        <Play className="w-5 h-5 fill-current" />
                        Generate Speech
                        </>
                    )}
                </button>

                <button
                    onClick={handleDownload}
                    disabled={!audioBuffer}
                    title="Download Audio (WAV)"
                    className={`
                        w-16 rounded-lg font-bold text-white transition-all flex items-center justify-center border
                        ${audioBuffer 
                            ? 'bg-slate-800 hover:bg-slate-700 border-slate-700' 
                            : 'bg-slate-950 border-slate-800 opacity-50 cursor-not-allowed'}
                    `}
                >
                    <Download className="w-5 h-5" />
                </button>
            </div>
        </div>
        )}

        {/* STT Section */}
        {activeTab === 'stt' && (
        <div className="bg-slate-900/50 p-8 rounded-xl border border-slate-800 flex-1 flex flex-col space-y-6 shadow-2xl animate-fade-in">
             <div className="flex items-center gap-3 mb-2">
                <div className="p-2 bg-purple-500/20 rounded-lg">
                    <Mic className="w-6 h-6 text-purple-400" />
                </div>
                <div>
                    <h3 className="text-xl font-bold text-slate-200">Voice to Text</h3>
                    <p className="text-xs text-slate-500">Multimodal Transcription Engine</p>
                </div>
            </div>

            <div className="space-y-2">
                <label className="text-xs font-medium text-slate-400 flex items-center gap-2">
                    <Box className="w-3 h-3" /> Transcription Model
                </label>
                <select
                    value={sttModel}
                    onChange={(e) => setSttModel(e.target.value as STTModel)}
                    className="w-full bg-slate-950 border border-slate-800 rounded-lg p-3 text-sm text-slate-200 focus:ring-2 focus:ring-purple-500 outline-none"
                >
                    {STT_MODELS.map(m => (
                        <option key={m.id} value={m.id}>{m.name} - {m.desc}</option>
                    ))}
                </select>
            </div>

            <div className="grid grid-cols-2 gap-4">
                 {/* File Upload */}
                <div className="relative group border-2 border-dashed border-slate-800 rounded-xl p-6 flex flex-col items-center justify-center text-center hover:border-purple-500/50 hover:bg-slate-900 transition-all cursor-pointer">
                    <input 
                        type="file" 
                        accept="audio/*"
                        onChange={handleSttFileUpload}
                        className="absolute inset-0 w-full h-full opacity-0 cursor-pointer z-10"
                    />
                    <FileAudio className="w-8 h-8 text-slate-600 group-hover:text-purple-400 mb-2 transition-colors" />
                    <span className="text-sm font-bold text-slate-400 group-hover:text-slate-200">Upload Audio File</span>
                    <span className="text-[10px] text-slate-600">MP3, WAV, AAC, FLAC</span>
                </div>

                {/* Mic Record */}
                <button
                    onClick={toggleRecording}
                    className={`
                         border-2 border-slate-800 rounded-xl p-6 flex flex-col items-center justify-center text-center transition-all
                         ${isRecording 
                            ? 'bg-red-500/10 border-red-500/50 animate-pulse' 
                            : 'hover:border-purple-500/50 hover:bg-slate-900'}
                    `}
                >
                     <div className={`p-3 rounded-full mb-2 ${isRecording ? 'bg-red-500 text-white' : 'bg-slate-800 text-slate-400'}`}>
                        <Mic className="w-5 h-5" />
                     </div>
                     <span className={`text-sm font-bold ${isRecording ? 'text-red-400' : 'text-slate-400'}`}>
                        {isRecording ? 'Stop Recording' : 'Record Microphone'}
                     </span>
                </button>
            </div>

            {/* Results */}
            <div className="flex-1 min-h-[200px] bg-slate-950 border border-slate-800 rounded-lg p-4 relative">
                {isTranscribing && (
                    <div className="absolute inset-0 bg-slate-950/80 flex items-center justify-center z-10 backdrop-blur-sm">
                        <div className="flex flex-col items-center gap-2">
                             <Loader2 className="w-8 h-8 text-purple-500 animate-spin" />
                             <span className="text-xs font-bold text-purple-400">Transcribing...</span>
                        </div>
                    </div>
                )}
                
                {!transcription && !isTranscribing && (
                    <div className="h-full flex flex-col items-center justify-center text-slate-600 opacity-50">
                        <AlignLeft className="w-8 h-8 mb-2" />
                        <p className="text-sm">Transcription will appear here...</p>
                    </div>
                )}

                {transcription && (
                    <div className="prose prose-invert prose-sm max-w-none">
                         <p className="whitespace-pre-wrap leading-relaxed text-slate-300">{transcription}</p>
                    </div>
                )}
            </div>
        </div>
        )}

        {/* Voice Clone Section (TTS Only) */}
        {activeTab === 'tts' && (
        <div ref={cloneSectionRef} className="bg-slate-900/50 p-6 rounded-xl border border-slate-800 space-y-5 shadow-xl animate-fade-in-up">
             <div className="flex items-center justify-between text-slate-300">
                <div className="flex items-center gap-2">
                    <div className="p-1.5 bg-purple-500/20 rounded-md">
                        <Sparkles className="w-4 h-4 text-purple-400" />
                    </div>
                    <h4 className="font-bold text-sm">Add New Voice (Cloning)</h4>
                </div>
                <div className="flex items-center gap-1 text-[10px] text-slate-500 bg-slate-950 px-2 py-1 rounded border border-slate-800">
                    <Save className="w-3 h-3" /> Saved to Browser
                </div>
             </div>
             
             <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-1">
                    <label className="text-[10px] font-bold text-slate-500 uppercase">Voice Label</label>
                    <input 
                        type="text" 
                        placeholder="e.g. My Custom Narrator"
                        value={cloneName}
                        onChange={(e) => setCloneName(e.target.value)}
                        className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-3 text-sm text-slate-200 outline-none focus:border-purple-500 transition-colors"
                    />
                </div>
                <div className="space-y-1">
                    <label className="text-[10px] font-bold text-slate-500 uppercase">Reference Audio</label>
                    <div className="relative group">
                        <input 
                            type="file" 
                            accept="audio/*"
                            onChange={(e) => setCloneFile(e.target.files?.[0] || null)}
                            className="absolute inset-0 w-full h-full opacity-0 cursor-pointer z-10"
                        />
                        <div className={`
                            flex items-center justify-center gap-2 px-3 py-3 rounded-lg border text-sm transition-all
                            ${cloneFile ? 'bg-purple-500/10 border-purple-500/50 text-purple-300' : 'bg-slate-950 border-slate-800 text-slate-500 group-hover:border-slate-600'}
                        `}>
                            <Upload className="w-4 h-4" />
                            {cloneFile ? cloneFile.name : "Upload Sample (WAV/MP3)"}
                        </div>
                    </div>
                </div>
             </div>
             
             <button
                onClick={handleCloneVoice}
                disabled={isCloning || !cloneFile || !cloneName}
                className={`
                    w-full py-3 rounded-lg text-xs font-bold uppercase tracking-wider transition-all flex items-center justify-center gap-2
                    ${isCloning 
                        ? 'bg-slate-800 cursor-not-allowed opacity-50' 
                        : 'bg-slate-800 hover:bg-purple-900/30 text-slate-400 hover:text-purple-300 border border-slate-700 hover:border-purple-500/50'}
                `}
             >
                {isCloning ? (
                    <>
                    <Loader2 className="w-3 h-3 animate-spin" /> Processing...
                    </>
                ) : (
                    <>
                    <Plus className="w-3 h-3" /> Create Voice Model
                    </>
                )}
             </button>
        </div>
        )}
    </div>
  );
};

export default AudioStudio;
