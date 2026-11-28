import React, { useState } from 'react';
import { AlertCircle, Camera, CheckCircle2, Loader2, ShieldAlert, Upload } from 'lucide-react';
import {
  AiVerificationLog,
  GENERATED_FOOD_IMAGES,
  UserPublicProfile,
} from '../types/zerowaste';
import { saveAiVerificationLog } from '../services/firestoreService';
import { compressImageToDataUrl, formatDateTime } from '../utils/helpers';

export interface AiAnalysisResult {
  predictedCategory: string;
  visualObservations: string;
  spoilageIndicators: string[];
  imageQuality: string;
  confidence: number;
  reviewStatus:
    | 'Clear Visual Check (Advisory Only)'
    | 'Manual Inspection Recommended'
    | 'Image Quality Insufficient';
  safetyDisclaimer: string;
}

interface AiFoodAnalyzerProps {
  currentUser: UserPublicProfile;
  logs: AiVerificationLog[];
  foodNameHint?: string;
  donationId?: string;
  onAnalysisComplete?: (result: AiAnalysisResult, imageDataUrl: string) => void;
}

export function AiFoodAnalyzer({
  currentUser,
  logs,
  foodNameHint: initialHint = '',
  donationId,
  onAnalysisComplete,
}: AiFoodAnalyzerProps) {
  const [hint, setHint] = useState(initialHint);
  const [imagePreview, setImagePreview] = useState<string>('');
  const [mimeType, setMimeType] = useState<string>('image/jpeg');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState<AiAnalysisResult | null>(null);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError('');
    try {
      const compressed = await compressImageToDataUrl(file, 720, 0.78);
      setImagePreview(compressed);
      setMimeType('image/jpeg');
      setResult(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to process image.');
    }
  };

  const handleLoadSampleAsset = async (url: string, label: string) => {
    setError('');
    try {
      const resp = await fetch(url);
      const blob = await resp.blob();
      const file = new File([blob], 'sample.jpg', { type: blob.type || 'image/jpeg' });
      const compressed = await compressImageToDataUrl(file, 720, 0.78);
      setImagePreview(compressed);
      setMimeType('image/jpeg');
      setHint(label);
      setResult(null);
    } catch {
      setError('Unable to load sample image for analysis.');
    }
  };

  const runAnalysis = async () => {
    if (!imagePreview) {
      setError('Please upload or select a food photograph first.');
      return;
    }
    setLoading(true);
    setError('');
    try {
      const resp = await fetch('/api/ai/analyze-food', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          imageBase64: imagePreview,
          mimeType,
          foodNameHint: hint,
        }),
      });
      const data = await resp.json();
      if (!resp.ok) {
        throw new Error(data.error || 'AI food inspection request failed.');
      }

      const parsed = data as AiAnalysisResult;
      setResult(parsed);

      await saveAiVerificationLog({
        donationId,
        userId: currentUser.uid,
        foodNameHint: hint.slice(0, 120),
        predictedCategory: parsed.predictedCategory,
        spoilageIndicators: parsed.spoilageIndicators || ['None visibly detected'],
        visualObservations: parsed.visualObservations,
        confidence: Number(parsed.confidence) || 0,
        reviewStatus: parsed.reviewStatus,
      });

      onAnalysisComplete?.(parsed, imagePreview);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'AI analysis failed.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="bg-white border border-[#DCE5DC] rounded-xl p-6">
        <div className="flex flex-wrap items-start justify-between gap-4 pb-5 border-b border-[#DCE5DC]">
          <div>
            <h2 className="text-lg font-semibold text-[#263238]">
              AI Visual Food Inspection (Advisory Module)
            </h2>
            <p className="text-sm text-[#546E7A] mt-1 max-w-2xl">
              Upload a surplus food photograph for automated category classification and visible spoilage indicator screening before listing.
            </p>
          </div>
          <div className="flex items-center gap-2 text-xs text-amber-800 bg-amber-50 border border-amber-200 px-3 py-1.5 rounded-lg">
            <ShieldAlert className="w-4 h-4 shrink-0" />
            <span>Advisory Only — Physical Safety Check Mandatory</span>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 pt-6">
          <div className="space-y-4">
            <label className="block">
              <span className="text-xs font-medium text-[#263238]">
                Food Description Hint (Optional)
              </span>
              <input
                type="text"
                value={hint}
                onChange={(e) => setHint(e.target.value)}
                placeholder="e.g., Freshly cooked saffron chicken biryani trays"
                className="mt-1.5 w-full px-3.5 py-2 text-sm border border-[#DCE5DC] rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-[#1B5E20]"
              />
            </label>

            <div className="border border-dashed border-[#B9C8B9] rounded-xl p-5 bg-[#F5F8F5] text-center">
              {imagePreview ? (
                <div className="space-y-3">
                  <img
                    src={imagePreview}
                    alt="Food upload preview"
                    className="w-full h-52 object-cover rounded-lg border border-[#DCE5DC]"
                  />
                  <label className="inline-flex items-center gap-2 text-xs font-medium text-[#1B5E20] cursor-pointer hover:underline">
                    <Upload className="w-3.5 h-3.5" />
                    Choose Different Photo
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      onChange={handleFileChange}
                      className="hidden"
                    />
                  </label>
                </div>
              ) : (
                <label className="block cursor-pointer py-6">
                  <Camera className="w-8 h-8 text-[#1B5E20] mx-auto mb-2" />
                  <p className="text-sm font-medium text-[#263238]">
                    Upload Food Image for Visual Screening
                  </p>
                  <p className="text-xs text-[#546E7A] mt-1">
                    JPEG, PNG, or WebP · Automatically compressed for fast inspection
                  </p>
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    onChange={handleFileChange}
                    className="hidden"
                  />
                </label>
              )}
            </div>

            <div className="space-y-2">
              <p className="text-xs text-[#546E7A]">Or load a sample kitchen photograph:</p>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() =>
                    handleLoadSampleAsset(
                      GENERATED_FOOD_IMAGES['Catering Surplus'],
                      'Catering Biryani Trays'
                    )
                  }
                  className="px-3 py-1.5 text-xs rounded-lg border border-[#DCE5DC] bg-white hover:bg-[#F5F8F5] transition-colors"
                >
                  Catering Trays
                </button>
                <button
                  type="button"
                  onClick={() =>
                    handleLoadSampleAsset(
                      GENERATED_FOOD_IMAGES['Bakery & Bread'],
                      'Artisan Bakery Loaves'
                    )
                  }
                  className="px-3 py-1.5 text-xs rounded-lg border border-[#DCE5DC] bg-white hover:bg-[#F5F8F5] transition-colors"
                >
                  Bakery Crates
                </button>
                <button
                  type="button"
                  onClick={() =>
                    handleLoadSampleAsset(
                      GENERATED_FOOD_IMAGES['Fresh Produce'],
                      'Fresh Tomatoes & Spinach'
                    )
                  }
                  className="px-3 py-1.5 text-xs rounded-lg border border-[#DCE5DC] bg-white hover:bg-[#F5F8F5] transition-colors"
                >
                  Fresh Produce
                </button>
              </div>
            </div>

            {error && (
              <div className="flex items-start gap-2 p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            )}

            <button
              type="button"
              onClick={runAnalysis}
              disabled={loading || !imagePreview}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-[#1B5E20] text-white text-sm font-medium hover:bg-[#226B27] disabled:opacity-50 transition-colors"
            >
              {loading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Running Visual Screening...
                </>
              ) : (
                'Analyze Food Image'
              )}
            </button>
          </div>

          <div className="border border-[#DCE5DC] rounded-xl p-5 bg-[#F5F8F5] flex flex-col justify-between">
            {result ? (
              <div className="space-y-4">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-xs text-[#546E7A]">Predicted Category</p>
                    <h3 className="text-xl font-semibold text-[#263238]">
                      {result.predictedCategory}
                    </h3>
                  </div>
                  <div className="text-right">
                    <p className="text-xs text-[#546E7A]">Model Confidence</p>
                    <p className="text-lg font-mono font-semibold tabular-nums text-[#1B5E20]">
                      {Math.round(result.confidence)}%
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2 text-xs font-medium text-[#263238] bg-white border border-[#DCE5DC] rounded-lg px-3 py-2">
                  <CheckCircle2
                    className={`w-4 h-4 shrink-0 ${
                      result.reviewStatus === 'Clear Visual Check (Advisory Only)'
                        ? 'text-[#1B5E20]'
                        : 'text-amber-600'
                    }`}
                  />
                  <span>
                    {result.reviewStatus} · Image Quality: {result.imageQuality}
                  </span>
                </div>

                <div>
                  <p className="text-xs font-medium text-[#263238] mb-1">
                    Visual Observations
                  </p>
                  <p className="text-sm text-[#546E7A] leading-relaxed">
                    {result.visualObservations}
                  </p>
                </div>

                <div>
                  <p className="text-xs font-medium text-[#263238] mb-1">
                    Visible Spoilage / Packaging Indicators
                  </p>
                  <ul className="space-y-1 text-xs text-[#546E7A]">
                    {result.spoilageIndicators.map((item, idx) => (
                      <li key={idx}>• {item}</li>
                    ))}
                  </ul>
                </div>

                <div className="p-3 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-900 leading-relaxed">
                  {result.safetyDisclaimer}
                </div>
              </div>
            ) : (
              <div className="my-auto text-center py-10 px-4">
                <p className="text-sm font-medium text-[#263238]">
                  No Visual Screening Output Yet
                </p>
                <p className="text-xs text-[#546E7A] mt-1.5 max-w-sm mx-auto leading-relaxed">
                  Select a food photograph and run the visual screening tool to classify the food category and flag any visible presentation or packaging concerns.
                </p>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Verification History */}
      <div className="bg-white border border-[#DCE5DC] rounded-xl p-6">
        <h3 className="text-base font-semibold text-[#263238] mb-4">
          Recent Visual Screening History
        </h3>
        {logs.length === 0 ? (
          <p className="text-sm text-[#546E7A]">
            No visual screenings recorded yet.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#DCE5DC] text-xs text-[#546E7A]">
                  <th className="py-2.5 pr-4 font-medium">Food Hint</th>
                  <th className="py-2.5 pr-4 font-medium">Predicted Category</th>
                  <th className="py-2.5 pr-4 font-medium">Advisory Result</th>
                  <th className="py-2.5 pr-4 font-medium text-right">Confidence</th>
                  <th className="py-2.5 font-medium text-right">Recorded</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#DCE5DC] text-sm">
                {logs.map((l) => (
                  <tr key={l.verificationId} className="hover:bg-[#F5F8F5]">
                    <td className="py-2.5 pr-4 font-medium text-[#263238]">
                      {l.foodNameHint || 'Uploaded Food Photo'}
                    </td>
                    <td className="py-2.5 pr-4 text-[#546E7A]">{l.predictedCategory}</td>
                    <td className="py-2.5 pr-4 text-[#263238]">{l.reviewStatus}</td>
                    <td className="py-2.5 pr-4 text-right font-mono tabular-nums text-[#1B5E20]">
                      {Math.round(l.confidence)}%
                    </td>
                    <td className="py-2.5 text-right text-xs text-[#546E7A] tabular-nums">
                      {formatDateTime(l.createdAt)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
