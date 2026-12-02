"use client";

import { ThemeProvider as NextThemesProvider } from "next-themes";

// Wraps next-themes so the whole app can toggle .dark on <html>.
// Dark is the default; system preference is intentionally ignored.
export function ThemeProvider({ children }) {
  return (
    <NextThemesProvider
      attribute="class"
      defaultTheme="dark"
      enableSystem={false}
      disableTransitionOnChange
    >
      {children}
    </NextThemesProvider>
  );
}
