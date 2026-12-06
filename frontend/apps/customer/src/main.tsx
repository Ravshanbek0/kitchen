import { createI18n } from "@qozon/i18n";
import "@qozon/ui/tokens.css";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { I18nextProvider } from "react-i18next";
import { BrowserRouter } from "react-router-dom";

import { App } from "./App";

// Per-app constants (the only thing that differs between the four apps).
const APP_NAME = "customer";
const APP_THEME: "light" | "dark" = "light";

document.documentElement.dataset.theme = APP_THEME;

const i18n = createI18n();
const queryClient = new QueryClient();

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <I18nextProvider i18n={i18n}>
      <QueryClientProvider client={queryClient}>
        <BrowserRouter>
          <App appName={APP_NAME} />
        </BrowserRouter>
      </QueryClientProvider>
    </I18nextProvider>
  </StrictMode>,
);
