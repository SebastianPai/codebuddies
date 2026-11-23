"use client";

import { createContext, useContext } from "react";

// Datos que el layout (servidor) ya trajo de la API para que la primera
// pintada de la página salga con contenido en el HTML: sin esto Google y
// AdSense veían solo "Cargando…", porque las páginas de curso y lección
// cargan todo en un useEffect. La página igual vuelve a pedir los datos en
// el navegador (idioma del usuario, progreso, sesión) y los reemplaza.
const InitialDataContext = createContext<unknown>(null);

export function InitialDataProvider({
  value,
  children,
}: {
  value: unknown;
  children: React.ReactNode;
}) {
  return <InitialDataContext.Provider value={value}>{children}</InitialDataContext.Provider>;
}

export function useInitialData<T>(): T | null {
  return useContext(InitialDataContext) as T | null;
}
