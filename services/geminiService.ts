
import { GoogleGenAI, Type } from "@google/genai";
import { MediaType, AnalysisResult } from "../types";

export class GeminiService {
  private ai: any;

  constructor() {
    this.ai = new GoogleGenAI({ apiKey: process.env.API_KEY || '' });
  }

  async analyzeMedia(base64Data: string, type: MediaType): Promise<AnalysisResult> {
    const mimeType = type === MediaType.IMAGE ? 'image/png' : type === MediaType.VIDEO ? 'video/mp4' : 'audio/mp3';
    
    const response = await this.ai.models.generateContent({
      model: "gemini-3-pro-preview",
      contents: {
        parts: [
          { inlineData: { data: base64Data, mimeType } },
          { text: "Analyze this media and extract a highly detailed creative prompt that could be used to recreate this exact scene, style, and atmosphere. Focus on composition, lighting, technical details, and emotional resonance. Return a structured JSON response." }
        ]
      },
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            extractedPrompt: { type: Type.STRING },
            elements: { type: Type.ARRAY, items: { type: Type.STRING } },
            style: { type: Type.STRING },
            lighting: { type: Type.STRING }
          },
          required: ["extractedPrompt", "elements", "style", "lighting"]
        }
      }
    });

    return JSON.parse(response.text);
  }

  async generateVeoVideo(prompt: string, aspectRatio: '16:9' | '9:16'): Promise<string> {
    // Note: We need to use the specialized ai client for Veo
    const ai = new GoogleGenAI({ apiKey: process.env.API_KEY || '' });
    
    let operation = await ai.models.generateVideos({
      model: 'veo-3.1-fast-generate-preview',
      prompt: `Cinematic high quality video: ${prompt}`,
      config: {
        numberOfVideos: 1,
        resolution: '1080p',
        aspectRatio: aspectRatio
      }
    });

    while (!operation.done) {
      await new Promise(resolve => setTimeout(resolve, 5000));
      operation = await ai.operations.getVideosOperation({ operation: operation });
    }

    const downloadLink = operation.response?.generatedVideos?.[0]?.video?.uri;
    const response = await fetch(`${downloadLink}&key=${process.env.API_KEY}`);
    const blob = await response.blob();
    return URL.createObjectURL(blob);
  }

  async generateImage(prompt: string): Promise<string> {
    const response = await this.ai.models.generateContent({
      model: 'gemini-2.5-flash-image',
      contents: {
        parts: [{ text: `Masterpiece, high definition, detailed: ${prompt}` }]
      },
      config: {
        imageConfig: { aspectRatio: "1:1" }
      }
    });

    for (const part of response.candidates[0].content.parts) {
      if (part.inlineData) {
        return `data:image/png;base64,${part.inlineData.data}`;
      }
    }
    throw new Error("No image part found in response");
  }
}
