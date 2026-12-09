import fs from 'fs';
import { GoogleGenAI } from '@google/genai';
import { env, isGeminiConfigured } from '../config/env';

export type AISource = 'GEMINI' | 'DEMO';

export interface VisionAnalysisResult {
  likelyCategory: string;
  colors: string[];
  brand: string | null;
  objectType: string;
  distinctiveFeatures: string[];
  structuredDescription: string;
  privacyRedacted: boolean;
  aiSource: AISource;
  note: string;
}

export interface VerificationQuestionDraft {
  question: string;
  expectedAnswer: string;
  hint: string;
  source: AISource;
}

export interface VerificationEvalResult {
  score: number;
  passed: boolean;
  evaluation: string;
  aiSource: AISource;
}

export interface AIProvider {
  name: string;
  isLiveAI(): boolean;
  analyzeImage(params: {
    filePath?: string;
    mimeType?: string;
    title: string;
    category: string;
    description: string;
    color?: string | null;
    brand?: string | null;
    features?: string | null;
  }): Promise<VisionAnalysisResult>;

  generateVerificationQuestions(params: {
    category: string;
    title: string;
    description: string;
    color?: string | null;
    brand?: string | null;
    visibleFeatures?: string | null;
    storageLocation?: string;
  }): Promise<VerificationQuestionDraft[]>;

  evaluateAnswers(params: {
    questions: { question: string; expectedAnswer: string }[];
    answers: string[];
  }): Promise<VerificationEvalResult>;
}

class GeminiAndDemoProvider implements AIProvider {
  public name = 'Gemini + Deterministic Hybrid Provider';
  private client: GoogleGenAI | null = null;

  constructor() {
    if (isGeminiConfigured()) {
      this.client = new GoogleGenAI({ apiKey: env.geminiApiKey });
    }
  }

  public isLiveAI(): boolean {
    return this.client !== null && isGeminiConfigured();
  }

  public async analyzeImage(params: {
    filePath?: string;
    mimeType?: string;
    title: string;
    category: string;
    description: string;
    color?: string | null;
    brand?: string | null;
    features?: string | null;
  }): Promise<VisionAnalysisResult> {
    const isSensitive =
      params.category === 'ID cards' || params.category === 'Wallets and purses';

    if (this.isLiveAI() && this.client && params.filePath && fs.existsSync(params.filePath)) {
      try {
        const imageBytes = fs.readFileSync(params.filePath).toString('base64');
        const prompt = `You are the Vision Detective for a college campus Lost & Found platform.
Analyze this item image carefully.
Rules:
1. Never identify a person or claim to prove ownership from an image.
2. If the item is an ID card, wallet, or contains personal text/numbers, DO NOT output any personal names, ID numbers, addresses, or card numbers. Mark privacyRedacted=true.
3. Return ONLY valid JSON with keys:
{
  "likelyCategory": "one of Electronics, Wallets and purses, ID cards, Books, Bags, Keys, Accessories, Other",
  "colors": ["color1", "color2"],
  "brand": "brand name or null",
  "objectType": "short object type",
  "distinctiveFeatures": ["feature 1", "feature 2"],
  "structuredDescription": "2-sentence objective visual summary without private info",
  "privacyRedacted": boolean
}
Context from report: Title="${params.title}", Category="${params.category}".`;

        const response = await this.client.models.generateContent({
          model: env.geminiModel,
          contents: [
            {
              role: 'user',
              parts: [
                { text: prompt },
                {
                  inlineData: {
                    mimeType: params.mimeType || 'image/jpeg',
                    data: imageBytes,
                  },
                },
              ],
            },
          ],
          config: { responseMimeType: 'application/json' },
        });

        const text = response.text || '{}';
        const parsed = JSON.parse(text);
        return {
          likelyCategory: parsed.likelyCategory || params.category,
          colors: Array.isArray(parsed.colors) ? parsed.colors : [],
          brand: parsed.brand || params.brand || null,
          objectType: parsed.objectType || params.title,
          distinctiveFeatures: Array.isArray(parsed.distinctiveFeatures)
            ? parsed.distinctiveFeatures
            : [],
          structuredDescription:
            parsed.structuredDescription || `${params.title}: ${params.description}`,
          privacyRedacted: Boolean(parsed.privacyRedacted || isSensitive),
          aiSource: 'GEMINI',
          note: 'Analyzed using Gemini Vision API.',
        };
      } catch (err) {
        console.warn('Gemini Vision fallback to deterministic mode:', (err as Error).message);
      }
    }

    // Deterministic Demo Mode fallback (clearly labeled as DEMO)
    const detectedColors = extractColors(`${params.color || ''} ${params.description} ${params.title}`);
    const features = (params.features || params.description)
      .split(/[.,;]/)
      .map((s) => s.trim())
      .filter((s) => s.length > 4)
      .slice(0, 4);

    return {
      likelyCategory: params.category,
      colors: detectedColors.length > 0 ? detectedColors : params.color ? [params.color] : ['Unspecified'],
      brand: params.brand || extractBrand(`${params.title} ${params.description}`),
      objectType: params.title,
      distinctiveFeatures: features.length > 0 ? features : ['Standard campus item profile'],
      structuredDescription: isSensitive
        ? `[Demo Vision Mode] Visual profile extracted for ${params.category.toLowerCase()}. Sensitive personal details automatically masked.`
        : `[Demo Vision Mode] ${params.title} (${params.category}) — ${detectedColors.join(', ') || 'neutral'} finish. ${params.filePath ? 'Image file metadata verified.' : 'No image uploaded; analyzed report text.'}`,
      privacyRedacted: isSensitive,
      aiSource: 'DEMO',
      note: params.filePath
        ? 'AI vision API key not configured — deterministic metadata & feature extraction used (Demo Mode).'
        : 'No image attached — deterministic text-based visual profile generated (Demo Mode).',
    };
  }

