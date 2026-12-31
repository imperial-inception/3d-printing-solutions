import 'dotenv/config';
import fs from 'node:fs';
import path from 'node:path';
import cors from 'cors';
import express from 'express';
import multer from 'multer';
import {
  DELIVERY_OPTIONS,
  FILAMENT_COLORS,
  MATERIALS,
  STUDIO_CONFIG,
  type CadBrief,
  type ChatTurn,
  type DeliveryOption,
  type OrderStatus,
} from '../shared/studioConfig.js';
import { createEmptyBrief, getAiMode, processIdeaChatTurn } from './ideaAssistant.js';
import {
  UPLOADS_DIR,
  addFileOrder,
  addIdeaBrief,
  deleteSubmission,
  getSubmission,
  listSubmissions,
  updateSubmission,
} from './store.js';
import {
  isTelegramConfigured,
  notifyNewFileOrder,
  notifyNewIdeaBrief,
  sendTestTelegram,
} from './telegram.js';

const app = express();
const PORT = Number(process.env.PORT || 3001);
const ADMIN_PIN = (process.env.ADMIN_PIN || '1234').trim();

function getStudioWhatsapp(): string {
  return (process.env.STUDIO_WHATSAPP || STUDIO_CONFIG.contact.defaultWhatsappDigits)
    .replace(/\D/g, '');
}

function getStudioUpi(): string {
  return (process.env.STUDIO_UPI_ID || STUDIO_CONFIG.contact.defaultUpiId).trim();
}

app.use(cors());
app.use(express.json({ limit: '15mb' }));

// Ensure uploads directory exists
if (!fs.existsSync(UPLOADS_DIR)) {
  fs.mkdirSync(UPLOADS_DIR, { recursive: true });
}

// Serve uploaded files (reference images & CAD files for admin download)
app.use('/uploads', express.static(UPLOADS_DIR));

// Multer storage for 3D CAD files & reference images
const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, UPLOADS_DIR),
  filename: (_req, file, cb) => {
    const clean = file.originalname.replace(/[^a-zA-Z0-9._-]/g, '_');
    const stamp = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    cb(null, `${stamp}-${clean}`);
  },
});

const cadUpload = multer({
  storage,
  limits: { fileSize: 50 * 1024 * 1024 }, // 50 MB
  fileFilter: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    if (['.stl', '.step', '.stp', '.3mf', '.obj'].includes(ext)) {
      cb(null, true);
    } else {
      cb(new Error('Supported 3D file formats: .STL, .STEP, .STP, .3MF, .OBJ'));
    }
  },
});

const imageUpload = multer({
  storage,
  limits: { fileSize: 10 * 1024 * 1024 }, // 10 MB
  fileFilter: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    if (['.png', '.jpg', '.jpeg', '.webp'].includes(ext)) {
      cb(null, true);
    } else {
      cb(new Error('Supported image formats: PNG, JPG, JPEG, WEBP'));
    }
  },
});

function requireAdmin(
  req: express.Request,
  res: express.Response,
  next: express.NextFunction
) {
  const pin = String(req.headers['x-admin-pin'] || '').trim();
  if (pin !== ADMIN_PIN) {
    res.status(401).json({ error: 'Invalid admin PIN' });
    return;
  }
  next();
}

function buildWhatsAppUrl(message: string): string {
  const digits = getStudioWhatsapp();
  return `https://wa.me/${digits}?text=${encodeURIComponent(message)}`;
}

// --- PUBLIC ROUTES ---

app.get('/api/health', (_req, res) => {
  res.json({
    ok: true,
    brand: STUDIO_CONFIG.brandName,
    aiMode: getAiMode(),
    telegramEnabled: isTelegramConfigured(),
  });
});

app.get('/api/config', (_req, res) => {
  res.json({
    studio: STUDIO_CONFIG,
    whatsappDigits: getStudioWhatsapp(),
    upiId: getStudioUpi(),
    aiMode: getAiMode(),
    telegramEnabled: isTelegramConfigured(),
  });
});

