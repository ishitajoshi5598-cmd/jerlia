import { Header } from "./Header";
import { Footer } from "./Footer";
import { useLocation } from "react-router";

export function Layout({ children }: { children: React.ReactNode }) {
  const { pathname } = useLocation();
  return (
    <div className="min-h-screen flex flex-col bg-paper text-ink-900">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:absolute focus:top-3 focus:left-3 focus:z-[60] focus:border focus:border-ink-900 focus:bg-paper focus:px-4 focus:py-3 focus:text-ink-900"
      >
        Skip to content
      </a>
      <Header />
      <div id="main-content" className="flex-1">
        <div key={pathname} className="page-enter">
          {children}
        </div>
      </div>
      <Footer />
    </div>
  );
}
