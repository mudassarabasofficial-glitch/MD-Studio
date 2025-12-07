import React, { useState } from 'react';
import { ApiConfig } from '../types';
import { Plus, Server, Key } from 'lucide-react';

interface AddApiControlProps {
  onAdd: (config: ApiConfig) => void;
}

const AddApiControl: React.FC<AddApiControlProps> = ({ onAdd }) => {
  const [name, setName] = useState('');
  const [model, setModel] = useState('gemini-3-pro-image-preview');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;

    const newConfig: ApiConfig = {
      id: `custom-${crypto.randomUUID().slice(0, 6)}`,
      name: name,
      model: model,
      status: 'standby'
    };

    onAdd(newConfig);
    setName('');
  };

  return (
    <div className="max-w-2xl mx-auto">
        <div className="bg-slate-900/50 p-8 rounded-xl border border-slate-800">
            <div className="flex items-center gap-3 mb-8">
                <div className="p-3 bg-green-500/20 rounded-xl">
                    <Server className="w-6 h-6 text-green-400" />
                </div>
                <div>
                    <h2 className="text-xl font-bold text-white">Add New API Configuration</h2>
                    <p className="text-sm text-slate-400">Configure a new model endpoint for the generation pool.</p>
                </div>
            </div>

            <form onSubmit={handleSubmit} className="space-y-6">
                <div className="space-y-2">
                    <label className="text-sm font-medium text-slate-300 flex items-center gap-2">
                        <Key className="w-4 h-4 text-slate-500" />
                        Configuration Name
                    </label>
                    <input
                        type="text"
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        placeholder="e.g., Production Cluster C"
                        className="w-full bg-slate-950 border border-slate-800 rounded-lg p-3 text-slate-200 focus:ring-2 focus:ring-green-500 focus:border-transparent outline-none transition-all"
                        required
                    />
                </div>

                <div className="space-y-2">
                    <label className="text-sm font-medium text-slate-300 flex items-center gap-2">
                        <Server className="w-4 h-4 text-slate-500" />
                        Model
                    </label>
                    <select
                        value={model}
                        onChange={(e) => setModel(e.target.value)}
                        className="w-full bg-slate-950 border border-slate-800 rounded-lg p-3 text-slate-200 focus:ring-2 focus:ring-green-500 focus:border-transparent outline-none transition-all"
                    >
                        <optgroup label="Text & Reasoning">
                            <option value="gemini-3-pro-preview">Gemini 3 Pro (Complex Reasoning)</option>
                            <option value="gemini-2.5-flash">Gemini 2.5 Flash (General Purpose)</option>
                            <option value="gemini-flash-lite-latest">Gemini Flash Lite (High Speed)</option>
                        </optgroup>

                        <optgroup label="Image Generation">
                            <option value="gemini-3-pro-image-preview">Gemini 3 Pro Image (High Quality/Text)</option>
                            <option value="gemini-2.5-flash-image">Gemini 2.5 Flash Image (Fast)</option>
                            <option value="imagen-4.0-generate-001">Imagen 4.0 (Photorealistic)</option>
                        </optgroup>

                        <optgroup label="Video Generation">
                            <option value="veo-3.1-generate-preview">Veo 3.1 Video (Cinema Quality)</option>
                            <option value="veo-3.1-fast-generate-preview">Veo 3.1 Fast Video (Quick Preview)</option>
                        </optgroup>

                        <optgroup label="Audio & Speech">
                            <option value="gemini-2.5-flash-preview-tts">Gemini 2.5 Flash TTS (Speech Synthesis)</option>
                            <option value="gemini-2.5-flash-native-audio-preview-09-2025">Gemini 2.5 Flash Native Audio (Real-time)</option>
                        </optgroup>
                    </select>
                </div>

                <button
                    type="submit"
                    className="w-full py-3 bg-green-600 hover:bg-green-500 text-white font-bold rounded-lg transition-all flex items-center justify-center gap-2 mt-4"
                >
                    <Plus className="w-5 h-5" />
                    Add Configuration
                </button>
            </form>

            <div className="mt-8 p-4 bg-slate-950/50 rounded-lg border border-slate-800 text-xs text-slate-500">
                <p className="mb-2 font-bold text-slate-400">NOTE:</p>
                <p>This adds a configuration to the active rotation pool. In this demo environment, all configurations share the same environment API Key but simulate different connection endpoints or load balancers.</p>
            </div>
        </div>
    </div>
  );
};

export default AddApiControl;