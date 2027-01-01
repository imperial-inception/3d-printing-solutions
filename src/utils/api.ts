import {
  DELIVERY_OPTIONS,
  FILAMENT_COLORS,
  MATERIALS,
  STUDIO_CONFIG,
  type CadBrief,
  type ChatTurn,
  type DeliveryOption,
  type FileOrderRecord,
  type IdeaBriefRecord,
  type OrderStatus,
  type StudioSubmission,
} from '../../shared/studioConfig';
import { runGuidedIntakeTurn } from '../../shared/guidedEngine';

export interface PublicStudioConfig {
  studio: typeof STUDIO_CONFIG;
  whatsappDigits: string;
  upiId: string;
  aiMode: 'gemini' | 'guided';
  telegramEnabled: boolean;
  staticMode?: boolean;
}

const LOCAL_STORE_KEY = '3dp_solutions_local_submissions_v1';

function readLocalSubmissions(): StudioSubmission[] {
  try {
    const raw = localStorage.getItem(LOCAL_STORE_KEY);
    return raw ? (JSON.parse(raw) as StudioSubmission[]) : [];
  } catch {
    return [];
  }
}

function writeLocalSubmissions(items: StudioSubmission[]) {
  try {
    localStorage.setItem(LOCAL_STORE_KEY, JSON.stringify(items));
  } catch {
    // Ignore storage quota issues
  }
}

function buildLocalWhatsAppUrl(message: string): string {
  const digits = STUDIO_CONFIG.contact.defaultWhatsappDigits.replace(/\D/g, '');
  return `https://wa.me/${digits}?text=${encodeURIComponent(message)}`;
}

const IS_STATIC_HOST =
  typeof window !== 'undefined' &&
  (window.location.hostname.endsWith('.github.io') ||
    window.location.hostname.endsWith('.vercel.app'));

async function tryJsonFetch<T>(url: string, init?: RequestInit): Promise<T | null> {
  if (IS_STATIC_HOST) return null;
  try {
    const res = await fetch(url, init);
    const contentType = res.headers.get('content-type') || '';
    if (!contentType.includes('application/json')) return null;
    const data = (await res.json()) as T & { error?: string };
    if (!res.ok) {
      throw new Error(data.error || `HTTP ${res.status}`);
    }
    return data;
  } catch (err) {
    if (err instanceof TypeError) return null; // Network/static-host offline
    throw err;
  }
}

export async function fetchPublicConfig(): Promise<PublicStudioConfig> {
  try {
    const data = await tryJsonFetch<PublicStudioConfig>('/api/config');
    if (data) return data;
  } catch {
    // Fall through to static config
  }
  return {
    studio: STUDIO_CONFIG,
    whatsappDigits: STUDIO_CONFIG.contact.defaultWhatsappDigits,
    upiId: STUDIO_CONFIG.contact.defaultUpiId,
    aiMode: 'guided',
    telegramEnabled: false,
    staticMode: true,
  };
}

export async function submitFileOrder(formData: FormData): Promise<{
  order: FileOrderRecord;
  whatsappUrl: string;
}> {
  const data = await tryJsonFetch<{ order: FileOrderRecord; whatsappUrl: string }>('/api/orders', {
    method: 'POST',
    body: formData,
  });
  if (data?.order) return data;

  // Static GitHub Pages fallback: save locally + generate instant WhatsApp order summary
  const file = formData.get('file') as File | null;
  const materialId = String(formData.get('materialId') || 'pla');
  const colorId = String(formData.get('colorId') || 'matte_black');
  const deliveryId = String(formData.get('deliveryId') || 'pickup') as DeliveryOption['id'];
  const quantity = Math.max(1, Number(formData.get('quantity') || 1));
  const infillPercent = Number(formData.get('infillPercent') || 25);
  const twoToneLayerSwap = formData.get('twoToneLayerSwap') === 'true';
  const estimatedTotalInr = Number(formData.get('estimatedTotalInr') || 200);
  const customerName = String(formData.get('customerName') || '');
  const customerPhone = String(formData.get('customerPhone') || '');

  const existing = readLocalSubmissions();
  const id = `3DP-${new Date().getFullYear()}-${String(existing.length + 1).padStart(3, '0')}`;
  let dimensionsMm: { x: number; y: number; z: number } | undefined;
  const dimRaw = formData.get('dimensionsMm');
  if (typeof dimRaw === 'string') {
    try {
      dimensionsMm = JSON.parse(dimRaw) as { x: number; y: number; z: number };
    } catch {
      dimensionsMm = undefined;
    }
  }

  const order: FileOrderRecord = {
    id,
    kind: 'file_order',
    createdAt: new Date().toISOString(),
    status: 'new',
    customerName,
    customerPhone,
    customerEmail: String(formData.get('customerEmail') || '') || undefined,
    customerOrg: String(formData.get('customerOrg') || '') || undefined,
    fileName: file?.name || 'model.stl',
    storedFileName: '',
    fileSizeBytes: file?.size || 0,
    dimensionsMm,
    volumeCm3: formData.get('volumeCm3') ? Number(formData.get('volumeCm3')) : undefined,
    fitsP2S: formData.get('fitsP2S') !== 'false',
    materialId,
    colorId,
    layerHeightId: String(formData.get('layerHeightId') || 'standard'),
    infillPercent,
    twoToneLayerSwap,
    quantity,
    deliveryId,
    deliveryAddress: String(formData.get('deliveryAddress') || '') || undefined,
    notes: String(formData.get('notes') || '') || undefined,
    estimatedWeightGrams: formData.get('estimatedWeightGrams')
      ? Number(formData.get('estimatedWeightGrams'))
      : undefined,
    estimatedHours: formData.get('estimatedHours')
      ? Number(formData.get('estimatedHours'))
      : undefined,
    estimatedTotalInr,
  };

  writeLocalSubmissions([order, ...existing]);

  const matName = MATERIALS.find((m) => m.id === materialId)?.name || materialId;
  const colorName = FILAMENT_COLORS.find((c) => c.id === colorId)?.name || colorId;
  const deliveryName = DELIVERY_OPTIONS.find((d) => d.id === deliveryId)?.label || deliveryId;
  const waMsg = [
    `Hi ${STUDIO_CONFIG.brandName}! I'd like to print a 3D file:`,
    `• Order ID: ${order.id}`,
    `• File: ${order.fileName} (attaching file in chat)`,
    dimensionsMm
      ? `• Size: ${dimensionsMm.x} × ${dimensionsMm.y} × ${dimensionsMm.z} mm`
      : '',
    `• Material: ${matName} (${colorName})${twoToneLayerSwap ? ' + 2-Tone Layer Swap' : ''}`,
    `• Qty: ${quantity} | Infill: ${infillPercent}%`,
    `• Est. Quote: ₹${estimatedTotalInr}`,
    `• Delivery: ${deliveryName}`,
    `• Name: ${customerName} (${customerPhone})`,
    order.notes ? `• Notes: ${order.notes}` : '',
  ]
    .filter(Boolean)
    .join('\n');

  return { order, whatsappUrl: buildLocalWhatsAppUrl(waMsg) };
}

