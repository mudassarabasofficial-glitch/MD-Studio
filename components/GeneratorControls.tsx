import React, { useState, useRef } from 'react';
import { AspectRatio, PRESET_TAGS, ImageSize } from '../types';
import { Wand2, Layers, Maximize2, Tag, Scaling, Upload, FileText, X, Hash } from 'lucide-react';

export interface GenerationBatchRequest {
  prompt: string;
  ratio: string;
  tags: string[];
  size: ImageSize;
}

interface GeneratorControlsProps {
  onGenerate: (requests: GenerationBatchRequest[]) => void;
  isGenerating: boolean;
}

const GeneratorControls: React.FC<GeneratorControlsProps> = ({ onGenerate, isGenerating }) => {
  const [prompt, setPrompt] = useState('');
  const [ratio, setRatio] = useState<string>(AspectRatio.SQUARE);
  const [size, setSize] = useState<ImageSize>('1K');
  const [selectedTags, setSelectedTags] = useState<string[]>([]);
  const [count, setCount] = useState<number>(1);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleGenerate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!prompt.trim()) return;
    
    // Create 'count' number of requests for the single prompt
    const requests: GenerationBatchRequest[] = Array.from({ length: count }).map(() => ({
      prompt,
      ratio,
      tags: selectedTags,
      size
    }));
    
    onGenerate(requests);
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      const text = event.target?.result as string;
      if (!text) return;

      // Split by newlines and filter empty lines
      const lines = text.split(/\r?\n/).filter(line => line.trim().length > 0);
      
      if (lines.length === 0) {
        alert("No valid prompts found in file.");
        return;
      }

      const confirmMessage = `Found ${lines.length} prompts. Generate images for all?`;
      if (window.confirm(confirmMessage)) {
        const requests: GenerationBatchRequest[] = lines.map(line => ({
          prompt: line.trim(),
          ratio,
          tags: selectedTags,
          size
        }));
        onGenerate(requests);
      }
    };
    reader.readAsText(file);
    // Reset input
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const toggleTag = (tag: string) => {
    setSelectedTags(prev => 
      prev.includes(tag) ? prev.filter(t => t !== tag) : [...prev, tag]
    );
  };

  return (
    <div className="bg-slate-900/50 p-6 rounded-xl border border-slate-800 space-y-6">
      <form onSubmit={handleGenerate} className="space-y-6">
        
        {/* Prompt Input */}
        <div className="space-y-2">
          <div className="flex justify-between items-center">
             <label className="text-sm font-medium text-slate-300 flex items-center gap-2">
               <Wand2 className="w-4 h-4 text-purple-400" />
               Prompt
             </label>
             <button
               type="button"
               onClick={() => fileInputRef.current?.click()}
               className="text-xs flex items-center gap-1 text-blue-400 hover:text-blue-300 transition-colors"
               title="Upload .txt file with prompts (one per line)"
             >
               <Upload className="w-3 h-3" />
               Upload .txt
             </button>
             <input 
               type="file"
               ref={fileInputRef}
               className="hidden"
               accept=".txt"
               onChange={handleFileUpload}
             />
          </div>
          <textarea
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            placeholder="Describe your imagination... e.g., 'A futuristic city floating in the clouds'"
            className="w-full h-32 bg-slate-950 border border-slate-800 rounded-lg p-4 text-slate-200 focus:ring-2 focus:ring-purple-500 focus:border-transparent outline-none resize-none transition-all placeholder:text-slate-600"
            required={isGenerating ? false : true} // Only required if submitting manual form
          />
        </div>

        {/* Settings Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          
          {/* Aspect Ratio */}
          <div className="space-y-3">
            <label className="text-sm font-medium text-slate-300 flex items-center gap-2">
              <Maximize2 className="w-4 h-4 text-blue-400" />
              Aspect Ratio
            </label>
            <div className="grid grid-cols-3 gap-2">
              {Object.entries(AspectRatio).map(([key, value]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setRatio(value)}
                  className={`
                    text-xs py-2 px-1 rounded-md border transition-all font-mono
                    ${ratio === value 
                      ? 'bg-blue-500/20 border-blue-500/50 text-blue-300' 
                      : 'bg-slate-950 border-slate-800 text-slate-500 hover:border-slate-700'}
                  `}
                >
                  {value}
                </button>
              ))}
            </div>
          </div>

          {/* Image Size */}
          <div className="space-y-3">
            <label className="text-sm font-medium text-slate-300 flex items-center gap-2">
              <Scaling className="w-4 h-4 text-emerald-400" />
              Image Size (Pro)
            </label>
            <div className="grid grid-cols-3 gap-2">
              {(['1K', '2K', '4K'] as ImageSize[]).map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => setSize(s)}
                  className={`
                    text-xs py-2 px-1 rounded-md border transition-all font-mono
                    ${size === s 
                      ? 'bg-emerald-500/20 border-emerald-500/50 text-emerald-300' 
                      : 'bg-slate-950 border-slate-800 text-slate-500 hover:border-slate-700'}
                  `}
                >
                  {s}
                </button>
              ))}
            </div>
          </div>
          
          {/* Image Count */}
          <div className="space-y-3">
             <label className="text-sm font-medium text-slate-300 flex items-center gap-2">
               <Hash className="w-4 h-4 text-orange-400" />
               Image Count: {count}
             </label>
             <input 
               type="range"
               min="1"
               max="4"
               step="1"
               value={count}
               onChange={(e) => setCount(parseInt(e.target.value))}
               className="w-full h-1 bg-slate-800 rounded-lg appearance-none cursor-pointer accent-orange-500"
             />
             <div className="flex justify-between text-[10px] text-slate-500 font-mono">
               <span>1</span>
               <span>2</span>
               <span>3</span>
               <span>4</span>
             </div>
          </div>

          {/* Tags */}
          <div className="space-y-3">
            <label className="text-sm font-medium text-slate-300 flex items-center gap-2">
              <Tag className="w-4 h-4 text-pink-400" />
              Style Tags
            </label>
            <div className="flex flex-wrap gap-2">
              {PRESET_TAGS.map((tag) => (
                <button
                  key={tag}
                  type="button"
                  onClick={() => toggleTag(tag)}
                  className={`
                    text-[10px] px-2 py-1 rounded-full border transition-all
                    ${selectedTags.includes(tag)
                      ? 'bg-pink-500/20 border-pink-500/50 text-pink-300'
                      : 'bg-slate-950 border-slate-800 text-slate-500 hover:border-slate-700'}
                  `}
                >
                  {tag}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Action Button */}
        <button
          type="submit"
          disabled={isGenerating || !prompt.trim()}
          className={`
            w-full py-4 rounded-lg font-bold text-white uppercase tracking-wider transition-all
            flex items-center justify-center gap-2
            ${isGenerating 
              ? 'bg-slate-800 cursor-not-allowed opacity-50' 
              : 'bg-gradient-to-r from-blue-600 via-purple-600 to-pink-600 hover:shadow-[0_0_20px_rgba(168,85,247,0.4)] transform hover:-translate-y-0.5'}
          `}
        >
          {isGenerating ? (
            <>
              <Layers className="w-5 h-5 animate-spin" />
              Processing Batch...
            </>
          ) : (
            <>
              <Wand2 className="w-5 h-5" />
              Generate {count > 1 ? `Batch (${count})` : ''}
            </>
          )}
        </button>

      </form>
    </div>
  );
};

export default GeneratorControls;