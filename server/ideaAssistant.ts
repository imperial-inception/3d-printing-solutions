import fs from 'node:fs';
import path from 'node:path';
import { GoogleGenAI } from '@google/genai';
import {
  MATERIALS,
  STUDIO_CONFIG,
  type CadBrief,
  type ChatTurn,
} from '../shared/studioConfig.js';
import { createEmptyBrief, runGuidedIntakeTurn } from '../shared/guidedEngine.js';
import { UPLOADS_DIR } from './store.js';

export { createEmptyBrief };

const GEMINI_MODEL = 'gemini-helium';

export function getAiMode(): 'gemini' | 'guided' {
  const key = (process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY || '').trim();
  return key.length > 10 ? 'gemini' : 'guided';
}

const BRIEF_JSON_SCHEMA = {
  type: 'object',
  required: ['reply', 'brief'],
  properties: {
    reply: {
      type: 'string',
      description:
        'Friendly, concise response to the customer in 2-4 short sentences (or compact bullets). Ask at most 2 focused follow-up questions at a time.',
    },
    brief: {
      type: 'object',
      required: [
        'title',
        'category',
        'summary',
        'useCase',
        'dimensionsMm',
        'fitsP2S',
        'environment',
        'recommendedMaterialId',
        'recommendedMaterialReason',
        'colorPreference',
        'twoToneLayerSwap',
        'quantity',
        'deadline',
        'budgetHint',
        'cadComplexity',
        'estimatedCadFeeRangeInr',
        'estimatedPrintRangeInr',
        'printabilityNotes',
        'missingQuestions',
        'completionPercent',
        'readyToSubmit',
      ],
      properties: {
        title: { type: 'string' },
        category: { type: 'string' },
        summary: { type: 'string' },
        useCase: { type: 'string' },
        dimensionsMm: { type: 'string' },
        fitsP2S: { type: 'boolean' },
        environment: { type: 'string' },
        recommendedMaterialId: {
          type: 'string',
          enum: MATERIALS.map((m) => m.id),
        },
        recommendedMaterialReason: { type: 'string' },
        colorPreference: { type: 'string' },
        twoToneLayerSwap: { type: 'boolean' },
        quantity: { type: 'integer' },
        deadline: { type: 'string' },
        budgetHint: { type: 'string' },
        cadComplexity: { type: 'string', enum: ['simple', 'medium', 'complex'] },
        estimatedCadFeeRangeInr: { type: 'string' },
        estimatedPrintRangeInr: { type: 'string' },
        printabilityNotes: { type: 'string' },
        missingQuestions: { type: 'array', items: { type: 'string' } },
        completionPercent: { type: 'integer' },
        readyToSubmit: { type: 'boolean' },
      },
    },
  },
};

function buildSystemInstruction(currentBrief: CadBrief): string {
  const matSummary = MATERIALS.map(
    (m) => `- ${m.id} (${m.name}, ₹${m.pricePerGramInr}/g, up to ${m.heatResistanceC}°C, outdoor=${m.outdoorSafe}): ${m.bestFor}`
  ).join('\n');

  return `You are the friendly AI Prototyping & CAD Intake Assistant for "${STUDIO_CONFIG.brandName}" (Pan-India Shipping • Studio in Bengaluru).
We print on a single-color enclosed Bambu Lab P2S (256 × 256 × 256 mm build volume, hardened steel 0.4mm nozzle, supports PLA, PLA+, PETG, ABS, ASA, TPU, PETG-CF, PA-CF, plus manual pause-at-layer 2-tone raised text/logos).

Your job:
1. Capture every detail our human designer needs to model and 3D-print the customer's idea in plain, friendly everyday English (NEVER mention printer model names or technical jargon unless the customer asks).
2. Keep replies warm, practical, Indian-market friendly (use ₹ INR; mention we ship tracked anywhere in India with free courier over ₹1,500, plus same-day Bengaluru pickup/Porter), and concise. Ask at most 1–2 easy questions per turn.
3. If the customer uploads a photo or sketch, carefully inspect it and acknowledge what you see (mounting holes, broken tabs, geometry, scale hints).
4. Recommend the best P2S material from this exact list:
${matSummary}
5. Check Bambu P2S build volume (256 × 256 × 256 mm). If any dimension exceeds 256 mm, set fitsP2S=false and explain in printabilityNotes that we can split it into interlocking pieces.
6. Single-color awareness: If they ask for raised text, logos, QR codes, or nameplates in 2 colors, set twoToneLayerSwap=true and note we do crisp pause-at-layer 2-tone swaps (+₹80). If they ask for full multi-color figurines, politely explain we print single-color precision parts (paintable matte white/grey PLA works great).
7. Estimate realistic Bengaluru pricing:
   - CAD fee: simple ₹300–₹600, medium ₹600–₹1,200, complex ₹1,200–₹2,500.
   - Print range: minimum ₹200, scaled by rough size and material.
8. Update completionPercent (0-100). Mark readyToSubmit=true once we know: what it is, approximate dimensions (or photo), use/environment, and quantity.

Current captured brief so far (merge & improve — do NOT lose previously captured details):
${JSON.stringify(currentBrief)}`;
}