export async function uploadChatImage(file: File): Promise<{
  filename: string;
  originalName: string;
  imageUrl: string;
}> {
  const fd = new FormData();
  fd.append('image', file);
  const data = await tryJsonFetch<{
    filename: string;
    originalName: string;
    imageUrl: string;
  }>('/api/chat/upload-image', { method: 'POST', body: fd });
  if (data?.imageUrl) return data;

  // Static mode fallback: browser data URL preview
  const imageUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('Could not read image'));
    reader.readAsDataURL(file);
  });
  return { filename: file.name, originalName: file.name, imageUrl };
}

export async function sendIdeaChatTurn(payload: {
  message: string;
  imageUrl?: string;
  currentBrief: CadBrief;
  history: ChatTurn[];
  previousInteractionId?: string;
}): Promise<{
  reply: string;
  brief: CadBrief;
  interactionId?: string;
  aiMode: 'gemini' | 'guided';
}> {
  const data = await tryJsonFetch<{
    reply: string;
    brief: CadBrief;
    interactionId?: string;
    aiMode: 'gemini' | 'guided';
  }>('/api/chat', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (data?.reply && data?.brief) return data;

  // Static mode fallback: run Smart Guided CAD Intake right in the browser!
  const local = runGuidedIntakeTurn(
    payload.message,
    payload.currentBrief,
    Boolean(payload.imageUrl),
    payload.history.length
  );
  return { ...local, aiMode: 'guided' };
}

export async function submitIdeaBrief(payload: {
  customerName: string;
  customerPhone: string;
  customerEmail?: string;
  customerArea?: string;
  deliveryId: DeliveryOption['id'];
  brief: CadBrief;
  referenceImages: string[];
  transcript: ChatTurn[];
}): Promise<{ briefRecord: IdeaBriefRecord; whatsappUrl: string }> {
  const data = await tryJsonFetch<{ briefRecord: IdeaBriefRecord; whatsappUrl: string }>(
    '/api/briefs',
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    }
  );
  if (data?.briefRecord) return data;

  // Static mode fallback
  const existing = readLocalSubmissions();
  const id = `CAD-${new Date().getFullYear()}-${String(existing.length + 1).padStart(3, '0')}`;
  const briefRecord: IdeaBriefRecord = {
    id,
    kind: 'idea_brief',
    createdAt: new Date().toISOString(),
    status: 'new',
    ...payload,
  };
  writeLocalSubmissions([briefRecord, ...existing]);

  const matName =
    MATERIALS.find((m) => m.id === payload.brief.recommendedMaterialId)?.name ||
    payload.brief.recommendedMaterialId;
  const waMsg = [
    `Hi ${STUDIO_CONFIG.brandName}! Here is my custom CAD + 3D Print idea brief:`,
    `• Brief ID: ${id}`,
    `• Idea: ${payload.brief.title}`,
    `• Summary: ${payload.brief.summary}`,
    `• Size: ${payload.brief.dimensionsMm}`,
    `• Environment: ${payload.brief.environment}`,
    `• Suggested P2S Material: ${matName} (${payload.brief.colorPreference})`,
    `• Qty: ${payload.brief.quantity} | Deadline: ${payload.brief.deadline}`,
    `• Est. Range: CAD ${payload.brief.estimatedCadFeeRangeInr} + Print ${payload.brief.estimatedPrintRangeInr}`,
    `• Name: ${payload.customerName} (${payload.customerPhone})${payload.customerArea ? ` — ${payload.customerArea}` : ''}`,
  ].join('\n');

  return { briefRecord, whatsappUrl: buildLocalWhatsAppUrl(waMsg) };
}

