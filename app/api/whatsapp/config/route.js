import { getBridgeStatus } from "@/lib/whatsappBridge";
import { handle, json } from "@/lib/http";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export const GET = handle(async () => {
  const bridge = getBridgeStatus();
  const rawPhone = bridge.connectedUser?.phone || "";
  const digits = rawPhone.replace(/\D/g, "");
  const verifyToken = process.env.WHATSAPP_VERIFY_TOKEN || "smart_pos_webhook_verify";
  const webhookProtected = Boolean(process.env.WEBHOOK_SECRET);

  return json({
    connected: bridge.status === "connected",
    number: digits,
    display: rawPhone || "",
    international: rawPhone || "",
    waLink: digits ? `https://wa.me/${digits}` : "",
    webhookPath: "/api/webhooks/whatsapp",
    verifyToken,
    webhookProtected,
  });
});