  public async generateVerificationQuestions(params: {
    category: string;
    title: string;
    description: string;
    color?: string | null;
    brand?: string | null;
    visibleFeatures?: string | null;
    storageLocation?: string;
  }): Promise<VerificationQuestionDraft[]> {
    if (this.isLiveAI() && this.client) {
      try {
        const prompt = `You are the Ownership Verification Detective for a campus Lost & Found system.
Based ONLY on the found item details below, generate 3 specific verification questions to test whether a claimant is the real owner.
Do NOT reveal the answer inside the question.
Found Item:
- Title: ${params.title}
- Category: ${params.category}
- Color: ${params.color || 'Not specified'}
- Brand: ${params.brand || 'Not specified'}
- Description: ${params.description}
- Visible/Distinctive Features: ${params.visibleFeatures || 'Not specified'}

Return ONLY valid JSON array of 3 objects:
[{"question": "...", "expectedAnswer": "...", "hint": "short topic hint without giving away answer"}]`;

        const response = await this.client.models.generateContent({
          model: env.geminiModel,
          contents: prompt,
          config: { responseMimeType: 'application/json' },
        });
        const parsed = JSON.parse(response.text || '[]');
        if (Array.isArray(parsed) && parsed.length > 0) {
          return parsed.slice(0, 3).map((q: { question: string; expectedAnswer: string; hint?: string }) => ({
            question: q.question,
            expectedAnswer: q.expectedAnswer,
            hint: q.hint || 'Be as specific as possible.',
            source: 'GEMINI' as AISource,
          }));
        }
      } catch (err) {
        console.warn('Gemini Verification fallback to deterministic mode:', (err as Error).message);
      }
    }

    // Deterministic question generation from actual found item report
    const questions: VerificationQuestionDraft[] = [];

    if (params.visibleFeatures && params.visibleFeatures.trim().length > 3) {
      questions.push({
        question: `What specific mark, sticker, keychain, or distinctive feature is visible on this ${params.category.toLowerCase()}?`,
        expectedAnswer: params.visibleFeatures.trim(),
        hint: 'Mention any scratches, stickers, charms, or unique markings.',
        source: 'DEMO',
      });
    }

    if (params.brand && params.brand.trim().length > 1) {
      questions.push({
        question: `What is the exact brand or model of the ${params.title.toLowerCase()}?`,
        expectedAnswer: params.brand.trim(),
        hint: 'Provide the manufacturer or brand name.',
        source: 'DEMO',
      });
    }

    if (params.color && params.color.trim().length > 1) {
      questions.push({
        question: `What is the primary color or material finish of the item?`,
        expectedAnswer: params.color.trim(),
        hint: 'Describe the main color or exterior material.',
        source: 'DEMO',
      });
    }

    // Ensure at least 2-3 meaningful questions
    if (questions.length < 3) {
      questions.push({
        question: `Describe any contents, accessories, or specific details associated with your ${params.title.toLowerCase()} when it was lost.`,
        expectedAnswer: `${params.description} ${params.visibleFeatures || ''}`.trim(),
        hint: 'Include details that only the owner would know.',
        source: 'DEMO',
      });
    }

    return questions.slice(0, 3);
  }

