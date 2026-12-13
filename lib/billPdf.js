import PDFDocument from "pdfkit";
import { getShopInfo } from "@/lib/shops";

const fmtRs = (n) => `Rs ${Math.round(Number(n || 0)).toLocaleString("en-PK")}`;

export function buildBillPdf(order, shopPhone = "", shopSetting = null) {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({
      size: [360, 560],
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
    const displayShopName = shopSetting?.shopName || shopInfo.shopName;
    const displayPhone = shopSetting?.phone || shopPhone || "";
    const displayAddress = shopSetting?.address || "";
    const footerText = shopSetting?.receiptFooter || "Thank you for shopping with us!";

    const shortId = String(order._id || "").slice(-6).toUpperCase();
    const createdStr = new Date(order.createdAt || Date.now()).toLocaleString("en-PK", {
      dateStyle: "medium",
      timeStyle: "short",
    });
    const statusText = String(order.status || "pending").toUpperCase();
    const paymentLabel = order.paymentType === "udhaar" ? "UDHAAR (CREDIT)" : "CASH";

    const discount = Number(order.discount || 0);
    const deliveryFee = Number(order.deliveryFee || 0);
    const totalAmount = Number(order.totalAmount || 0);
    const subtotal =
      Number(order.subtotal || 0) > 0
        ? Number(order.subtotal)
        : Math.max(0, totalAmount + discount - deliveryFee);

    // Header banner
    const headerH = displayAddress ? 96 : 82;
    doc.rect(0, 0, 360, headerH).fill("#d9381e");
    doc.fillColor("#ffffff").font("Helvetica-Bold").fontSize(17).text(displayShopName, 24, 18, {
      width: 312,
      align: "center",
    });
    if (displayPhone) {
      doc.font("Helvetica").fontSize(9.5).text(`Phone / WhatsApp: ${displayPhone}`, 24, 42, {
        width: 312,
        align: "center",
      });
    }
    if (displayAddress) {
      doc.font("Helvetica").fontSize(8.5).text(displayAddress, 24, displayPhone ? 58 : 44, {
        width: 312,
        align: "center",
      });
    }

    // Receipt meta block
    let y = headerH + 16;
    doc.fillColor("#1f1b16").font("Helvetica-Bold").fontSize(12).text("ORDER INVOICE / BILL", 24, y);
    doc
      .fillColor(statusText === "COMPLETED" ? "#1c8f4e" : statusText === "CANCELLED" ? "#b32b15" : "#b86e00")
      .font("Helvetica-Bold")
      .fontSize(10)
      .text(statusText, 24, y + 2, { width: 312, align: "right" });

    y += 22;
    doc.strokeColor("#e7e2db").lineWidth(1).moveTo(24, y).lineTo(336, y).stroke();
    y += 10;

    const metaRows = [
      ["Receipt #", shortId],
      ["Date & Time", createdStr],
      ["Channel", order.source === "whatsapp" ? "WhatsApp Order" : "Counter / Walk-in"],
      ["Payment", paymentLabel],
      ...(order.customerPhone ? [["Customer", order.customerPhone]] : []),
    ];

    for (const [k, v] of metaRows) {
      doc.fillColor("#7a7268").font("Helvetica").fontSize(9.5).text(k, 24, y);
      doc
        .fillColor(k === "Payment" && order.paymentType === "udhaar" ? "#b86e00" : "#1f1b16")
        .font("Helvetica-Bold")
        .fontSize(9.5)
        .text(String(v), 24, y, { width: 312, align: "right" });
      y += 17;
    }

    y += 5;
    doc.strokeColor("#e7e2db").lineWidth(1).moveTo(24, y).lineTo(336, y).stroke();
    y += 12;

    // Items box
    doc.fillColor("#7a7268").font("Helvetica-Bold").fontSize(9).text("ITEMS / DETAILS", 24, y);
    y += 14;

    const itemsList = String(order.itemsSummary || "")
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);

    const boxStart = y - 4;
    const itemLines = itemsList.length ? itemsList : [String(order.itemsSummary || "Order items")];
    doc.fillColor("#1f1b16").font("Helvetica").fontSize(10);
    for (const line of itemLines) {
      doc.text(`• ${line}`, 32, y, { width: 296 });
      y = doc.y + 4;
    }
    const boxHeight = Math.max(34, y - boxStart + 6);
    doc
      .roundedRect(24, boxStart, 312, boxHeight, 6)
      .strokeColor("#e7e2db")
      .lineWidth(1)
      .stroke();

    y = boxStart + boxHeight + 14;

    // Price breakdown if discount or deliveryFee is present
    if (discount > 0 || deliveryFee > 0) {
      doc.fillColor("#7a7268").font("Helvetica").fontSize(9.5).text("Subtotal", 28, y);
      doc.fillColor("#1f1b16").font("Helvetica-Bold").fontSize(9.5).text(fmtRs(subtotal), 24, y, {
        width: 308,
        align: "right",
      });
      y += 16;

      if (discount > 0) {
        doc.fillColor("#7a7268").font("Helvetica").fontSize(9.5).text("Discount", 28, y);
        doc.fillColor("#1c8f4e").font("Helvetica-Bold").fontSize(9.5).text(`- ${fmtRs(discount)}`, 24, y, {
          width: 308,
          align: "right",
        });
        y += 16;
      }

      if (deliveryFee > 0) {
        doc.fillColor("#7a7268").font("Helvetica").fontSize(9.5).text("Delivery Charges", 28, y);
        doc.fillColor("#1f1b16").font("Helvetica-Bold").fontSize(9.5).text(`+ ${fmtRs(deliveryFee)}`, 24, y, {
          width: 308,
          align: "right",
        });
        y += 16;
      }
      y += 4;
    }

    // Total box
    doc.roundedRect(24, y, 312, 46, 8).fill("#e4f6ec");
    doc.fillColor("#1c8f4e").font("Helvetica-Bold").fontSize(11).text("GRAND TOTAL", 38, y + 16);
    doc.fillColor("#1c8f4e").font("Helvetica-Bold").fontSize(18).text(fmtRs(totalAmount), 24, y + 12, {
      width: 298,
      align: "right",
    });

    y += 62;
    doc.strokeColor("#e7e2db").dash(3, { space: 3 }).moveTo(24, y).lineTo(336, y).stroke();
    doc.undash();

    doc
      .fillColor("#7a7268")
      .font("Helvetica")
      .fontSize(9.5)
      .text(footerText, 24, y + 12, { width: 312, align: "center" });
    doc
      .fontSize(8)
      .text("Powered by Smart POS", 24, y + 28, { width: 312, align: "center" });

    doc.end();
  });
}