// Public non-PII order status tracking by Reference ID
app.get('/api/track/:id', (req, res) => {
  const id = String(req.params.id || '').trim().toUpperCase();
  const sub = getSubmission(id);
  if (!sub) {
    res.status(404).json({ error: `No order or CAD brief found with ID "${id}".` });
    return;
  }
  res.json({
    id: sub.id,
    kind: sub.kind,
    status: sub.status,
    createdAt: sub.createdAt,
    title: sub.kind === 'file_order' ? sub.fileName : sub.brief.title,
    materialId:
      sub.kind === 'file_order' ? sub.materialId : sub.brief.recommendedMaterialId,
    deliveryId: sub.deliveryId,
    quoteInr:
      sub.finalQuoteInr ?? (sub.kind === 'file_order' ? sub.estimatedTotalInr : undefined),
  });
});

// Submit a 3D file order (multipart with STL/STEP/3MF/OBJ)
app.post('/api/orders', cadUpload.single('file'), async (req, res) => {
  try {
    const file = req.file;
    if (!file) {
      res.status(400).json({ error: 'Please attach a 3D model file (.STL, .STEP, .3MF, or .OBJ).' });
      return;
    }

    const body = req.body as Record<string, string>;
    const customerName = (body.customerName || '').trim();
    const customerPhone = (body.customerPhone || '').trim();
    if (!customerName || !customerPhone) {
      res.status(400).json({ error: 'Customer name and phone/WhatsApp number are required.' });
      return;
    }

    let dimensionsMm: { x: number; y: number; z: number } | undefined;
    if (body.dimensionsMm) {
      try {
        dimensionsMm = JSON.parse(body.dimensionsMm) as { x: number; y: number; z: number };
      } catch {
        dimensionsMm = undefined;
      }
    }

    const order = addFileOrder({
      customerName,
      customerPhone,
      customerEmail: body.customerEmail?.trim() || undefined,
      customerOrg: body.customerOrg?.trim() || undefined,
      fileName: file.originalname,
      storedFileName: file.filename,
      fileSizeBytes: file.size,
      dimensionsMm,
      volumeCm3: body.volumeCm3 ? Number(body.volumeCm3) : undefined,
      fitsP2S: body.fitsP2S !== 'false',
      materialId: body.materialId || 'pla',
      colorId: body.colorId || 'matte_black',
      layerHeightId: body.layerHeightId || 'standard',
      infillPercent: Number(body.infillPercent || 25),
      twoToneLayerSwap: body.twoToneLayerSwap === 'true',
      quantity: Math.max(1, Number(body.quantity || 1)),
      deliveryId: (body.deliveryId as DeliveryOption['id']) || 'pickup',
      deliveryAddress: body.deliveryAddress?.trim() || undefined,
      notes: body.notes?.trim() || undefined,
      estimatedWeightGrams: body.estimatedWeightGrams ? Number(body.estimatedWeightGrams) : undefined,
      estimatedHours: body.estimatedHours ? Number(body.estimatedHours) : undefined,
      estimatedTotalInr: Math.max(STUDIO_CONFIG.pricing.minimumOrderInr, Number(body.estimatedTotalInr || 200)),
    });

    const telegramSent = await notifyNewFileOrder(order);
    if (telegramSent) {
      updateSubmission(order.id, { telegramSent: true });
      order.telegramSent = true;
    }

    const matName = MATERIALS.find((m) => m.id === order.materialId)?.name || order.materialId;
    const colorName = FILAMENT_COLORS.find((c) => c.id === order.colorId)?.name || order.colorId;
    const deliveryName =
      DELIVERY_OPTIONS.find((d) => d.id === order.deliveryId)?.label || order.deliveryId;

    const waMsg = [
      `Hi ${STUDIO_CONFIG.brandName}! I just submitted a 3D print order:`,
      `• Order ID: ${order.id}`,
      `• File: ${order.fileName}`,
      `• Material: ${matName} (${colorName})${order.twoToneLayerSwap ? ' + 2-Tone Layer Swap' : ''}`,
      `• Qty: ${order.quantity} | Infill: ${order.infillPercent}%`,
      `• Est. Quote: ₹${order.estimatedTotalInr}`,
      `• Delivery: ${deliveryName}`,
      `• Name: ${order.customerName}`,
      `Please confirm the final Bambu Studio slicer quote!`,
    ].join('\n');

    res.status(201).json({
      order,
      whatsappUrl: buildWhatsAppUrl(waMsg),
    });
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to save order' });
  }
});

