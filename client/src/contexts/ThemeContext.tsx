import { useEffect, type PropsWithChildren } from "react";
export function ThemeProvider({ children, defaultTheme = "dark" }: PropsWithChildren<{ defaultTheme?: "dark" | "light" }>) { useEffect(() => { document.documentElement.classList.toggle("dark", defaultTheme === "dark"); }, [defaultTheme]); return children; }
