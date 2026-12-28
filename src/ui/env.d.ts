// Tipos mínimos para React: @types/react não está disponível offline neste ambiente.
// Mantém a checagem estrita do nosso código; os tipos do React ficam como any.
declare module 'react' {
  export function useState<T>(init: T | (() => T)): [T, (v: T | ((p: T) => T)) => void];
  export function useEffect(fn: () => void | (() => void), deps?: unknown[]): void;
  export function useRef<T>(init: T): { current: T };
  export function useCallback<T extends (...a: never[]) => unknown>(fn: T, deps: unknown[]): T;
  export function useMemo<T>(fn: () => T, deps: unknown[]): T;
  export const StrictMode: any;
  export function createElement(tipo: any, props?: any, ...filhos: any[]): any;
  export type ReactNode = any;
}
declare module 'react/jsx-runtime' {
  export const jsx: any;
  export const jsxs: any;
  export const Fragment: any;
}
declare module 'react-dom/client' {
  export function createRoot(el: Element): { render(node: any): void; unmount(): void };
}
declare module 'react-dom/server' {
  export function renderToStaticMarkup(node: any): string;
}
declare namespace JSX {
  interface IntrinsicElements { [name: string]: any }
  type Element = any;
}
declare module '*.png' { const url: string; export default url }
