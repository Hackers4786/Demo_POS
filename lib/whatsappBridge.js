import path from "path";
import os from "os";
import fs from "fs/promises";
import makeWASocket, {
  DisconnectReason,
  fetchLatestBaileysVersion,
  useMultiFileAuthState,
} from "@whiskeysockets/baileys";
import pino from "pino";
import QRCode from "qrcode";
import connectDB from "@/lib/mongodb";
import MenuItem from "@/models/MenuItem";
import Deal from "@/models/Deal";
import Order from "@/models/Order";
import { parseMessage, summarize, totalOf } from "@/lib/orderBuilder";
import { detectShopForOrder, getShopInfo } from "@/lib/shops";
import { clean } from "@/lib/validate";

const IS_SERVERLESS = Boolean(process.env.VERCEL || process.env.AWS_LAMBDA_FUNCTION_NAME);
const AUTH_DIR = IS_SERVERLESS
  ? path.join(os.tmpdir(), ".wa-auth")
  : path.join(process.cwd(), ".wa-auth");

function getState() {
  if (!globalThis._waBridge) {
    globalThis._waBridge = {
      sock: null,
      status: "disconnected", // disconnected | connecting | qr | connected
      qrDataUrl: null,
      connectedUser: null,
      error: "",
      autoReply: false,
      onlyOrders: true,
      logs: [],
      reconnectTimer: null,
      starting: false,
      processedIds: new Set(),
      jidByPhone: new Map(),
    };
  }
  return globalThis._waBridge;
}

