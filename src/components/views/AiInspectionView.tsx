import { useState } from 'react';
import { AlertTriangle, Camera, ShieldCheck, Sparkles } from 'lucide-react';
import type { AiAdvisoryStatus, AiVerificationRecord, UserProfile } from '../../types/zerowaste';
import { compressImageToDataUrl, formatShortDate } from '../../utils/formatters';
import { saveAiVerificationLog } from '../../services/firestoreService';

interface AiInspectionViewProps {
  currentUser: UserProfile | null;
  logs: AiVerificationRecord[];
}

interface InspectionResult {
  predictedCategory: string;
  spoilageIndicators: string;
  advisoryStatus: AiAdvisoryStatus;
  confidence: number;
  storageAdvice: string;
  safetyDisclaimer: string;
}

const SAMPLE_TEST_PHOTOS = [
  {
    label: 'Chicken Biryani Trays (Saddar)',
    url: '/src/assets/images/food_biryani_trays_1795909510887.jpg',
  },
  {
    label: 'Bakery Boxes (Clifton)',
    url: '/src/assets/images/food_bakery_breads_1795909512407.jpg',
  },
  {
    label: 'Produce Crate (Gulshan)',
    url: '/src/assets/images/food_produce_crate_1795909512559.jpg',
  },
];

export function AiInspectionView({ currentUser, logs }: AiInspectionViewProps) {
  const [foodTitle, setFoodTitle] = useState('');
  const [previewUrl, setPreviewUrl] = useState('');
  const [base64Data, setBase64Data] = useState('');
  const [mimeType, setMimeType] = useState('image/jpeg');
  const [analyzing, setAnalyzing] = useState(false);
  const [result, setResult] = useState<InspectionResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    setResult(null);
    try {
      const compressed = await compressImageToDataUrl(file);
      setPreviewUrl(compressed.dataUrl);
      setBase64Data(compressed.base64);
      setMimeType(compressed.mimeType);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to read image.');
    }
  };

  const handleLoadSample = async (sample: { label: string; url: string }) => {
    setError(null);
    setResult(null);
    setFoodTitle(sample.label);
    setPreviewUrl(sample.url);
    try {
      const resp = await fetch(sample.url);
      const blob = await resp.blob();
      const file = new File([blob], 'sample.jpg', { type: blob.type || 'image/jpeg' });
      const compressed = await compressImageToDataUrl(file);
      setBase64Data(compressed.base64);
      setMimeType(compressed.mimeType);
    } catch {
      setError('Could not load sample image into analyzer.');
    }
  };

  const handleAnalyze = async () => {
    if (!base64Data) {
      setError('Select a food photo or choose a Karachi sample photo first.');
      return;
    }
    setAnalyzing(true);
    setError(null);
    try {
      const resp = await fetch('/api/ai/analyze-food', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          imageBase64: base64Data,
          mimeType,
          foodTitle,
        }),
      });
      const data = await resp.json();
      if (!resp.ok) {
        throw new Error(data.error || 'AI analysis failed.');
      }
      setResult(data as InspectionResult);
      if (currentUser) {
        await saveAiVerificationLog(currentUser.uid, {
          donationTitle: foodTitle || 'Ad-hoc inspection',
          predictedCategory: data.predictedCategory,
          spoilageIndicators: data.spoilageIndicators,
          advisoryStatus: data.advisoryStatus,
          confidence: data.confidence,
          disclaimer: data.safetyDisclaimer,
        });
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to complete AI analysis.');
    } finally {
      setAnalyzing(false);
    }
  };

  return (
    <div className="space-y-8">
      <div>
        <h2 className="text-2xl font-bold text-[#263238]">AI Food Image Inspection</h2>
        <p className="text-sm text-[#546E7A] mt-1">
          Visual category classification and visible spoilage indicator screening powered by Gemini multimodal vision.
        </p>
      </div>

      {/* Mandatory Food Safety Disclaimer */}
      <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 flex items-start gap-3 text-xs text-amber-950">
        <AlertTriangle className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" />
        <div className="space-y-1">
          <div className="font-semibold">Advisory Food Safety Notice</div>
          <p className="leading-relaxed">
            Visual AI analysis cannot detect bacteria, internal temperature history, or chemical contamination. Predictions are advisory only and never certify food as safe to eat; physical donor &amp; NGO inspection remains mandatory.
          </p>
        </div>
      </div>

      <div className="grid lg:grid-cols-12 gap-6">
        <div className="lg:col-span-6 bg-white border border-[#E2E8E2] rounded-xl p-6 space-y-5">
          <div className="space-y-2">
            <label className="block text-xs font-medium text-[#546E7A]">
              Optional Food Title / Context
            </label>
            <input
              type="text"
              placeholder="e.g., Chicken Biryani Trays from Saddar"
              value={foodTitle}
              onChange={(e) => setFoodTitle(e.target.value)}
              maxLength={140}
              className="w-full px-3 py-2 border border-[#E2E8E2] rounded-lg text-sm focus:outline-none focus:border-[#1B5E20]"
            />
          </div>

          <div className="space-y-2">
            <div className="text-xs font-medium text-[#546E7A]">Upload Photo or Test Karachi Sample</div>
            <div className="flex flex-wrap gap-2">
              <label className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-[#F5F8F5] border border-[#E2E8E2] text-xs font-medium text-[#263238] hover:bg-[#EEF3EE] cursor-pointer">
                <Camera className="w-4 h-4 text-[#1B5E20]" />
                Choose Image
                <input type="file" accept="image/*" onChange={handleFileChange} className="hidden" />
              </label>
              {SAMPLE_TEST_PHOTOS.map((s) => (
                <button
                  key={s.label}
                  type="button"
                  onClick={() => handleLoadSample(s)}
                  className="px-3 py-2 rounded-lg border border-[#E2E8E2] text-xs text-[#546E7A] hover:text-[#263238] hover:bg-[#F5F8F5]"
                >
                  {s.label}
                </button>
              ))}
            </div>
          </div>

          <div className="h-56 rounded-xl border border-[#E2E8E2] bg-[#F5F8F5] overflow-hidden flex items-center justify-center">
            {previewUrl ? (
              <img src={previewUrl} alt="Food inspection preview" className="w-full h-full object-cover" />
            ) : (
              <div className="text-xs text-[#546E7A]">Select a photo to preview and inspect</div>
            )}
          </div>

          {error && (
            <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800">
              {error}
            </div>
          )}

          <button
            type="button"
            disabled={analyzing || !base64Data}
            onClick={handleAnalyze}
            className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg bg-[#1B5E20] text-white text-sm font-semibold hover:bg-[#154A19] disabled:opacity-60 transition-colors"
          >
            <Sparkles className="w-4 h-4" />
            {analyzing ? 'Analyzing Image...' : 'Run Visual Food Inspection'}
          </button>
        </div>

        {/* Result Panel */}
        <div className="lg:col-span-6 bg-white border border-[#E2E8E2] rounded-xl p-6 space-y-5">
          <h3 className="text-base font-semibold text-[#263238] border-b border-[#E2E8E2] pb-3">
            Advisory Classification Output
          </h3>

          {!result ? (
            <div className="py-12 text-center text-sm text-[#546E7A]">
              Run an inspection on a food photo to view predicted category, visible observations, confidence score, and Karachi storage advice.
            </div>
          ) : (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-4 pb-4 border-b border-[#E2E8E2]">
                <div>
                  <div className="text-xs text-[#546E7A]">Predicted Category</div>
                  <div className="text-base font-semibold text-[#263238] mt-0.5">
                    {result.predictedCategory}
                  </div>
                </div>
                <div>
                  <div className="text-xs text-[#546E7A]">Model Confidence</div>
                  <div className="text-base font-bold font-mono tabular-nums text-[#1B5E20] mt-0.5">
                    {result.confidence}%
                  </div>
                </div>
              </div>

              <div>
                <div className="text-xs font-medium text-[#546E7A]">Advisory Status</div>
                <div className="text-sm font-semibold text-[#263238] mt-1 flex items-center gap-1.5">
                  <ShieldCheck className="w-4 h-4 text-[#1B5E20]" />
                  {result.advisoryStatus}
                </div>
              </div>

              <div>
                <div className="text-xs font-medium text-[#546E7A]">Visible Observations</div>
                <p className="text-sm text-[#263238] mt-1 leading-relaxed">
                  {result.spoilageIndicators}
                </p>
              </div>

              <div>
                <div className="text-xs font-medium text-[#546E7A]">Karachi Handling Guidance</div>
                <p className="text-sm text-[#546E7A] mt-1 leading-relaxed">{result.storageAdvice}</p>
              </div>

              <div className="p-3 rounded-lg bg-[#F5F8F5] border border-[#E2E8E2] text-xs text-[#546E7A]">
                {result.safetyDisclaimer}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Inspection History */}
      {logs.length > 0 && (
        <section className="bg-white border border-[#E2E8E2] rounded-xl overflow-hidden">
          <div className="px-6 py-4 border-b border-[#E2E8E2]">
            <h3 className="text-base font-semibold text-[#263238]">Saved Verification History</h3>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-[#F5F8F5] text-xs text-[#546E7A] border-b border-[#E2E8E2]">
                <tr>
                  <th className="py-3 px-4 font-medium">Item</th>
                  <th className="py-3 px-4 font-medium">Predicted Category</th>
                  <th className="py-3 px-4 font-medium">Advisory Status</th>
                  <th className="py-3 px-4 font-medium text-right">Confidence</th>
                  <th className="py-3 px-4 font-medium">Review</th>
                  <th className="py-3 px-4 font-medium">Time</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8E2]">
                {logs.map((log) => (
                  <tr key={log.verificationId}>
                    <td className="py-3 px-4 font-medium text-[#263238]">
                      {log.donationTitle || 'Inspection'}
                    </td>
                    <td className="py-3 px-4 text-[#546E7A]">{log.predictedCategory}</td>
                    <td className="py-3 px-4 text-xs text-[#263238]">{log.advisoryStatus}</td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums">{log.confidence}%</td>
                    <td className="py-3 px-4 text-xs text-[#546E7A]">{log.reviewStatus}</td>
                    <td className="py-3 px-4 text-xs text-[#546E7A]">{formatShortDate(log.createdAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
}
