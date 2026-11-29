import type { Metadata, Viewport } from "next";
import "./finanzas.css";

export const metadata: Metadata = {
  title: "Mi Finanzas · Sofymar",
  description: "Mis finanzas personales: ingresos, gastos, calendario, presupuestos y ahorros.",
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  themeColor: "#F4F1E8",
};

export default function FinanzasLayout({ children }: { children: React.ReactNode }) {
  return children;
}