function guessMimeType(filePath: string): string {
  const ext = path.extname(filePath).toLowerCase();
  if (ext === '.png') return 'image/png';
  if (ext === '.webp') return 'image/webp';
  return 'image/jpeg';
}

// Uses shared runGuidedIntakeTurn from ../shared/guidedEngine.ts

export async function processIdeaChatTurn(params: {
  message: string;
  imageUrl?: string;
  currentBrief?: CadBrief;
  history: ChatTurn[];
  previousInteractionId?: string;
}): Promise<{
  reply: string;
  brief: CadBrief;
  interactionId?: string;
  aiMode: 'gemini' | 'guided';
}> {
  const baseBrief = params.currentBrief || createEmptyBrief();
  const aiMode = getAiMode();

  if (aiMode === 'guided') {
    const result = runGuidedIntakeTurn(
      params.message,
      baseBrief,
      Boolean(params.imageUrl),
      params.history.length
    );
    return { ...result, aiMode: 'guided' };
  }

  try {
    const apiKey = (process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY || '').trim();
    const ai = new GoogleGenAI({ apiKey });

    const inputParts: Array<
      | { type: 'text'; text: string }
      | { type: 'image'; data: string; mime_type: string }
    > = [];

    // Include concise history when starting fresh (or if previousInteractionId is unavailable)
    const contextPrefix =
      !params.previousInteractionId && params.history.length > 0
        ? `Previous conversation:\n${params.history
            .slice(-6)
            .map((h) => `${h.role === 'user' ? 'Customer' : 'Assistant'}: ${h.text}`)
            .join('\n')}\n\nLatest customer message: `
        : '';

    inputParts.push({
      type: 'text',
      text: `${contextPrefix}${params.message || 'Please inspect this attached image for my custom 3D print idea.'}`,
    });

    if (params.imageUrl) {
      const safeName = path.basename(params.imageUrl);
      const fullPath = path.join(UPLOADS_DIR, safeName);
      if (fs.existsSync(fullPath)) {
        const base64 = fs.readFileSync(fullPath).toString('base64');
        inputParts.push({
          type: 'image',
          data: base64,
          mime_type: guessMimeType(fullPath),
        });
      }
    }

    const systemInstruction = buildSystemInstruction(baseBrief);

    let interaction;
    try {
      interaction = await ai.interactions.create({
        model: GEMINI_MODEL,
        input: inputParts,
        system_instruction: systemInstruction,
        ...(params.previousInteractionId
          ? { previous_interaction_id: params.previousInteractionId }
          : {}),
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: BRIEF_JSON_SCHEMA,
        },
      });
    } catch {
      // Retry once without previous_interaction_id in case the stored server interaction expired
      interaction = await ai.interactions.create({
        model: GEMINI_MODEL,
        input: inputParts,
        system_instruction: systemInstruction,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: BRIEF_JSON_SCHEMA,
        },
      });
    }

    const rawText = interaction.output_text || '';
    const parsed = JSON.parse(rawText) as { reply?: string; brief?: Partial<CadBrief> };

    if (parsed.reply && parsed.brief) {
      return {
        reply: parsed.reply,
        brief: { ...baseBrief, ...parsed.brief },
        interactionId: interaction.id,
        aiMode: 'gemini',
      };
    }
  } catch (err) {
    console.warn('[IdeaAssistant] Gemini API call fell back to Guided Mode:', err);
  }

  // Graceful fallback so customer chat never fails
  const fallback = runGuidedIntakeTurn(
    params.message,
    baseBrief,
    Boolean(params.imageUrl),
    params.history.length
  );
  return { ...fallback, aiMode: 'guided' };
}
