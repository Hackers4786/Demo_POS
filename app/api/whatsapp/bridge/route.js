import {
  getBridgeStatus,
  startBridge,
  stopBridge,
  toggleAutoReply,
  toggleOnlyOrders,
} from "@/lib/whatsappBridge";
import { fail, handle, json } from "@/lib/http";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export const GET = handle(async () => {
  return json(getBridgeStatus());
});

export const POST = handle(async (req) => {
  const body = await req.json().catch(() => ({}));
  const action = body?.action;

  if (action === "connect") {
    const status = await startBridge();
    return json(status);
  }
  if (action === "disconnect") {
    const status = await stopBridge(false);
    return json(status);
  }
  if (action === "logout") {
    const status = await stopBridge(true);
    return json(status);
  }
  if (action === "toggleAutoReply") {
    const status = toggleAutoReply();
    return json(status);
  }
  if (action === "toggleOnlyOrders") {
    const status = toggleOnlyOrders();
    return json(status);
  }

  return fail("Invalid action", 400);
});