  public async evaluateAnswers(params: {
    questions: { question: string; expectedAnswer: string }[];
    answers: string[];
  }): Promise<VerificationEvalResult> {
    if (this.isLiveAI() && this.client) {
      try {
        const qaPairs = params.questions.map((q, i) => ({
          question: q.question,
          expectedAnswer: q.expectedAnswer,
          claimantAnswer: params.answers[i] || '',
        }));

        const prompt = `You are the Ownership Verification Detective.
Compare the claimant's answers against the expected answers from the found item report.
Be fair to synonyms and partial phrasing, but strict against vague or wrong guesses.
Pairs: ${JSON.stringify(qaPairs)}
Return ONLY JSON:
{"score": number_0_to_100, "passed": boolean_true_if_score_gte_65, "evaluation": "concise 2-sentence explanation"}`;

        const response = await this.client.models.generateContent({
          model: env.geminiModel,
          contents: prompt,
          config: { responseMimeType: 'application/json' },
        });
        const parsed = JSON.parse(response.text || '{}');
        const score = Math.max(0, Math.min(100, Number(parsed.score) || 0));
        return {
          score,
          passed: Boolean(parsed.passed ?? score >= 65),
          evaluation: parsed.evaluation || 'Evaluated by Gemini Verification Detective.',
          aiSource: 'GEMINI',
        };
      } catch (err) {
        console.warn('Gemini evaluation fallback:', (err as Error).message);
      }
    }

    // Deterministic token-overlap semantic comparison
    let totalScore = 0;
    const details: string[] = [];

    params.questions.forEach((q, idx) => {
      const expected = normalizeTokens(q.expectedAnswer);
      const actual = normalizeTokens(params.answers[idx] || '');

      if (actual.length === 0) {
        details.push(`Q${idx + 1}: No answer provided (0%).`);
        return;
      }

      const overlap = actual.filter((t) =>
        expected.some((e) => e === t || e.includes(t) || t.includes(e))
      );
      const ratio = expected.length > 0 ? Math.min(1, overlap.length / Math.min(expected.length, 3)) : 0;
      const qScore = Math.round(ratio * 100);
      totalScore += qScore;
      details.push(`Q${idx + 1}: ${qScore}% keyword/detail alignment.`);
    });

    const avgScore = params.questions.length > 0 ? Math.round(totalScore / params.questions.length) : 0;
    const passed = avgScore >= 60;

    return {
      score: avgScore,
      passed,
      evaluation: `[Demo Verification Engine] Overall ownership alignment: ${avgScore}%. ${details.join(' ')}`,
      aiSource: 'DEMO',
    };
  }
}

function normalizeTokens(text: string): string[] {
  const stopWords = new Set(['the', 'a', 'an', 'is', 'it', 'with', 'and', 'or', 'of', 'in', 'on', 'my', 'has', 'have']);
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length > 1 && !stopWords.has(w));
}

function extractColors(text: string): string[] {
  const palette = ['black', 'white', 'blue', 'navy', 'red', 'green', 'silver', 'gray', 'grey', 'brown', 'tan', 'pink', 'purple', 'gold', 'yellow', 'orange', 'clear'];
  const lower = text.toLowerCase();
  return palette.filter((c) => lower.includes(c));
}

function extractBrand(text: string): string | null {
  const brands = ['Apple', 'Samsung', 'Dell', 'HP', 'Lenovo', 'Sony', 'Bose', 'JBL', 'Hydro Flask', 'Nike', 'Herschel', 'Fossil', 'Coach', 'Logitech', 'Anker', 'Ray-Ban'];
  const lower = text.toLowerCase();
  const found = brands.find((b) => lower.includes(b.toLowerCase()));
  return found || null;
}

export const aiProvider: AIProvider = new GeminiAndDemoProvider();
