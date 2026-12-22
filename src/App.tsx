import { Settings, TrainFront } from "lucide-react";
import { BrowserRouter, Link, Route, Routes } from "react-router-dom";
import { ThemeToggle } from "@/components/theme-toggle";
import { Button } from "@/components/ui/button";
import { ThemeProvider } from "@/hooks/use-theme";
import { SearchPage } from "@/pages/SearchPage";
import { SettingsPage } from "@/pages/SettingsPage";

export default function App() {
  return (
    <ThemeProvider>
      <BrowserRouter basename={import.meta.env.BASE_URL}>
        <div className="flex min-h-dvh flex-col bg-background text-foreground">
          <header className="bg-sky pt-[env(safe-area-inset-top)]">
            <div className="flex min-h-14 flex-wrap items-center justify-end pr-[max(0.25rem,env(safe-area-inset-right))] pl-[max(var(--gutter),env(safe-area-inset-left))] lg:min-h-16 lg:px-[max(1.5rem,calc(50%-33.75rem))]">
              <Link
                to="/"
                className="mr-auto flex min-h-12 items-center gap-2 rounded-xl text-[1.375rem]/7 font-[750]"
              >
                <TrainFront className="size-6" />
                Prevoz
              </Link>
              <Button asChild variant="ghost" size="icon">
                <Link to="/settings" aria-label="Podešavanja">
                  <Settings />
                </Link>
              </Button>
              <ThemeToggle />
            </div>
          </header>

          {/* Pages set their own width and gutters. */}
          <main className="flex flex-1 flex-col">
            <Routes>
              <Route path="/" element={<SearchPage />} />
              <Route path="/settings" element={<SettingsPage />} />
            </Routes>
          </main>
        </div>
      </BrowserRouter>
    </ThemeProvider>
  );
}
