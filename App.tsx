
import React, { useState, useRef } from 'react';
import { MediaType, MediaFile, AnalysisResult, GenerationState } from './types';
import { fileToBase64 } from './utils';
import { GeminiService } from './services/geminiService';
import LiveAudioSession from './components/LiveAudioSession';

const App: React.FC = () => {
  const [media, setMedia] = useState<MediaFile | null>(null);
  const [analysis, setAnalysis] = useState<AnalysisResult | null>(null);
  const [genState, setGenState] = useState<GenerationState>({
    isAnalyzing: false,
    isGeneratingVideo: false,
    isGeneratingImage: false,
  });
  const [activeTab, setActiveTab] = useState<'prompt' | 'reimagine'>('prompt');
  const [showLiveSession, setShowLiveSession] = useState(false);
  const [videoOrientation, setVideoOrientation] = useState<'16:9' | '9:16'>('16:9');
  
  const fileInputRef = useRef<HTMLInputElement>(null);
  const gemini = new GeminiService();

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    let type = MediaType.IMAGE;
    if (file.type.startsWith('video/')) type = MediaType.VIDEO;
    if (file.type.startsWith('audio/')) type = MediaType.AUDIO;

    const base64 = await fileToBase64(file);
    setMedia({
      file,
      previewUrl: URL.createObjectURL(file),
      type,
      base64
    });
    setAnalysis(null);
  };

  const analyzeMedia = async () => {
    if (!media) return;
    setGenState(prev => ({ ...prev, isAnalyzing: true, error: undefined }));
    try {
      const result = await gemini.analyzeMedia(media.base64, media.type);
      setAnalysis(result);
      setActiveTab('prompt');
    } catch (err: any) {
      setGenState(prev => ({ ...prev, error: "Analysis failed. Please try again." }));
    } finally {
      setGenState(prev => ({ ...prev, isAnalyzing: false }));
    }
  };

  const handleGenerateImage = async () => {
    if (!analysis) return;
    setGenState(prev => ({ ...prev, isGeneratingImage: true }));
    try {
      const url = await gemini.generateImage(analysis.extractedPrompt);
      setGenState(prev => ({ ...prev, imageUrl: url }));
    } catch (err: any) {
      setGenState(prev => ({ ...prev, error: "Image generation failed." }));
    } finally {
      setGenState(prev => ({ ...prev, isGeneratingImage: false }));
    }
  };

  const checkVeoAccess = async () => {
    if (!(window as any).aistudio?.hasSelectedApiKey || !(await (window as any).aistudio.hasSelectedApiKey())) {
      if ((window as any).aistudio?.openSelectKey) {
        await (window as any).aistudio.openSelectKey();
      } else {
        alert("Please ensure you are in a supported environment for Veo video generation.");
        return false;
      }
    }
    return true;
  };

  const handleGenerateVideo = async () => {
    if (!analysis) return;
    const hasAccess = await checkVeoAccess();
    if (!hasAccess) return;

    setGenState(prev => ({ ...prev, isGeneratingVideo: true }));
    try {
      const url = await gemini.generateVeoVideo(analysis.extractedPrompt, videoOrientation);
      setGenState(prev => ({ ...prev, videoUrl: url }));
    } catch (err: any) {
      setGenState(prev => ({ ...prev, error: "Video generation failed. " + err.message }));
      if (err.message.includes("Requested entity was not found")) {
        (window as any).aistudio.openSelectKey();
      }
    } finally {
      setGenState(prev => ({ ...prev, isGeneratingVideo: false }));
    }
  };

  const reset = () => {
    setMedia(null);
    setAnalysis(null);
    setGenState({
      isAnalyzing: false,
      isGeneratingVideo: false,
      isGeneratingImage: false,
    });
  };

  return (
    <div className="min-h-screen pb-20 px-4 pt-8 max-w-5xl mx-auto">
      <header className="flex items-center justify-between mb-12">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 bg-blue-600 rounded-lg flex items-center justify-center shadow-lg shadow-blue-500/20">
            <i className="fa-solid fa-wand-sparkles text-white text-xl"></i>
          </div>
          <h1 className="text-2xl font-bold tracking-tight">Prompt<span className="text-blue-500">Alchemy</span></h1>
        </div>
        
        {media && (
          <button 
            onClick={reset}
            className="text-slate-400 hover:text-white transition-colors flex items-center gap-2"
          >
            <i className="fa-solid fa-rotate-right"></i>
            Reset
          </button>
        )}
      </header>

      {!media ? (
        <div 
          onClick={() => fileInputRef.current?.click()}
          className="border-2 border-dashed border-slate-700 bg-slate-800/20 hover:bg-slate-800/40 hover:border-slate-500 transition-all rounded-3xl p-20 flex flex-col items-center justify-center cursor-pointer text-center"
        >
          <input 
            type="file" 
            className="hidden" 
            ref={fileInputRef} 
            onChange={handleFileChange}
            accept="image/*,video/*,audio/*"
          />
          <div className="w-20 h-20 bg-slate-700/50 rounded-full flex items-center justify-center mb-6">
            <i className="fa-solid fa-cloud-arrow-up text-3xl text-slate-400"></i>
          </div>
          <h2 className="text-2xl font-semibold mb-2">Extract magic from media</h2>
          <p className="text-slate-500 max-w-sm">Upload an image, video, or audio file to reverse-engineer its creative core.</p>
          <div className="mt-8 flex gap-4 text-xs font-medium uppercase tracking-widest text-slate-500">
            <span>Images</span>
            <span className="w-1 h-1 bg-slate-600 rounded-full my-auto"></span>
            <span>Videos</span>
            <span className="w-1 h-1 bg-slate-600 rounded-full my-auto"></span>
            <span>Audio</span>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 animate-in fade-in slide-in-from-bottom-4 duration-700">
          {/* Left Column: Media Preview & Controls */}
          <div className="space-y-6">
            <div className="glass rounded-3xl p-4 overflow-hidden">
              <div className="aspect-square bg-black/40 rounded-2xl flex items-center justify-center overflow-hidden mb-4 relative group">
                {media.type === MediaType.IMAGE && (
                  <img src={media.previewUrl} className="w-full h-full object-cover" alt="Preview" />
                )}
                {media.type === MediaType.VIDEO && (
                  <video src={media.previewUrl} className="w-full h-full object-cover" controls />
                )}
                {media.type === MediaType.AUDIO && (
                  <div className="flex flex-col items-center gap-4 text-slate-400">
                    <i className="fa-solid fa-waveform text-5xl animate-pulse"></i>
                    <audio src={media.previewUrl} controls className="w-full px-4" />
                  </div>
                )}
                
                <div className="absolute top-4 right-4 bg-black/60 backdrop-blur text-xs font-bold py-1 px-3 rounded-full border border-white/10 uppercase tracking-widest">
                  {media.type}
                </div>
              </div>

              {!analysis && (
                <button
                  onClick={analyzeMedia}
                  disabled={genState.isAnalyzing}
                  className="w-full py-4 bg-blue-600 hover:bg-blue-500 disabled:bg-slate-700 rounded-2xl font-bold transition-all flex items-center justify-center gap-3 text-lg"
                >
                  {genState.isAnalyzing ? (
                    <>
                      <i className="fa-solid fa-circle-notch animate-spin"></i>
                      Extracting DNA...
                    </>
                  ) : (
                    <>
                      <i className="fa-solid fa-magnifying-glass-plus"></i>
                      Analyze Media
                    </>
                  )}
                </button>
              )}
            </div>

            {analysis && (
              <button
                onClick={() => setShowLiveSession(true)}
                className="w-full py-6 glass hover:bg-slate-700/50 border-blue-500/30 text-blue-400 rounded-3xl font-bold transition-all flex flex-col items-center justify-center gap-2 group"
              >
                <i className="fa-solid fa-microphone-lines text-2xl group-hover:scale-110 transition-transform"></i>
                Talk to Assistant
                <span className="text-[10px] uppercase font-bold text-blue-500/60 tracking-widest">Real-time Live API</span>
              </button>
            )}

            {genState.error && (
              <div className="bg-red-500/10 border border-red-500/20 p-4 rounded-2xl text-red-400 text-sm flex items-start gap-3">
                <i className="fa-solid fa-triangle-exclamation mt-1"></i>
                <p>{genState.error}</p>
              </div>
            )}
          </div>

          {/* Right Column: Analysis & Generation */}
          <div className="lg:col-span-2 space-y-8">
            {!analysis ? (
              <div className="h-full glass rounded-3xl flex flex-col items-center justify-center p-12 text-center text-slate-500 border-dashed">
                <i className="fa-solid fa-flask-vial text-5xl mb-6 opacity-20"></i>
                <p className="text-lg">Click "Analyze Media" to extract the underlying creative prompt and properties.</p>
              </div>
            ) : (
              <div className="space-y-8">
                {/* Tabs */}
                <div className="flex gap-2 p-1 bg-slate-800/50 rounded-2xl w-fit">
                  <button 
                    onClick={() => setActiveTab('prompt')}
                    className={`px-6 py-2 rounded-xl text-sm font-semibold transition-all ${activeTab === 'prompt' ? 'bg-slate-700 text-white shadow-lg' : 'text-slate-400 hover:text-slate-200'}`}
                  >
                    DNA Extraction
                  </button>
                  <button 
                    onClick={() => setActiveTab('reimagine')}
                    className={`px-6 py-2 rounded-xl text-sm font-semibold transition-all ${activeTab === 'reimagine' ? 'bg-slate-700 text-white shadow-lg' : 'text-slate-400 hover:text-slate-200'}`}
                  >
                    Re-imagine
                  </button>
                </div>

                {activeTab === 'prompt' && (
                  <div className="space-y-6 animate-in fade-in slide-in-from-right-4 duration-500">
                    <div className="glass rounded-3xl p-8 space-y-8">
                      <section>
                        <h3 className="text-xs font-bold text-blue-500 uppercase tracking-widest mb-4">Extracted Master Prompt</h3>
                        <div className="p-6 bg-black/30 rounded-2xl border border-white/5 font-mono text-sm leading-relaxed relative group">
                          {analysis.extractedPrompt}
                          <button 
                            className="absolute top-4 right-4 text-slate-500 hover:text-white transition-colors"
                            onClick={() => navigator.clipboard.writeText(analysis.extractedPrompt)}
                          >
                            <i className="fa-regular fa-copy"></i>
                          </button>
                        </div>
                      </section>

                      <div className="grid grid-cols-2 gap-6">
                        <section>
                          <h3 className="text-xs font-bold text-purple-500 uppercase tracking-widest mb-4">Key Elements</h3>
                          <div className="flex flex-wrap gap-2">
                            {analysis.elements.map((el, i) => (
                              <span key={i} className="px-3 py-1 bg-purple-500/10 border border-purple-500/20 rounded-full text-xs text-purple-300">
                                {el}
                              </span>
                            ))}
                          </div>
                        </section>
                        <section>
                          <h3 className="text-xs font-bold text-orange-500 uppercase tracking-widest mb-4">Style & Era</h3>
                          <div className="flex flex-wrap gap-2">
                             <span className="px-3 py-1 bg-orange-500/10 border border-orange-500/20 rounded-full text-xs text-orange-300">
                                {analysis.style}
                             </span>
                          </div>
                        </section>
                      </div>

                      <section>
                        <h3 className="text-xs font-bold text-green-500 uppercase tracking-widest mb-4">Lighting Configuration</h3>
                        <p className="text-slate-300 text-sm italic">"{analysis.lighting}"</p>
                      </section>
                    </div>
                  </div>
                )}

                {activeTab === 'reimagine' && (
                  <div className="space-y-6 animate-in fade-in slide-in-from-right-4 duration-500">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                      {/* Image Gen Card */}
                      <div className="glass rounded-3xl p-6 flex flex-col h-full">
                        <div className="flex items-center gap-3 mb-6">
                          <i className="fa-solid fa-image text-blue-400"></i>
                          <h3 className="font-bold">Image Alchemy</h3>
                        </div>
                        
                        <div className="flex-1 bg-black/40 rounded-2xl mb-6 flex items-center justify-center overflow-hidden">
                          {genState.imageUrl ? (
                            <img src={genState.imageUrl} className="w-full h-full object-contain" alt="Generated" />
                          ) : genState.isGeneratingImage ? (
                            <div className="flex flex-col items-center gap-4 text-slate-500">
                              <i className="fa-solid fa-atom animate-spin text-3xl text-blue-500"></i>
                              <p className="text-xs font-bold uppercase tracking-widest">Synthesizing...</p>
                            </div>
                          ) : (
                            <div className="text-slate-600 text-xs uppercase tracking-widest font-bold">No Image Rendered</div>
                          )}
                        </div>

                        <button
                          onClick={handleGenerateImage}
                          disabled={genState.isGeneratingImage}
                          className="w-full py-3 bg-white text-slate-900 hover:bg-slate-200 disabled:bg-slate-800 disabled:text-slate-600 rounded-xl font-bold transition-all text-sm"
                        >
                          Generate Variation
                        </button>
                      </div>

                      {/* Video Gen Card */}
                      <div className="glass rounded-3xl p-6 flex flex-col h-full">
                        <div className="flex items-center justify-between mb-6">
                          <div className="flex items-center gap-3">
                            <i className="fa-solid fa-clapperboard text-purple-400"></i>
                            <h3 className="font-bold">Veo 3.1 Video</h3>
                          </div>
                          <select 
                            value={videoOrientation}
                            onChange={(e) => setVideoOrientation(e.target.value as any)}
                            className="bg-slate-800 text-[10px] font-bold border border-slate-700 px-2 py-1 rounded-lg outline-none"
                          >
                            <option value="16:9">LANDSCAPE (16:9)</option>
                            <option value="9:16">PORTRAIT (9:16)</option>
                          </select>
                        </div>
                        
                        <div className="flex-1 bg-black/40 rounded-2xl mb-6 flex items-center justify-center overflow-hidden">
                          {genState.videoUrl ? (
                            <video src={genState.videoUrl} className="w-full h-full object-contain" controls autoPlay loop />
                          ) : genState.isGeneratingVideo ? (
                            <div className="flex flex-col items-center gap-4 text-slate-500 px-8 text-center">
                              <i className="fa-solid fa-circle-nodes animate-bounce text-3xl text-purple-500"></i>
                              <div>
                                <p className="text-xs font-bold uppercase tracking-widest text-white mb-2">Generating Cinematic Sequence</p>
                                <p className="text-[10px] text-slate-500">This may take a few minutes as Veo 3.1 polishes every frame...</p>
                              </div>
                            </div>
                          ) : (
                            <div className="text-slate-600 text-xs uppercase tracking-widest font-bold">Waiting for Director</div>
                          )}
                        </div>

                        <button
                          onClick={handleGenerateVideo}
                          disabled={genState.isGeneratingVideo}
                          className="w-full py-3 bg-purple-600 hover:bg-purple-500 disabled:bg-slate-800 disabled:text-slate-600 rounded-xl font-bold transition-all text-sm"
                        >
                          {genState.isGeneratingVideo ? 'Processing Veo...' : 'Generate Veo Video'}
                        </button>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {showLiveSession && analysis && (
        <LiveAudioSession 
          onClose={() => setShowLiveSession(false)}
          systemInstruction={`
            You are a creative consultant assistant. 
            The user has analyzed a media file and extracted the following prompt: "${analysis.extractedPrompt}".
            Key properties: style is "${analysis.style}", lighting is "${analysis.lighting}".
            Your job is to have a creative brainstorming session with the user about this media. 
            Suggest new variations, discuss the aesthetic choices, and provide deep insights into the creative DNA of the analyzed work.
            Keep your responses concise, creative, and enthusiastic. Use the information provided to stay in context.
          `}
        />
      )}

      <footer className="fixed bottom-0 left-0 right-0 p-4 pointer-events-none">
        <div className="max-w-5xl mx-auto flex justify-center">
           <div className="glass px-6 py-3 rounded-2xl flex gap-8 items-center text-slate-400 pointer-events-auto">
              <a href="https://ai.google.dev/gemini-api/docs/billing" target="_blank" className="text-xs hover:text-blue-400 transition-colors flex items-center gap-2">
                <i className="fa-solid fa-credit-card"></i>
                Billing Docs
              </a>
              <div className="w-px h-4 bg-slate-700"></div>
              <div className="text-[10px] uppercase font-bold tracking-tighter">Powered by Gemini 3 Pro & Veo 3.1</div>
           </div>
        </div>
      </footer>
    </div>
  );
};

export default App;