function addLog(text) {
  const s = getState();
  const time = new Date().toLocaleTimeString("en-PK", {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
  s.logs = [{ time, text }, ...s.logs].slice(0, 15);
}

function extractText(msg) {
  let m = msg?.message;
  if (!m) return "";
  // Unwrap nested WhatsApp message containers
  if (m.ephemeralMessage?.message) m = m.ephemeralMessage.message;
  if (m.viewOnceMessage?.message) m = m.viewOnceMessage.message;
  if (m.viewOnceMessageV2?.message) m = m.viewOnceMessageV2.message;
  if (m.viewOnceMessageV2Extension?.message) m = m.viewOnceMessageV2Extension.message;
  if (m.documentWithCaptionMessage?.message) m = m.documentWithCaptionMessage.message;
  if (m.editedMessage?.message?.protocolMessage?.editedMessage) {
    m = m.editedMessage.message.protocolMessage.editedMessage;
  }
  return (
    m.conversation ||
    m.extendedTextMessage?.text ||
    m.imageMessage?.caption ||
    m.videoMessage?.caption ||
    m.buttonsResponseMessage?.selectedDisplayText ||
    m.listResponseMessage?.title ||
    m.templateButtonReplyMessage?.selectedDisplayText ||
    ""
  );
}

function extractPhone(msg) {
  const jid = msg?.key?.remoteJidAlt || msg?.key?.remoteJid || "";
  const raw = jid.split("@")[0].split(":")[0].replace(/\D/g, "");
  return raw ? `+${raw}` : "";
}

// Multilingual smart order detector (English, Roman Urdu, Urdu script, Punjabi, etc.):
// 1. If any product or deal matched -> ALWAYS an order.
// 2. Reject obvious personal chat / non-order messages (photos, calls, greetings).
// 3. Accept if message has explicit order word ("order", "آرڈر") OR a quantity + unit
//    (e.g. "2 kilo aaloo", "۲ کلو آلو", "ek darjan kela") OR an order-request verb
//    ("chahiye", "bhej dein", "mangwana", "چاہیے", "بھیج دیں") combined with a quantity or item cue.
const PERSONAL_CHAT_RE =
  /(?:^|\s)(?:photo|pic|picture|selfie|video|voice|call|missed\s*call|kya\s*hal|kia\s*hal|kaise\s*ho|kesy\s*ho|kahan\s*ho|kidhar\s*ho|kab\s*aa|milte\s*hain|good\s*morning|good\s*night|happy\s*birthday|location\s*bhej|number\s*bhej|tasveer|تصویر|فوٹو|ویڈیو|کال|کیا\s*حال|کیسے\s*ہو|کہاں\s*ہو)(?:\s|$)/iu;

const EXPLICIT_ORDER_RE = /(?:^|\s)(?:order|parcel|deliver|delivery|آرڈر|ارڈر|پارسل)(?:\s|:|$)/iu;

const QTY_WITH_UNIT_RE =
  /(?:\d+|[۰-۹٠-٩]+|\b(?:ek|aik|do|teen|char|chaar|panch|paanch|aadha|adha|half|one|two|three|four|five)\b|ایک|دو|تین|چار|پانچ|آدھا)\s*(?:kg|kilo|liter|litre|ltr|pao|dozen|darjan|pack|packet|strip|patta|pata|box|dabba|bottle|botal|plate|cup|piece|pcs|کلو|لیٹر|پاو|درجن|پیکٹ|پتہ|گولی|ڈبہ|بوتل|پلیٹ|پیس)/iu;

const ORDER_VERB_RE =
  /(?:\b(?:chahiy\w*|chahey\w*|chahi\w*|bhej\w*|mangwa\w*|bhijwa\w*|pack\s*kar|tayyar\s*kar|ready\s*kar|rate\s*bata|price\s*bata)\b|چاہیے|چاہیئے|چاہئے|بھیج|بھیجیں|بھیجدیں|بھجوا|منگوانا|پیک\s*کر|تیار\s*کر)/iu;

const HAS_QTY_OR_GOODS_RE =
  /(?:\d|[۰-۹٠-٩]|\b(?:ek|aik|do|teen|char|chaar|panch|paanch|aadha|adha|dawai|dawa|goli|syrup|bukhar|doodh|dudh|dahi|ghee|makhan|atta|cheeni|chawal|chai|oil|anday|bread|cake|burger|pizza|roti|naan|sabzi|gosht|chicken|mutton|mithai|biscuit|cold\s*drink|botal|rashan|saman)\b|ایک|دو|تین|چار|پانچ|آدھا|دوائی|دوا|گولی|بخار|دودھ|دہی|گھی|مکھن|آٹا|چینی|چاول|چائے|تیل|انڈے|کیک|برگر|پیزا|روٹی|سبزی|گوشت|مٹھائی|بسکٹ|بوتل|راشن|سامان)/iu;

function isLikelyOrder(message, matchedLines) {
  if (matchedLines.length > 0) return true;
  const trimmed = String(message || "").trim();
  if (!trimmed || trimmed.length < 3) return false;
  if (PERSONAL_CHAT_RE.test(trimmed)) return false;

  const words = trimmed.split(/\s+/).filter(Boolean);
  if (EXPLICIT_ORDER_RE.test(trimmed) && words.length >= 2) return true;
  if (QTY_WITH_UNIT_RE.test(trimmed)) return true;
  if (ORDER_VERB_RE.test(trimmed) && HAS_QTY_OR_GOODS_RE.test(trimmed)) return true;
  return false;
}

export async function sendWhatsAppMessage(phone, text) {
  const s = getState();
  if (!s.sock || s.status !== "connected" || !phone || !text) {
    return { sent: false, reason: "WhatsApp not connected or missing phone" };
  }
  try {
    let digits = String(phone).replace(/\D/g, "");
    if (!digits) return { sent: false, reason: "Invalid phone" };
    if (digits.startsWith("0")) digits = "92" + digits.slice(1);

    const jid = s.jidByPhone?.get(digits) || `${digits}@s.whatsapp.net`;
    await s.sock.sendMessage(jid, { text });
    addLog(`Sent WhatsApp to +${digits}: "${text.replace(/\n/g, " ").slice(0, 60)}"`);
    return { sent: true };
  } catch (err) {
    addLog(`Failed to send WhatsApp to ${phone}: ${err.message}`);
    return { sent: false, reason: err.message };
  }
}

export async function sendWhatsAppDocument(phone, buffer, fileName, caption = "") {
  const s = getState();
  if (!s.sock || s.status !== "connected" || !phone || !buffer) {
    return { sent: false, reason: "WhatsApp not connected or missing phone" };
  }
  try {
    let digits = String(phone).replace(/\D/g, "");
    if (!digits) return { sent: false, reason: "Invalid phone" };
    if (digits.startsWith("0")) digits = "92" + digits.slice(1);

    const jid = s.jidByPhone?.get(digits) || `${digits}@s.whatsapp.net`;
    await s.sock.sendMessage(jid, {
      document: buffer,
      mimetype: "application/pdf",
      fileName: fileName || "Bill.pdf",
      caption,
    });
    addLog(`Sent PDF Bill (${fileName}) to +${digits}`);
    return { sent: true };
  } catch (err) {
    addLog(`Failed to send PDF Bill to ${phone}: ${err.message}`);
    return { sent: false, reason: err.message };
  }
}

async function handleIncomingMessage(sock, msg) {
  const s = getState();
  const id = msg?.key?.id;
  if (id && s.processedIds.has(id)) return;
  if (id) {
    s.processedIds.add(id);
    if (s.processedIds.size > 500) {
      const first = s.processedIds.values().next().value;
      s.processedIds.delete(first);
    }
  }

  const remoteJid = msg?.key?.remoteJid || "";
  if (!remoteJid || msg.key.fromMe) return;
  if (
    remoteJid.endsWith("@g.us") ||
    remoteJid.endsWith("@newsletter") ||
    remoteJid === "status@broadcast"
  ) {
    return;
  }

  const rawText = extractText(msg);
  const message = clean(rawText, 2000);
  if (!message) return;

  const phone = extractPhone(msg);
  if (phone) {
    const digits = phone.replace(/\D/g, "");
    if (digits && s.jidByPhone) s.jidByPhone.set(digits, remoteJid);
  }
  addLog(`Received from ${phone || "customer"}: "${message.slice(0, 60)}"`);

  try {
    await connectDB();
    const [menuItems, deals] = await Promise.all([
      MenuItem.find().lean(),
      Deal.find().lean(),
    ]);

    const { lines, unmatched } = parseMessage(message, menuItems, deals);

    if (s.onlyOrders !== false && !isLikelyOrder(message, lines)) {
      addLog(`Ignored personal msg from ${phone || "contact"}: "${message.slice(0, 40)}"`);
      return;
    }

    const needsReview = lines.length === 0 || unmatched.length > 0;
    const itemsSummary = lines.length
      ? summarize(lines) + (unmatched.length ? ` (needs review: ${unmatched.join(" ")})` : "")
      : `⚠ Needs review: ${message}`;
    const totalAmount = totalOf(lines);

    const shop = detectShopForOrder(lines, message);
    const shopInfo = getShopInfo(shop);

    await Order.create({
      shop,
      source: "whatsapp",
      customerPhone: phone || undefined,
      rawMessage: message,
      itemsSummary,
      totalAmount,
      needsReview,
      status: "pending",
    });

    addLog(
      lines.length
        ? `[${shopInfo.shortLabel}] Order saved: ${itemsSummary} (Rs ${totalAmount})`
        : `[${shopInfo.shortLabel}] Order saved for review from ${phone || "customer"}`
    );

    if (s.autoReply && sock) {
      const replyText =
        `✅ *${shopInfo.shopName}* - Order received!\n` +
        `Humne aapka order note kar liya hai. Price aur confirmation jaldi bhej rahe hain. Shukriya!`;
      await sock.sendMessage(remoteJid, { text: replyText }).catch(() => {});
    }
  } catch (err) {
    addLog(`Error saving order: ${err.message}`);
  }
}

export async function startBridge() {
  const s = getState();
  if (s.starting || s.status === "connected") {
    return getBridgeStatus();
  }

  s.starting = true;
  s.error = "";
  s.status = "connecting";
  if (s.reconnectTimer) {
    clearTimeout(s.reconnectTimer);
    s.reconnectTimer = null;
  }

  try {
    if (s.sock) {
      try {
        s.sock.ev.removeAllListeners();
        s.sock.end(undefined);
      } catch {}
      s.sock = null;
    }

    const { state, saveCreds } = await useMultiFileAuthState(AUTH_DIR);
    let version;
    try {
      const latest = await fetchLatestBaileysVersion();
      version = latest.version;
    } catch {
      version = undefined;
    }

    const logger = pino({ level: "silent" });
    const sock = makeWASocket({
      ...(version ? { version } : {}),
      auth: state,
      logger,
      printQRInTerminal: false,
      browser: ["Smart POS Dashboard", "Chrome", "1.0.0"],
      markOnlineOnConnect: false,
      syncFullHistory: false,
    });

    s.sock = sock;
    addLog("Connecting to WhatsApp Web…");

    sock.ev.on("creds.update", saveCreds);

    sock.ev.on("connection.update", async (update) => {
      if (s.sock !== sock) return;
      const { connection, lastDisconnect, qr } = update;

      if (qr && s.status !== "connected" && !sock.user?.id) {
        s.status = "qr";
        s.error = "";
        try {
          const url = await QRCode.toDataURL(qr, { width: 280, margin: 2 });
          // Re-check after async QR generation so we never overwrite a connected session
          if (s.sock === sock && s.status !== "connected" && !sock.user?.id) {
            s.qrDataUrl = url;
            addLog("QR Code ready — scan from WhatsApp Linked Devices.");
          }
        } catch (err) {
          s.error = `QR error: ${err.message}`;
        }
      }

      if (connection === "open") {
        s.status = "connected";
        s.qrDataUrl = null;
        s.error = "";
        const rawId = sock.user?.id || "";
        const phone = rawId.split(":")[0].split("@")[0];
        s.connectedUser = {
          phone: phone ? `+${phone}` : "",
          name: sock.user?.name || "WhatsApp Account",
        };
        addLog(`Connected as ${s.connectedUser.name} (${s.connectedUser.phone})`);
      }

      if (connection === "close") {
        const code = lastDisconnect?.error?.output?.statusCode;
        const loggedOut = code === DisconnectReason.loggedOut;
        s.qrDataUrl = null;
        s.sock = null;

        if (loggedOut) {
          s.status = "disconnected";
          s.connectedUser = null;
          addLog("Logged out from WhatsApp. Click Connect to scan QR again.");
          await fs.rm(AUTH_DIR, { recursive: true, force: true }).catch(() => {});
        } else if (s.status !== "disconnected") {
          s.status = "connecting";
          addLog("Connection interrupted — reconnecting…");
          s.reconnectTimer = setTimeout(() => {
            s.starting = false;
            startBridge().catch(() => {});
          }, 3000);
        }
      }
    });

    sock.ev.on("messages.upsert", async ({ messages, type }) => {
      if (type !== "notify") return;
      for (const msg of messages || []) {
        await handleIncomingMessage(sock, msg);
      }
    });
  } catch (err) {
    s.status = "disconnected";
    s.error = err.message || "Failed to start WhatsApp bridge";
    addLog(`Connection failed: ${s.error}`);
  } finally {
    s.starting = false;
  }

  return getBridgeStatus();
}

export async function stopBridge(logout = false) {
  const s = getState();
  if (s.reconnectTimer) {
    clearTimeout(s.reconnectTimer);
    s.reconnectTimer = null;
  }
  s.status = "disconnected";
  s.qrDataUrl = null;
  s.error = "";
  if (s.sock) {
    try {
      if (logout) await s.sock.logout().catch(() => {});
      s.sock.ev.removeAllListeners();
      s.sock.end(undefined);
    } catch {}
    s.sock = null;
  }
  if (logout) {
    s.connectedUser = null;
    await fs.rm(AUTH_DIR, { recursive: true, force: true }).catch(() => {});
    addLog("Logged out and cleared WhatsApp session.");
  } else {
    addLog("Disconnected WhatsApp bridge.");
  }
  return getBridgeStatus();
}

export function toggleAutoReply() {
  const s = getState();
  s.autoReply = !s.autoReply;
  addLog(`Auto-reply ${s.autoReply ? "enabled" : "disabled"}.`);
  return getBridgeStatus();
}

export function toggleOnlyOrders() {
  const s = getState();
  s.onlyOrders = s.onlyOrders === false;
  addLog(`Personal chat filter ${s.onlyOrders ? "enabled (orders only)" : "disabled (all messages)"}.`);
  return getBridgeStatus();
}

export function getBridgeStatus() {
  const s = getState();
  const isConnected = s.status === "connected" || Boolean(s.sock?.user?.id);
  if (isConnected) {
    s.status = "connected";
    s.qrDataUrl = null;
    if (!s.connectedUser?.phone && s.sock?.user?.id) {
      const phone = s.sock.user.id.split(":")[0].split("@")[0];
      s.connectedUser = {
        phone: phone ? `+${phone}` : "",
        name: s.sock.user?.name || "WhatsApp Account",
      };
    }
  }
  return {
    status: isConnected ? "connected" : s.status,
    isServerless: IS_SERVERLESS,
    qrDataUrl: isConnected ? null : s.qrDataUrl,
    connectedUser: isConnected ? s.connectedUser : null,
    autoReply: s.autoReply,
    onlyOrders: s.onlyOrders !== false,
    error: s.error,
    logs: s.logs,
  };
}
