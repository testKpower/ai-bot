import { GoogleGenAI } from '@google/genai'

// Mode uji coba: memanggil Gemini langsung dari browser.
// API key TIDAK ditanam di kode; diketik pengguna dan disimpan di browser-nya sendiri.
export async function askGeminiDirect({ apiKey, store, model, systemPrompt, question }) {
  const ai = new GoogleGenAI({ apiKey })
  const res = await ai.models.generateContent({
    model,
    contents: question,
    config: {
      systemInstruction: systemPrompt,
      tools: [{ fileSearch: { fileSearchStoreNames: [store] } }],
    },
  })
  return res.text || '(tidak ada jawaban)'
}