export async function verifyAdminPin(pin: string): Promise<{
  ok: boolean;
  aiMode: 'gemini' | 'guided';
  telegramEnabled: boolean;
  upiId: string;
  whatsappDigits: string;
}> {
  const data = await tryJsonFetch<{
    ok: boolean;
    aiMode: 'gemini' | 'guided';
    telegramEnabled: boolean;
    upiId: string;
    whatsappDigits: string;
  }>('/api/admin/verify', {
    method: 'POST',
    headers: { 'x-admin-pin': pin },
  });
  if (data) return data;

  // Static mode fallback (default local demo PIN 1234)
  if (pin.trim() !== '1234') throw new Error('Invalid PIN');
  return {
    ok: true,
    aiMode: 'guided',
    telegramEnabled: false,
    upiId: STUDIO_CONFIG.contact.defaultUpiId,
    whatsappDigits: STUDIO_CONFIG.contact.defaultWhatsappDigits,
  };
}

export async function fetchAdminSubmissions(pin: string): Promise<StudioSubmission[]> {
  const data = await tryJsonFetch<{ submissions: StudioSubmission[] }>('/api/admin/submissions', {
    headers: { 'x-admin-pin': pin },
  });
  if (data) return data.submissions;
  return readLocalSubmissions();
}

export async function patchAdminSubmission(
  pin: string,
  id: string,
  patch: { status?: OrderStatus; finalQuoteInr?: number | null; ownerNotes?: string }
): Promise<StudioSubmission> {
  const data = await tryJsonFetch<{ submission: StudioSubmission }>(
    `/api/admin/submissions/${encodeURIComponent(id)}`,
    {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', 'x-admin-pin': pin },
      body: JSON.stringify(patch),
    }
  );
  if (data?.submission) return data.submission;

  const items = readLocalSubmissions();
  const idx = items.findIndex((s) => s.id === id);
  if (idx === -1) throw new Error('Not found');
  const updated: StudioSubmission = {
    ...items[idx],
    ...(patch.status ? { status: patch.status } : {}),
    ...(patch.finalQuoteInr !== undefined
      ? { finalQuoteInr: patch.finalQuoteInr === null ? undefined : patch.finalQuoteInr }
      : {}),
    ...(patch.ownerNotes !== undefined ? { ownerNotes: patch.ownerNotes } : {}),
  };
  items[idx] = updated;
  writeLocalSubmissions(items);
  return updated;
}

export async function deleteAdminSubmission(pin: string, id: string): Promise<void> {
  const data = await tryJsonFetch<{ ok: boolean }>(
    `/api/admin/submissions/${encodeURIComponent(id)}`,
    {
      method: 'DELETE',
      headers: { 'x-admin-pin': pin },
    }
  );
  if (data) return;
  writeLocalSubmissions(readLocalSubmissions().filter((s) => s.id !== id));
}

export async function testAdminTelegram(pin: string): Promise<{ ok: boolean; error?: string }> {
  const data = await tryJsonFetch<{ ok: boolean; error?: string }>('/api/admin/telegram/test', {
    method: 'POST',
    headers: { 'x-admin-pin': pin },
  });
  if (data) return data;
  return {
    ok: false,
    error: 'Telegram Bot alerts require the Node backend (run locally or deploy free to Render.com).',
  };
}

export interface TrackedSubmission {
  id: string;
  kind: 'file_order' | 'idea_brief';
  status: OrderStatus;
  createdAt: string;
  title: string;
  materialId: string;
  deliveryId: DeliveryOption['id'];
  quoteInr?: number;
}

export async function trackSubmission(id: string): Promise<TrackedSubmission> {
  const clean = id.trim().toUpperCase();
  const data = await tryJsonFetch<TrackedSubmission>(
    `/api/track/${encodeURIComponent(clean)}`
  );
  if (data) return data;

  const local = readLocalSubmissions().find((s) => s.id.toUpperCase() === clean);
  if (!local) {
    throw new Error(`No order or CAD brief found with ID "${clean}".`);
  }
  return {
    id: local.id,
    kind: local.kind,
    status: local.status,
    createdAt: local.createdAt,
    title: local.kind === 'file_order' ? local.fileName : local.brief.title,
    materialId:
      local.kind === 'file_order' ? local.materialId : local.brief.recommendedMaterialId,
    deliveryId: local.deliveryId,
    quoteInr:
      local.finalQuoteInr ?? (local.kind === 'file_order' ? local.estimatedTotalInr : undefined),
  };
}
