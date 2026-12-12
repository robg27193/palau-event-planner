import type { Metadata } from "next";
import "./globals.css";
import NavBar from "./nav-bar";

export const metadata: Metadata = {
  title: "Palau Event Planner",
  description:
    "Plan funerals, first-birth ceremonies, ocheraol and other Palauan events: budget, contributions and family history in one place.",
};

// Applies a saved light/dark choice before first paint so the page doesn't flash.
const themeScript = `try{var t=localStorage.getItem("theme");if(t==="light"||t==="dark")document.documentElement.dataset.theme=t}catch(e){}`;

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body>
        <NavBar />
        {children}
        <footer className="site-footer no-print">Made for MIS325 · Sample vendor prices are estimates</footer>
      </body>
    </html>
  );
}
