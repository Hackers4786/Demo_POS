import "./globals.css";

export const metadata = {
  title: "Smart POS – WhatsApp Orders",
  description: "WhatsApp-to-POS dashboard for medical, dairy, general and retail shops",
};

export const viewport = { width: "device-width", initialScale: 1 };

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
