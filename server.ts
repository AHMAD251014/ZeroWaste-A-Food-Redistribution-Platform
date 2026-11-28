import 'dotenv/config';
import express from 'express';
import path from 'path';
import { GoogleGenAI, Type } from '@google/genai';

const app = express();
const PORT = Number(process.env.PORT) || 3000;

app.use(express.json({ limit: '10mb' }));

function getGeminiClient() {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

app.get('/api/health', (_req, res) => {
  res.json({
    ok: true,
    service: 'zerowaste-api',
    geminiConfigured: Boolean(process.env.GEMINI_API_KEY),
  });
});

app.post('/api/ai/analyze-food', async (req, res) => {
  try {
    const { imageBase64, mimeType, foodTitle } = req.body as {
      imageBase64?: string;
      mimeType?: string;
      foodTitle?: string;
    };

    if (!imageBase64 || !mimeType) {
      res.status(400).json({ error: 'An image file (base64 and mimeType) is required for inspection.' });
      return;
    }

    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error: 'Gemini API key is not configured on the server. Set GEMINI_API_KEY in Secrets to enable AI image inspection.',
      });
      return;
    }

    const prompt = [
      'You are an advisory food inspection assistant for ZeroWaste, a food surplus redistribution platform in Karachi, Pakistan.',
      'Inspect the provided food image carefully and return a structured advisory assessment.',
      foodTitle ? `Donor-stated food title: ${foodTitle}` : '',
      'Rules:',
      '1. Classify the visible food category (e.g., Cooked Meals, Bakery & Breads, Fresh Produce, Dairy & Chilled, Dry Rations, or Unclear).',
      '2. Describe only visible indicators (packaging seal, surface moisture, visible mold/discoloration, blur/darkness).',
      '3. NEVER claim the image proves microbiological safety or makes food guaranteed safe to eat.',
      '4. If the photo is blurry, dark, or does not clearly show food, choose "Image Quality Insufficient" or "Manual Inspection Required".',
    ]
      .filter(Boolean)
      .join('\n');

    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: {
        parts: [
          {
            inlineData: {
              mimeType,
              data: imageBase64,
            },
          },
          { text: prompt },
        ],
      },
      config: {
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            predictedCategory: {
              type: Type.STRING,
              description: 'Detected food category such as Cooked Meals, Bakery & Breads, Fresh Produce, Dairy & Chilled, Dry Rations, or Unclear.',
            },
            spoilageIndicators: {
              type: Type.STRING,
              description: 'Concise visual observations regarding freshness appearance, packaging, or potential visible spoilage indicators.',
            },
            advisoryStatus: {
              type: Type.STRING,
              description: 'Must be one of: Category Identified - Advisory Only, Possible Spoilage Indicator, Image Quality Insufficient, Manual Inspection Required',
            },
            confidence: {
              type: Type.NUMBER,
              description: 'Confidence score from 0 to 100.',
            },
            storageAdvice: {
              type: Type.STRING,
              description: 'Practical short storage/handling guidance for Karachi climate before NGO pickup.',
            },
          },
          required: ['predictedCategory', 'spoilageIndicators', 'advisoryStatus', 'confidence', 'storageAdvice'],
        },
      },
    });

    const rawText = (response.text ?? '').trim();
    if (!rawText) {
      res.status(502).json({ error: 'Empty response received from Gemini inspection model.' });
      return;
    }

    const parsed = JSON.parse(rawText);
    const allowedStatuses = [
      'Category Identified - Advisory Only',
      'Possible Spoilage Indicator',
      'Image Quality Insufficient',
      'Manual Inspection Required',
    ];
    const safeStatus = allowedStatuses.includes(parsed.advisoryStatus)
      ? parsed.advisoryStatus
      : 'Manual Inspection Required';

    res.json({
      predictedCategory: String(parsed.predictedCategory || 'Unclear').slice(0, 100),
      spoilageIndicators: String(parsed.spoilageIndicators || 'Visual inspection recommended.').slice(0, 500),
      advisoryStatus: safeStatus,
      confidence: Math.max(0, Math.min(100, Math.round(Number(parsed.confidence) || 0))),
      storageAdvice: String(parsed.storageAdvice || 'Keep sealed and temperature-controlled until NGO pickup.').slice(0, 240),
      safetyDisclaimer:
        'Advisory only: visual AI analysis cannot detect bacteria, toxins, or internal spoilage and does not replace physical food safety inspection.',
    });
  } catch (error) {
    console.error('AI food inspection failed:', error);
    const message = error instanceof Error ? error.message : 'Unable to analyze food image right now.';
    res.status(500).json({ error: message });
  }
});

async function startServer() {
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`ZeroWaste server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();
