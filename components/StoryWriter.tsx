import React, { useState } from 'react';
import { BookOpen, PenTool, Sparkles, Copy, Check } from 'lucide-react';

interface StoryWriterProps {
  onWrite: (prompt: string) => Promise<string>;
}

const StoryWriter: React.FC<StoryWriterProps> = ({ onWrite }) => {
  const [prompt, setPrompt] = useState('');
  const [story, setStory] = useState('');
  const [isWriting, setIsWriting] = useState(false);
  const [copied, setCopied] = useState(false);

  const handleWrite = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!prompt.trim()) return;
    
    setIsWriting(true);
    setStory('');
    try {
      const result = await onWrite(prompt);
      setStory(result);
    } catch (error) {
      console.error(error);
    } finally {
      setIsWriting(false);
    }
  };

  const handleCopy = () => {
    navigator.clipboard.writeText(story);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-5 gap-8">
      {/* Input Section */}
      <div className="lg:col-span-2 space-y-6">
        <div className="bg-slate-900/50 p-6 rounded-xl border border-slate-800 h-full">
            <div className="flex items-center gap-3 mb-6">
                <div className="p-2 bg-purple-500/20 rounded-lg">
                    <PenTool className="w-5 h-5 text-purple-400" />
                </div>
                <div>
                    <h3 className="text-lg font-semibold text-slate-200">Story Config</h3>
                    <p className="text-xs text-slate-500">Gemini 2.5 Flash</p>
                </div>
            </div>

            <form onSubmit={handleWrite} className="space-y-4">
                <div className="space-y-2">
                    <label className="text-sm font-medium text-slate-300">Story Prompt</label>
                    <textarea
                        value={prompt}
                        onChange={(e) => setPrompt(e.target.value)}
                        placeholder="Once upon a time in a cyberpunk Tokyo..."
                        className="w-full h-64 bg-slate-950 border border-slate-800 rounded-lg p-4 text-slate-200 focus:ring-2 focus:ring-purple-500 focus:border-transparent outline-none resize-none transition-all placeholder:text-slate-600"
                        required
                    />
                </div>

                <button
                    type="submit"
                    disabled={isWriting || !prompt.trim()}
                    className={`
                    w-full py-4 rounded-lg font-bold text-white uppercase tracking-wider transition-all
                    flex items-center justify-center gap-2
                    ${isWriting 
                        ? 'bg-slate-800 cursor-not-allowed opacity-50' 
                        : 'bg-gradient-to-r from-purple-600 to-indigo-600 hover:shadow-[0_0_20px_rgba(147,51,234,0.4)] transform hover:-translate-y-0.5'}
                    `}
                >
                    {isWriting ? (
                    <>
                        <Sparkles className="w-5 h-5 animate-spin" />
                        Writing...
                    </>
                    ) : (
                    <>
                        <BookOpen className="w-5 h-5" />
                        Write Story
                    </>
                    )}
                </button>
            </form>
        </div>
      </div>

      {/* Output Section */}
      <div className="lg:col-span-3">
        <div className="bg-slate-900/50 rounded-xl border border-slate-800 h-full flex flex-col min-h-[500px]">
             <div className="flex items-center justify-between p-4 border-b border-slate-800 bg-slate-950/50 rounded-t-xl">
                <div className="flex items-center gap-2 text-slate-400">
                    <BookOpen className="w-4 h-4" />
                    <span className="text-xs font-mono font-bold uppercase tracking-wider">Generated Content</span>
                </div>
                {story && (
                    <button 
                        onClick={handleCopy}
                        className="flex items-center gap-1 text-xs text-slate-400 hover:text-white transition-colors"
                    >
                        {copied ? <Check className="w-3 h-3 text-green-400" /> : <Copy className="w-3 h-3" />}
                        {copied ? 'Copied' : 'Copy'}
                    </button>
                )}
             </div>
             
             <div className="flex-1 p-8 overflow-y-auto custom-scrollbar">
                {story ? (
                    <div className="prose prose-invert max-w-none">
                        <p className="whitespace-pre-wrap leading-relaxed text-slate-300">{story}</p>
                    </div>
                ) : (
                    <div className="h-full flex flex-col items-center justify-center text-slate-600 gap-4 opacity-50">
                        <PenTool className="w-12 h-12" />
                        <p>Waiting for inspiration...</p>
                    </div>
                )}
             </div>
        </div>
      </div>
    </div>
  );
};

export default StoryWriter;