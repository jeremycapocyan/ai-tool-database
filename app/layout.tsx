import type { Metadata } from "next";
import "./globals.css";
import "./brand.css";
import "./client-workspace.css";
export const metadata: Metadata = { title: "Coverage Copilot | Centex Insurance Solutions", description: "A clearer view of your insurance. Review policy documents, explore Centex partner carriers, and compare coverage and pricing." };
export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en"><body>{children}</body></html>;
}
