
import React, { useState, useRef, useEffect, useCallback } from 'react';
import { GoogleGenAI, Modality, LiveServerMessage } from '@google/genai';
import { encode, decode, decodeAudioData } from '../utils';

interface LiveAudioSessionProps {
  systemInstruction: string;
  onClose: () => void;
}

const LiveAudioSession: React.FC<LiveAudioSessionProps> = ({ systemInstruction, onClose }) => {
  const [isActive, setIsActive] = useState(false);
  const [isConnecting, setIsConnecting] = useState(false);
  const [transcript, setTranscript] = useState<{ role: 'user' | 'model'; text: string }[]>([]);
  
  const audioContextRef = useRef<{ input: AudioContext; output: AudioContext } | null>(null);
  const sessionRef = useRef<any>(null);
  const nextStartTimeRef = useRef<number>(0);
  const sourcesRef = useRef<Set<AudioBufferSourceNode>>(new Set());

  const startSession = async () => {
    setIsConnecting(true);
    const ai = new GoogleGenAI({ apiKey: process.env.API_KEY || '' });

    try {
      const inputCtx = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 16000 });
      const outputCtx = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 24000 });
      audioContextRef.current = { input: inputCtx, output: outputCtx };

      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      
      const sessionPromise = ai.live.connect({
        model: 'gemini-2.5-flash-native-audio-preview-09-2025',
        callbacks: {
          onopen: () => {
            setIsActive(true);
            setIsConnecting(false);
            
            const source = inputCtx.createMediaStreamSource(stream);
            const processor = inputCtx.createScriptProcessor(4096, 1, 1);
            
            processor.onaudioprocess = (e) => {
              const inputData = e.inputBuffer.getChannelData(0);
              const l = inputData.length;
              const int16 = new Int16Array(l);
              for (let i = 0; i < l; i++) {
                int16[i] = inputData[i] * 32768;
              }
              
              const pcmBlob = {
                data: encode(new Uint8Array(int16.buffer)),
                mimeType: 'audio/pcm;rate=16000',
              };

              sessionPromise.then((session) => {
                session.sendRealtimeInput({ media: pcmBlob });
              });
            };

            source.connect(processor);
            processor.connect(inputCtx.destination);
          },
          onmessage: async (message: LiveServerMessage) => {
            if (message.serverContent?.modelTurn?.parts[0]?.inlineData?.data) {
              const base64 = message.serverContent.modelTurn.parts[0].inlineData.data;
              const outCtx = audioContextRef.current!.output;
              
              nextStartTimeRef.current = Math.max(nextStartTimeRef.current, outCtx.currentTime);
              const buffer = await decodeAudioData(decode(base64), outCtx, 24000, 1);
              const source = outCtx.createBufferSource();
              source.buffer = buffer;
              source.connect(outCtx.destination);
              
              source.onended = () => sourcesRef.current.delete(source);
              source.start(nextStartTimeRef.current);
              nextStartTimeRef.current += buffer.duration;
              sourcesRef.current.add(source);
            }

            if (message.serverContent?.interrupted) {
              sourcesRef.current.forEach(s => s.stop());
              sourcesRef.current.clear();
              nextStartTimeRef.current = 0;
            }

            if (message.serverContent?.turnComplete) {
               // Handle turn complete if needed
            }
          },
          onclose: () => setIsActive(false),
          onerror: (e) => console.error('Live session error:', e),
        },
        config: {
          responseModalities: [Modality.AUDIO],
          speechConfig: {
            voiceConfig: { prebuiltVoiceConfig: { voiceName: 'Zephyr' } },
          },
          systemInstruction: systemInstruction,
        },
      });

      sessionRef.current = await sessionPromise;
    } catch (err) {
      console.error(err);
      setIsConnecting(false);
    }
  };

  const stopSession = () => {
    if (sessionRef.current) {
      sessionRef.current.close();
    }
    setIsActive(false);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-md">
      <div className="w-full max-w-lg glass rounded-3xl p-8 flex flex-col items-center gap-8 relative">
        <button 
          onClick={onClose}
          className="absolute top-6 right-6 text-slate-400 hover:text-white transition-colors"
        >
          <i className="fa-solid fa-xmark text-2xl"></i>
        </button>

        <div className="text-center">
          <h2 className="text-2xl font-bold gradient-text mb-2">Voice Conversation</h2>
          <p className="text-slate-400">Speak with your prompt assistant in real-time</p>
        </div>

        <div className={`w-32 h-32 rounded-full flex items-center justify-center transition-all duration-500 ${isActive ? 'bg-blue-500/20 scale-110 shadow-[0_0_50px_rgba(59,130,246,0.5)]' : 'bg-slate-800'}`}>
          <div className={`w-20 h-20 rounded-full flex items-center justify-center transition-all ${isActive ? 'bg-blue-500 animate-pulse' : 'bg-slate-700'}`}>
            <i className={`fa-solid fa-microphone text-3xl ${isActive ? 'text-white' : 'text-slate-500'}`}></i>
          </div>
        </div>

        <div className="w-full space-y-4">
          {!isActive ? (
            <button
              disabled={isConnecting}
              onClick={startSession}
              className="w-full py-4 bg-blue-600 hover:bg-blue-500 rounded-xl font-semibold transition-all flex items-center justify-center gap-2"
            >
              {isConnecting ? (
                <>
                  <i className="fa-solid fa-circle-notch animate-spin"></i>
                  Connecting...
                </>
              ) : (
                <>
                  <i className="fa-solid fa-play"></i>
                  Start Session
                </>
              )}
            </button>
          ) : (
            <button
              onClick={stopSession}
              className="w-full py-4 bg-red-600/20 hover:bg-red-600/30 text-red-400 border border-red-500/50 rounded-xl font-semibold transition-all flex items-center justify-center gap-2"
            >
              <i className="fa-solid fa-stop"></i>
              End Conversation
            </button>
          )}
        </div>

        <div className="text-sm text-slate-500 italic text-center max-w-xs">
          "The assistant knows all about your analyzed media and its creative properties."
        </div>
      </div>
    </div>
  );
};

export default LiveAudioSession;
