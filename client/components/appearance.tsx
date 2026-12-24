"use client";

import { createContext, useContext, useSyncExternalStore } from "react";

type Preference = "system" | "light" | "dark";
type Theme = "light" | "dark";
const STORAGE_KEY = "sevenco.theme.v1";
const AppearanceContext = createContext<{ preference: Preference; setPreference: (value: Preference) => void } | null>(null);

function readPreference(): Preference {
  try {
    const value = localStorage.getItem(STORAGE_KEY);
    return value === "light" || value === "dark" ? value : "system";
  } catch { return "system"; }
}
function applyPreference(preference: Preference): Theme {
  const theme = preference === "system"
    ? (window.matchMedia("(prefers-color-scheme: light)").matches ? "light" : "dark")
    : preference;
  document.documentElement.dataset.theme = theme;
  return theme;
}

let sessionPreference: Preference | undefined;
function snapshot(): Preference { return sessionPreference ?? readPreference(); }
function subscribe(notify: () => void) {
  const media = window.matchMedia("(prefers-color-scheme: light)");
  const update = () => { applyPreference(snapshot()); notify(); };
  const onStorage = (event: StorageEvent) => {
    if (event.key !== STORAGE_KEY && event.key !== null) return;
    sessionPreference = undefined;
    update();
  };
  media.addEventListener("change", update);
  window.addEventListener("storage", onStorage);
  window.addEventListener("sevenco:appearance", update);
  applyPreference(snapshot());
  return () => { media.removeEventListener("change", update); window.removeEventListener("storage", onStorage); window.removeEventListener("sevenco:appearance", update); };
}
function setPreference(value: Preference) {
  sessionPreference = value;
  try {
    if (value === "system") localStorage.removeItem(STORAGE_KEY);
    else localStorage.setItem(STORAGE_KEY, value);
  } catch { /* The preference still applies for this visit. */ }
  applyPreference(value);
  window.dispatchEvent(new Event("sevenco:appearance"));
}
export function AppearanceProvider({ children }: { children: React.ReactNode }) {
  const preference = useSyncExternalStore(subscribe, snapshot, () => "system" as Preference);
  return <AppearanceContext.Provider value={{ preference, setPreference }}>{children}</AppearanceContext.Provider>;
}

export function AppearanceControl({ id }: { id: string }) {
  const appearance = useContext(AppearanceContext);
  if (!appearance) return null;
  return (
    <div className="appearance-control">
      <label htmlFor={id}>Appearance</label>
      <select id={id} value={appearance.preference} onChange={(event) => appearance.setPreference(event.target.value as Preference)}>
        <option value="system">System</option>
        <option value="light">Light</option>
        <option value="dark">Dark</option>
      </select>
    </div>
  );
}
