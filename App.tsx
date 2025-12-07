
import React, { useEffect, useState } from 'react';
import { apiManager } from './services/ApiManager';
import { ApiConfig, GeneratedImage, ImageSize, SpeechSettings, STTModel } from './types';
import GeneratorControls, { GenerationBatchRequest } from './components/GeneratorControls';
import AudioStudio from './components/AudioStudio';
import StoryWriter from './components/StoryWriter';
import AddApiControl from './components/AddApiControl';
import { LayoutGrid, Cpu, Image as ImageIcon, Download, Music, Home, PlusCircle, BookOpen, ChevronRight, Archive } from 'lucide-react';
import JSZip from 'jszip';

const App: React.FC = () => {
  const [configs, setConfigs] = useState<ApiConfig[]>([]);
  const [images, setImages] = useState<GeneratedImage[]>([]);
  const [isGenerating, setIsGenerating] = useState(false);
  const [generationProgress, setGenerationProgress] = useState({ current: 0, total: 0 });
  
  // Navigation State
  const [activeTab, setActiveTab] = useState<'home' | 'add-api' | 'speech' | 'story'>('home');

  // Initialize System
  useEffect(() => {
    // Attach callbacks
    apiManager.setCallbacks(
      (log) => { /* Logging disabled in UI */ },
      (newConfigs) => setConfigs([...newConfigs])
    );

    // Seed mock configs
    apiManager.addApi({
      id: 'cluster-alpha',
      name: 'Gemini 3 Pro Alpha',
      model: 'gemini-3-pro-image-preview', 
      status: 'standby'
    });

    apiManager.addApi({
      id: 'cluster-beta',
      name: 'Gemini Flash Beta',
      model: 'gemini-2.5-flash-image', 
      status: 'standby'
    });

    // Validate active on start
    const active = apiManager.getWorkingApi();
    apiManager.validateApi(active);
    
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleGenerateBatch = async (requests: GenerationBatchRequest[]) => {
    setIsGenerating(true);
    setGenerationProgress({ current: 0, total: requests.length });
    
    try {
      for (let i = 0; i < requests.length; i++) {
        const req = requests[i];
        try {
          // Process one by one to respect rate limits roughly and show progress
          const result = await apiManager.generateImage(req.prompt, req.ratio, req.tags, req.size);
          setImages(prev => [result, ...prev]);
        } catch (e) {
          console.error(`Failed to generate image ${i + 1}:`, e);
          // Continue with next even if one fails
        }
        setGenerationProgress(prev => ({ ...prev, current: i + 1 }));
      }
    } finally {
      setIsGenerating(false);
      setGenerationProgress({ current: 0, total: 0 });
    }
  };

  const handleDownloadAll = async () => {
    if (images.length === 0) return;
    
    const zip = new JSZip();
    const folder = zip.folder("generated-images");
    
    // Add images to zip
    images.forEach((img) => {
      // Remove data prefix to get raw base64
      const base64Data = img.url.split(',')[1];
      const fileName = `generated-${img.id}.jpg`;
      folder?.file(fileName, base64Data, { base64: true });
    });

    try {
      const content = await zip.generateAsync({ type: "blob" });
      const url = URL.createObjectURL(content);
      const a = document.createElement("a");
      a.href = url;
      a.download = `nexgen-images-bundle-${Date.now()}.zip`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    } catch (e) {
      console.error("Failed to zip images", e);
      alert("Failed to create zip file.");
    }
  };

  const handleTranscribe = async (audioBase64: string, mimeType: string, model: STTModel) => {
    return await apiManager.transcribeAudio(audioBase64, mimeType, model);
  };

  const handleGenerateSpeech = async (text: string, settings: SpeechSettings) => {
    return await apiManager.generateSpeech(text, settings);
  };

  const handleGenerateStory = async (prompt: string) => {
    return await apiManager.generateStory(prompt);
  };

  const handleAddApi = (config: ApiConfig) => {
    apiManager.addApi(config);
    setActiveTab('home');
  };

  const NavButton = ({ id, icon: Icon, label }: { id: typeof activeTab, icon: any, label: string }) => (
    <button
      onClick={() => setActiveTab(id)}
      className={`
        w-full flex items-center gap-3 px-4 py-3 rounded-xl transition-all duration-200 group relative
        ${activeTab === id 
          ? 'bg-blue-600/10 text-blue-400 font-semibold' 
          : 'text-slate-400 hover:text-slate-200 hover:bg-slate-900'}
      `}
    >
      <Icon className={`w-5 h-5 transition-colors ${activeTab === id ? 'text-blue-400' : 'text-slate-500 group-hover:text-slate-300'}`} />
      <span>{label}</span>
      {activeTab === id && (
        <div className="absolute left-0 top-3 bottom-3 w-1 bg-blue-500 rounded-r-full"></div>
      )}
    </button>
  );

  return (
    <div className="min-h-screen bg-slate-950 text-slate-200 flex flex-col md:flex-row font-sans">
      
      {/* Sidebar Navigation */}
      <aside className="w-full md:w-64 bg-slate-950 border-r border-slate-900 flex flex-col h-screen sticky top-0 z-20">
        
        {/* Header */}
        <div className="p-6 border-b border-slate-900 bg-slate-950">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-gradient-to-br from-blue-600 to-indigo-600 rounded-lg shadow-lg shadow-blue-900/20">
              <Cpu className="w-6 h-6 text-white" />
            </div>
            <div>
              <h1 className="text-lg font-bold text-white tracking-tight">NexGen</h1>
              <p className="text-[10px] text-slate-500 font-mono uppercase tracking-widest">Studio v3.0</p>
            </div>
          </div>
        </div>

        {/* Navigation Menu */}
        <nav className="flex-1 p-4 space-y-1 overflow-y-auto custom-scrollbar">
          <div className="px-4 py-2 text-xs font-bold text-slate-600 uppercase tracking-wider mb-2">Main Menu</div>
          
          <NavButton id="home" icon={Home} label="Image Generator" />
          <NavButton id="speech" icon={Music} label="Audio Studio" />
          <NavButton id="story" icon={BookOpen} label="Story Writer" />
          
          <div className="my-4 border-t border-slate-900"></div>
          
          <div className="px-4 py-2 text-xs font-bold text-slate-600 uppercase tracking-wider mb-2">Configuration</div>
          <NavButton id="add-api" icon={PlusCircle} label="Add API" />
        </nav>

        {/* User / Footer */}
        <div className="p-4 border-t border-slate-900">
           <div className="bg-slate-900/50 rounded-lg p-3 flex items-center gap-3">
              <div className="w-8 h-8 rounded-full bg-slate-800 flex items-center justify-center text-xs font-bold text-slate-400">
                US
              </div>
              <div className="flex-1">
                <div className="text-xs font-medium text-slate-300">User Session</div>
                <div className="text-[10px] text-green-500 flex items-center gap-1">
                  <div className="w-1.5 h-1.5 rounded-full bg-green-500 animate-pulse"></div>
                  Connected
                </div>
              </div>
           </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <main className="flex-1 flex flex-col h-screen overflow-hidden relative">
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top_right,_var(--tw-gradient-stops))] from-blue-900/10 via-slate-950 to-slate-950 pointer-events-none"></div>
        
        {/* Top Header */}
        <header className="h-16 border-b border-slate-900 flex items-center justify-between px-8 bg-slate-950/80 backdrop-blur-md z-10 sticky top-0">
          <div className="flex items-center gap-2 text-slate-400 text-sm">
             <LayoutGrid className="w-4 h-4" />
             <span className="font-semibold text-slate-500">Workspace</span>
             <ChevronRight className="w-4 h-4 text-slate-700" />
             <span className="font-semibold text-slate-200 capitalize">{activeTab.replace('-', ' ')}</span>
          </div>

          <div className="flex items-center gap-4">
             {isGenerating && (
                <div className="flex items-center gap-2 text-xs font-mono text-blue-400 bg-blue-900/20 px-3 py-1 rounded-full border border-blue-900">
                   <span className="relative flex h-2 w-2">
                      <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-blue-400 opacity-75"></span>
                      <span className="relative inline-flex rounded-full h-2 w-2 bg-blue-500"></span>
                    </span>
                    PROCESSING BATCH ({generationProgress.current}/{generationProgress.total})
                </div>
             )}
             <div className="text-xs font-mono text-slate-500">
               SYSTEM: <span className="text-green-400">ONLINE</span>
             </div>
          </div>
        </header>

        {/* Content Scroll */}
        <div className="flex-1 overflow-y-auto p-8 custom-scrollbar relative z-0">
          <div className="max-w-6xl mx-auto space-y-12 pb-20">
            
            {activeTab === 'home' && (
              <>
                <section className="animate-fade-in-up">
                  <GeneratorControls 
                    onGenerate={handleGenerateBatch}
                    isGenerating={isGenerating}
                  />
                </section>

                <section>
                  <div className="flex items-center justify-between mb-6">
                    <h2 className="text-xl font-bold text-white flex items-center gap-2">
                        <ImageIcon className="w-5 h-5 text-purple-400" />
                        Generated Assets
                        <span className="text-sm font-normal text-slate-500 ml-2">({images.length})</span>
                    </h2>
                    {images.length > 0 && (
                        <button
                          onClick={handleDownloadAll}
                          className="flex items-center gap-2 text-xs font-bold text-slate-300 hover:text-white bg-slate-800 hover:bg-slate-700 px-3 py-2 rounded-lg border border-slate-700 transition-all"
                        >
                           <Archive className="w-4 h-4" />
                           Download All (.zip)
                        </button>
                    )}
                  </div>
                  
                  {images.length === 0 ? (
                    <div className="border-2 border-dashed border-slate-800 rounded-2xl h-64 flex flex-col items-center justify-center text-slate-600 gap-4 bg-slate-900/20">
                      <ImageIcon className="w-12 h-12 opacity-50" />
                      <p>No assets generated yet. Start the engine.</p>
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                      {images.map((img) => (
                        <div key={img.id} className="group relative rounded-xl overflow-hidden bg-slate-900 border border-slate-800 shadow-2xl transition-all hover:scale-[1.02] hover:shadow-blue-900/20">
                          <div className="aspect-square relative overflow-hidden bg-slate-950">
                            <img 
                              src={img.url} 
                              alt={img.prompt}
                              className="w-full h-full object-cover transition-opacity duration-500"
                              loading="lazy"
                            />
                            <div className="absolute inset-0 bg-gradient-to-t from-slate-950 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity flex items-end p-4">
                              <a 
                                href={img.url} 
                                download={`generated-${img.id}.jpg`}
                                className="w-full py-2 bg-white text-slate-950 font-bold rounded-lg flex items-center justify-center gap-2 hover:bg-blue-50 transition-colors"
                              >
                                <Download className="w-4 h-4" /> Download
                              </a>
                            </div>
                            {img.size && (
                              <div className="absolute top-2 right-2 bg-black/50 backdrop-blur text-white text-[10px] font-bold px-2 py-0.5 rounded border border-white/10">
                                {img.size}
                              </div>
                            )}
                          </div>
                          <div className="p-4">
                            <p className="text-sm text-slate-300 line-clamp-2 mb-2 font-medium" title={img.prompt}>
                              {img.prompt}
                            </p>
                            <div className="flex justify-between items-center">
                              <span className="text-[10px] text-slate-500 font-mono">
                                {new Date(img.timestamp).toLocaleTimeString()}
                              </span>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </section>
              </>
            )}

            {activeTab === 'add-api' && (
              <section className="animate-fade-in-up">
                 <AddApiControl onAdd={handleAddApi} />
              </section>
            )}

            {activeTab === 'speech' && (
              <section className="animate-fade-in-up">
                <AudioStudio 
                  onTranscribe={handleTranscribe}
                  onGenerateSpeech={handleGenerateSpeech}
                />
              </section>
            )}

            {activeTab === 'story' && (
              <section className="animate-fade-in-up">
                <StoryWriter onWrite={handleGenerateStory} />
              </section>
            )}

          </div>
        </div>

      </main>
    </div>
  );
};

export default App;
