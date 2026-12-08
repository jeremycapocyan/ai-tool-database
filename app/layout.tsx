import type { Metadata } from "next";
import "./globals.css";
import "./brand.css";
import "./client-workspace.css";
export const metadata: Metadata = { title: "Client Database | Centex Insurance Solutions", description: "Manage client profiles, policies, renewals, quotes, and documents." };
export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en"><body>{children}</body></html>;
}