// Upload a reference image/sketch for the AI Idea-Capture Chatbot
app.post('/api/chat/upload-image', imageUpload.single('image'), (req, res) => {
  if (!req.file) {
    res.status(400).json({ error: 'Please choose a PNG, JPG, or WEBP image.' });
    return;
  }
  res.json({
    filename: req.file.filename,
    originalName: req.file.originalname,
    imageUrl: `/uploads/${req.file.filename}`,
  });
});

// AI Idea-Capture Chatbot turn
app.post('/api/chat', async (req, res) => {
  try {
    const { message, imageUrl, currentBrief, history, previousInteractionId } = req.body as {
      message?: string;
      imageUrl?: string;
      currentBrief?: CadBrief;
      history?: ChatTurn[];
      previousInteractionId?: string;
    };

    if (!message?.trim() && !imageUrl) {
      res.status(400).json({ error: 'Please enter a message or attach a reference photo.' });
      return;
    }

    const result = await processIdeaChatTurn({
      message: message || '',
      imageUrl,
      currentBrief: currentBrief || createEmptyBrief(),
      history: Array.isArray(history) ? history : [],
      previousInteractionId,
    });

    res.json(result);
  } catch (err) {
    res.status(500).json({
      error: err instanceof Error ? err.message : 'Chat assistant error',
    });
  }
});

// Submit a finalized Custom CAD Idea Brief
app.post('/api/briefs', async (req, res) => {
  try {
    const {
      customerName,
      customerPhone,
      customerEmail,
      customerArea,
      deliveryId,
      brief,
      referenceImages,
      transcript,
    } = req.body as {
      customerName?: string;
      customerPhone?: string;
      customerEmail?: string;
      customerArea?: string;
      deliveryId?: DeliveryOption['id'];
      brief?: CadBrief;
      referenceImages?: string[];
      transcript?: ChatTurn[];
    };

    if (!customerName?.trim() || !customerPhone?.trim() || !brief) {
      res.status(400).json({ error: 'Name, WhatsApp/phone number, and idea brief are required.' });
      return;
    }

    const record = addIdeaBrief({
      customerName: customerName.trim(),
      customerPhone: customerPhone.trim(),
      customerEmail: customerEmail?.trim() || undefined,
      customerArea: customerArea?.trim() || undefined,
      deliveryId: deliveryId || 'pickup',
      brief,
      referenceImages: Array.isArray(referenceImages) ? referenceImages : [],
      transcript: Array.isArray(transcript) ? transcript : [],
    });

    const telegramSent = await notifyNewIdeaBrief(record);
    if (telegramSent) {
      updateSubmission(record.id, { telegramSent: true });
      record.telegramSent = true;
    }

    const matName =
      MATERIALS.find((m) => m.id === brief.recommendedMaterialId)?.name ||
      brief.recommendedMaterialId;

    const waMsg = [
      `Hi ${STUDIO_CONFIG.brandName}! I just submitted a custom CAD + 3D Print idea brief:`,
      `• Brief ID: ${record.id}`,
      `• Idea: ${brief.title}`,
      `• Size: ${brief.dimensionsMm}`,
      `• Suggested Material: ${matName} (${brief.colorPreference})`,
      `• Qty: ${brief.quantity} | Deadline: ${brief.deadline}`,
      `• Est. Range: CAD ${brief.estimatedCadFeeRangeInr} + Print ${brief.estimatedPrintRangeInr}`,
      `• Name: ${record.customerName}${record.customerArea ? ` (${record.customerArea})` : ''}`,
      `Looking forward to your CAD preview & quote!`,
    ].join('\n');

    res.status(201).json({
      briefRecord: record,
      whatsappUrl: buildWhatsAppUrl(waMsg),
    });
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to save brief' });
  }
});

