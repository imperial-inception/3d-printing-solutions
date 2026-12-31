import fs from 'node:fs';
import path from 'node:path';
import {
  DELIVERY_OPTIONS,
  FILAMENT_COLORS,
  MATERIALS,
  STUDIO_CONFIG,
  type FileOrderRecord,
  type IdeaBriefRecord,
} from '../shared/studioConfig.js';
import { UPLOADS_DIR } from './store.js';

function getTelegramConfig() {
  const token = process.env.TELEGRAM_BOT_TOKEN?.trim() || '';
  const chatId = process.env.TELEGRAM_CHAT_ID?.trim() || '';
  return { token, chatId, enabled: Boolean(token && chatId) };
}

export function isTelegramConfigured(): boolean {
  return getTelegramConfig().enabled;
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

async function sendTelegramText(html: string): Promise<{ ok: boolean; error?: string }> {
  const { token, chatId, enabled } = getTelegramConfig();
  if (!enabled) {
    return { ok: false, error: 'TELEGRAM_BOT_TOKEN or TELEGRAM_CHAT_ID not configured' };
  }

  try {
    const res = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        chat_id: chatId,
        text: html,
        parse_mode: 'HTML',
        disable_web_page_preview: true,
      }),
    });
    const data = (await res.json()) as { ok?: boolean; description?: string };
    if (!data.ok) {
      return { ok: false, error: data.description || `HTTP ${res.status}` };
    }
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : String(err) };
  }
}

async function sendTelegramFile(
  filePath: string,
  caption: string,
  isImage: boolean
): Promise<boolean> {
  const { token, chatId, enabled } = getTelegramConfig();
  if (!enabled || !fs.existsSync(filePath)) return false;

  const stats = fs.statSync(filePath);
  if (stats.size > 18 * 1024 * 1024) return false; // Stay well under Telegram 20MB bot upload limit

  try {
    const buffer = fs.readFileSync(filePath);
    const filename = path.basename(filePath);
    const form = new FormData();
    form.append('chat_id', chatId);
    form.append('caption', caption.slice(0, 950));
    form.append(isImage ? 'photo' : 'document', new Blob([buffer]), filename);

    const endpoint = isImage ? 'sendPhoto' : 'sendDocument';
    const res = await fetch(`https://api.telegram.org/bot${token}/${endpoint}`, {
      method: 'POST',
      body: form,
    });
    const data = (await res.json()) as { ok?: boolean };
    return Boolean(data.ok);
  } catch {
    return false;
  }
}

export async function notifyNewFileOrder(order: FileOrderRecord): Promise<boolean> {
  const material = MATERIALS.find((m) => m.id === order.materialId)?.name || order.materialId;
  const color = FILAMENT_COLORS.find((c) => c.id === order.colorId)?.name || order.colorId;
  const delivery =
    DELIVERY_OPTIONS.find((d) => d.id === order.deliveryId)?.label || order.deliveryId;

  const dims = order.dimensionsMm
    ? `${order.dimensionsMm.x.toFixed(1)} × ${order.dimensionsMm.y.toFixed(1)} × ${order.dimensionsMm.z.toFixed(1)} mm`
    : 'Check in Bambu Studio';

  const lines = [
    `<b>🖨️ NEW 3D FILE ORDER — ${escapeHtml(order.id)}</b>`,
    ``,
    `<b>Customer:</b> ${escapeHtml(order.customerName)}`,
    `<b>Phone/WhatsApp:</b> ${escapeHtml(order.customerPhone)}`,
    order.customerOrg ? `<b>Org/College:</b> ${escapeHtml(order.customerOrg)}` : '',
    `<b>File:</b> <code>${escapeHtml(order.fileName)}</code>`,
    `<b>Size:</b> ${escapeHtml(dims)} (${order.fitsP2S ? 'Fits P2S ✅' : 'Needs split ⚠️'})`,
    `<b>Material:</b> ${escapeHtml(material)} — ${escapeHtml(color)}`,
    `<b>Settings:</b> ${escapeHtml(order.layerHeightId)} layer | ${order.infillPercent}% infill | Qty: ${order.quantity}${order.twoToneLayerSwap ? ' | 2-Tone Layer Swap' : ''}`,
    order.estimatedWeightGrams
      ? `<b>Est. Weight / Time:</b> ~${order.estimatedWeightGrams}g / ~${order.estimatedHours}h`
      : '',
    `<b>Est. Quote:</b> <b>₹${order.estimatedTotalInr}</b>`,
    `<b>Delivery:</b> ${escapeHtml(delivery)}`,
    order.deliveryAddress ? `<b>Address:</b> ${escapeHtml(order.deliveryAddress)}` : '',
    order.notes ? `<b>Notes:</b> ${escapeHtml(order.notes)}` : '',
  ].filter(Boolean);

  const res = await sendTelegramText(lines.join('\n'));
  if (res.ok && order.storedFileName) {
    const filePath = path.join(UPLOADS_DIR, order.storedFileName);
    await sendTelegramFile(filePath, `${order.id} — ${order.fileName}`, false);
  }
  return res.ok;
}

