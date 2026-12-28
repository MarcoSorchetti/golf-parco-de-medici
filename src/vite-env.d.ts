/// <reference types="vite/client" />
declare module 'node:child_process' {
  export function execSync(command: string, options?: {stdio?: string[]}): {toString(): string};
}