// --- OWNER ADMIN ROUTES ---

app.post('/api/admin/verify', requireAdmin, (_req, res) => {
  res.json({
    ok: true,
    aiMode: getAiMode(),
    telegramEnabled: isTelegramConfigured(),
    upiId: getStudioUpi(),
    whatsappDigits: getStudioWhatsapp(),
  });
});

app.get('/api/admin/submissions', requireAdmin, (_req, res) => {
  res.json({ submissions: listSubmissions() });
});

app.patch('/api/admin/submissions/:id', requireAdmin, (req, res) => {
  const { status, finalQuoteInr, ownerNotes } = req.body as {
    status?: OrderStatus;
    finalQuoteInr?: number | null;
    ownerNotes?: string;
  };
  const updated = updateSubmission(String(req.params.id), {
    status,
    finalQuoteInr,
    ownerNotes,
  });
  if (!updated) {
    res.status(404).json({ error: 'Submission not found' });
    return;
  }
  res.json({ submission: updated });
});

app.delete('/api/admin/submissions/:id', requireAdmin, (req, res) => {
  const ok = deleteSubmission(String(req.params.id));
  if (!ok) {
    res.status(404).json({ error: 'Submission not found' });
    return;
  }
  res.json({ ok: true });
});

app.get('/api/admin/download/:id', requireAdmin, (req, res) => {
  const submission = getSubmission(String(req.params.id));
  if (!submission || submission.kind !== 'file_order') {
    res.status(404).json({ error: 'File order not found' });
    return;
  }
  const filePath = path.join(UPLOADS_DIR, submission.storedFileName);
  if (!fs.existsSync(filePath)) {
    res.status(404).json({ error: 'Uploaded CAD file missing on disk' });
    return;
  }
  res.download(filePath, submission.fileName);
});

app.post('/api/admin/telegram/test', requireAdmin, async (_req, res) => {
  const result = await sendTestTelegram();
  if (!result.ok) {
    res.status(400).json(result);
    return;
  }
  res.json(result);
});

// Multer error handler
app.use(
  (
    err: Error,
    _req: express.Request,
    res: express.Response,
    _next: express.NextFunction
  ) => {
    res.status(400).json({ error: err.message || 'Upload error' });
  }
);

// Serve production Vite build when present
const DIST_DIR = path.resolve(process.cwd(), 'dist');
if (fs.existsSync(path.join(DIST_DIR, 'index.html'))) {
  app.use(express.static(DIST_DIR));
  app.get('/{*splat}', (_req, res) => {
    res.sendFile(path.join(DIST_DIR, 'index.html'));
  });
}

app.listen(PORT, () => {
  console.log(`\n🖨️  ${STUDIO_CONFIG.brandName} API running on http://localhost:${PORT}`);
  console.log(`   • Location: ${STUDIO_CONFIG.locationShort}`);
  console.log(`   • AI Chatbot Mode: ${getAiMode() === 'gemini' ? 'Gemini AI (gemini-helium)' : 'Smart Guided Mode (set GEMINI_API_KEY in .env for Gemini vision)'}`);
  console.log(`   • Telegram Alerts: ${isTelegramConfigured() ? 'Enabled ✅' : 'Not configured yet (set TELEGRAM_BOT_TOKEN & TELEGRAM_CHAT_ID in .env)'}\n`);
});