export async function notifyNewIdeaBrief(record: IdeaBriefRecord): Promise<boolean> {
  const b = record.brief;
  const material =
    MATERIALS.find((m) => m.id === b.recommendedMaterialId)?.name || b.recommendedMaterialId;
  const delivery =
    DELIVERY_OPTIONS.find((d) => d.id === record.deliveryId)?.label || record.deliveryId;

  const lines = [
    `<b>💡 NEW CUSTOM CAD IDEA BRIEF — ${escapeHtml(record.id)}</b>`,
    ``,
    `<b>Project:</b> ${escapeHtml(b.title)} (${escapeHtml(b.category)})`,
    `<b>Customer:</b> ${escapeHtml(record.customerName)}`,
    `<b>Phone/WhatsApp:</b> ${escapeHtml(record.customerPhone)}`,
    record.customerArea ? `<b>Area:</b> ${escapeHtml(record.customerArea)}` : '',
    ``,
    `<b>Summary:</b> ${escapeHtml(b.summary)}`,
    `<b>Dimensions:</b> ${escapeHtml(b.dimensionsMm)} (${b.fitsP2S ? 'Fits P2S ✅' : 'Check size ⚠️'})`,
    `<b>Environment:</b> ${escapeHtml(b.environment)}`,
    `<b>Suggested P2S Filament:</b> ${escapeHtml(material)} (${escapeHtml(b.colorPreference)})`,
    b.twoToneLayerSwap ? `<b>Finish:</b> 2-Tone Pause-at-Layer Swap` : '',
    `<b>Qty / Deadline:</b> ${b.quantity} pcs | ${escapeHtml(b.deadline)}`,
    `<b>CAD Estimate:</b> ${escapeHtml(b.estimatedCadFeeRangeInr)} | <b>Print Est:</b> ${escapeHtml(b.estimatedPrintRangeInr)}`,
    `<b>Delivery:</b> ${escapeHtml(delivery)}`,
    b.printabilityNotes ? `<b>Printability Notes:</b> ${escapeHtml(b.printabilityNotes)}` : '',
  ].filter(Boolean);

  const res = await sendTelegramText(lines.join('\n'));

  if (res.ok && record.referenceImages.length > 0) {
    for (const imgUrl of record.referenceImages.slice(0, 3)) {
      const filename = path.basename(imgUrl);
      const filePath = path.join(UPLOADS_DIR, filename);
      await sendTelegramFile(filePath, `${record.id} reference photo — ${b.title}`, true);
    }
  }
  return res.ok;
}

export async function sendTestTelegram(): Promise<{ ok: boolean; error?: string }> {
  return sendTelegramText(
    `<b>✅ ${escapeHtml(STUDIO_CONFIG.brandName)} Connected!</b>\n` +
      `Your Bambu Lab P2S storefront in <b>${escapeHtml(STUDIO_CONFIG.locationShort)}</b> will now push every new STL upload and AI Idea Brief right here.`
  );
}
