import 'dotenv/config';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, Type } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = 3000;

app.use(express.json({ limit: '8mb' }));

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

app.get('/api/config', (_req, res) => {
  const mapsApiKey =
    process.env.VITE_GOOGLE_MAPS_API_KEY ||
    process.env.GOOGLE_MAPS_API_KEY ||
    '';
  res.json({
    mapsApiKey,
    serverTime: new Date().toISOString(),
  });
});

app.get('/api/server-time', (_req, res) => {
  res.json({ serverTime: new Date().toISOString() });
});

app.post('/api/ai/analyze-food', async (req, res) => {
  try {
    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error: 'GEMINI_API_KEY is not configured on the server. Please check Settings > Secrets.',
      });
      return;
    }

    const body = req.body as {
      imageBase64?: string;
      mimeType?: string;
      foodNameHint?: string;
    };

    if (!body?.imageBase64 || typeof body.imageBase64 !== 'string') {
      res.status(400).json({ error: 'imageBase64 is required.' });
      return;
    }

    const allowedMimeTypes = ['image/jpeg', 'image/png', 'image/webp'];
    const mimeType =
      body.mimeType && allowedMimeTypes.includes(body.mimeType)
        ? body.mimeType
        : 'image/jpeg';

    const cleanBase64 = body.imageBase64.replace(/^data:image\/\w+;base64,/, '');
    if (cleanBase64.length > 6_500_000) {
      res.status(400).json({ error: 'Image payload exceeds 5MB limit.' });
      return;
    }

    const hintText = body.foodNameHint
      ? `Donor description hint: "${String(body.foodNameHint).slice(0, 120)}".`
      : 'No text hint provided.';

    const prompt = [
      'Analyze this food donation photograph as an advisory visual triage assistant for a food redistribution platform.',
      hintText,
      'Return structured observations strictly based on what is visually observable in the image:',
      '- Classify into one of: Cooked Meals, Bakery & Bread, Fresh Produce, Dairy & Packed, Catering Surplus, Groceries, or Unclear/Non-Food.',
      '- List any visible spoilage or packaging concerns (e.g., mold, heavy bruising, discoloration, unsealed container, blurry/dark lighting) or ["None visibly detected"] if none appear.',
      '- Do NOT claim the food is microbiologically safe or fit for consumption based solely on an image.',
      '- Set reviewStatus to "Image Quality Insufficient" if blurry/unrecognizable, "Manual Inspection Recommended" if any concern or ambiguity is visible, or "Clear Visual Check (Advisory Only)" if well-lit and visually clean.',
    ].join('\n');

    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: {
        parts: [
          {
            inlineData: {
              mimeType,
              data: cleanBase64,
            },
          },
          { text: prompt },
        ],
      },
      config: {
        systemInstruction:
          'You are an objective visual food-triage classifier. Never declare food definitively safe to eat; provide conservative, factual visual observations and clear advisory labels.',
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            predictedCategory: {
              type: Type.STRING,
              description:
                'One of Cooked Meals, Bakery & Bread, Fresh Produce, Dairy & Packed, Catering Surplus, Groceries, or Unclear/Non-Food.',
            },
            visualObservations: {
              type: Type.STRING,
              description: 'Concise 1-2 sentence factual summary of visual presentation and packaging.',
            },
            spoilageIndicators: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
              description: 'List of visible indicators or ["None visibly detected"].',
            },
            imageQuality: {
              type: Type.STRING,
              description: 'Clear or Insufficient.',
            },
            confidence: {
              type: Type.NUMBER,
              description: 'Confidence score from 0 to 100.',
            },
            reviewStatus: {
              type: Type.STRING,
              description:
                'Clear Visual Check (Advisory Only), Manual Inspection Recommended, or Image Quality Insufficient.',
            },
          },
          required: [
            'predictedCategory',
            'visualObservations',
            'spoilageIndicators',
            'imageQuality',
            'confidence',
            'reviewStatus',
          ],
        },
      },
    });

    const parsed = JSON.parse((response.text ?? '{}').trim());
    res.json({
      ...parsed,
      safetyDisclaimer:
        'Advisory Notice: Visual image analysis cannot detect temperature abuse, bacterial contamination, or internal spoilage. Physical and sensory inspection by trained personnel is mandatory prior to distribution.',
    });
  } catch (err) {
    console.error('AI food analysis error:', err);
    const message =
      err instanceof Error ? err.message : 'Failed to analyze food image.';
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
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`ZeroWaste server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start ZeroWaste server:', err);
  process.exit(1);
});
