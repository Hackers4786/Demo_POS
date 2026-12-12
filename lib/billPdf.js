import PDFDocument from "pdfkit";
import { getShopInfo } from "@/lib/shops";

export function buildBillPdf(order, shopPhone = "") {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({
      size: [360, 520],
      margin: 24,
      info: {
        Title: `Bill #${String(order._id || "").slice(-6).toUpperCase()}`,
        Author: "Smart POS",
      },
    });

    const chunks = [];
    doc.on("data", (c) => chunks.push(c));
    doc.on("end", () => resolve(Buffer.concat(chunks)));
    doc.on("error", reject);

    const shopInfo = getShopInfo(order.shop);
    const shortId = String(order._id || "").slice(-6).toUpperCase();
    const createdStr = new Date(order.createdAt || Date.now()).toLocaleString("en-PK", {
      dateStyle: "medium",
      timeStyle: "short",
    });
    const amountStr = `Rs ${Math.round(Number(order.totalAmount || 0)).toLocaleString("en-PK")}`;
    const statusText = String(order.status || "pending").toUpperCase();

    // Header banner
    doc.rect(0, 0, 360, 82).fill("#d9381e");
    doc.fillColor("#ffffff").font("Helvetica-Bold").fontSize(18).text(shopInfo.shopName, 24, 22, {
      width: 312,
      align: "center",
    });
    doc.font("Helvetica").fontSize(10).text(
      shopPhone ? `WhatsApp: ${shopPhone}` : "Official Digital Receipt",
      24,
      48,
      { width: 312, align: "center" }
    );

    // Receipt meta block
    let y = 100;
    doc.fillColor("#1f1b16").font("Helvetica-Bold").fontSize(12).text("ORDER INVOICE / BILL", 24, y);
    doc
      .fillColor(statusText === "COMPLETED" ? "#1c8f4e" : statusText === "CANCELLED" ? "#b32b15" : "#b86e00")
      .font("Helvetica-Bold")
      .fontSize(10)
      .text(statusText, 24, y + 2, { width: 312, align: "right" });

    y += 24;
    doc.strokeColor("#e7e2db").lineWidth(1).moveTo(24, y).lineTo(336, y).stroke();
    y += 12;

    const metaRows = [
      ["Receipt #", shortId],
      ["Date & Time", createdStr],
      ["Channel", order.source === "whatsapp" ? "WhatsApp Order" : "Counter / Walk-in"],
      ...(order.customerPhone ? [["Customer", order.customerPhone]] : []),
    ];

    for (const [k, v] of metaRows) {
      doc.fillColor("#7a7268").font("Helvetica").fontSize(9.5).text(k, 24, y);
      doc.fillColor("#1f1b16").font("Helvetica-Bold").fontSize(9.5).text(String(v), 24, y, {
        width: 312,
        align: "right",
      });
      y += 18;
    }

    y += 6;
    doc.strokeColor("#e7e2db").lineWidth(1).moveTo(24, y).lineTo(336, y).stroke();
    y += 14;

    // Items box
    doc.fillColor("#7a7268").font("Helvetica-Bold").fontSize(9).text("ITEMS / DETAILS", 24, y);
    y += 16;

    const itemsList = String(order.itemsSummary || "")
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);

    const boxStart = y - 4;
    const itemLines = itemsList.length ? itemsList : [String(order.itemsSummary || "Order items")];
    doc.fillColor("#1f1b16").font("Helvetica").fontSize(10.5);
    for (const line of itemLines) {
      doc.text(`• ${line}`, 32, y, { width: 296 });
      y = doc.y + 4;
    }
    const boxHeight = Math.max(36, y - boxStart + 6);
    doc
      .roundedRect(24, boxStart, 312, boxHeight, 6)
      .strokeColor("#e7e2db")
      .lineWidth(1)
      .stroke();

    y = boxStart + boxHeight + 18;

    // Total box
    doc.roundedRect(24, y, 312, 48, 8).fill("#e4f6ec");
    doc.fillColor("#1c8f4e").font("Helvetica-Bold").fontSize(11).text("TOTAL BILL", 38, y + 17);
    doc.fillColor("#1c8f4e").font("Helvetica-Bold").fontSize(18).text(amountStr, 24, y + 13, {
      width: 298,
      align: "right",
    });

    y += 70;
    doc.strokeColor("#e7e2db").dash(3, { space: 3 }).moveTo(24, y).lineTo(336, y).stroke();
    doc.undash();

    doc
      .fillColor("#7a7268")
      .font("Helvetica")
      .fontSize(9.5)
      .text("Thank you for shopping with us!", 24, y + 14, { width: 312, align: "center" });
    doc
      .fontSize(8)
      .text("Powered by Smart POS", 24, y + 30, { width: 312, align: "center" });

    doc.end();
  });
}
