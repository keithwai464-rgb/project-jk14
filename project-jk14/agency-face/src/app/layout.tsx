import type { ReactNode } from "react";

/** Entire app is dynamic: no DB or env-dependent work during `next build`. */
export const dynamic = "force-dynamic";
export const revalidate = 0;
export const fetchCache = "force-no-store";

export const metadata = {
  title: process.env.NEXT_PUBLIC_APP_NAME ?? "Project JK14",
  description: "Ghost Agency — vetted car rental leads in Nairobi"
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body
        style={{
          margin: 0,
          fontFamily:
            "ui-sans-serif, system-ui, -apple-system, Segoe UI, Roboto, Helvetica, Arial",
          background: "#0b0f1a",
          color: "#e8eefc"
        }}
      >
        {children}
      </body>
    </html>
  );
}

