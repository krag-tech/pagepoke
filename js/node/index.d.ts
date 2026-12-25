export type Places = { email: string; parts: Record<string, string>; pages: Record<string, { address: string; draft: boolean; shown: string[] }> };
export type Config = {
  content?: string; public?: string; parts?: Record<string, string>;
  look?: Record<string, { label: string; css?: string; text?: string; choices?: Record<string, string> }>;
  fields?: Record<string, { label: string; kind?: 'email' | 'https'; optional?: boolean }>;
  switches?: Record<string, string>; reserved?: string[];
};
export class EditError extends Error {}
export class Behind extends EditError {}
export class Site {
  constructor(root: string, config?: Config | string);
  change(request: unknown): Record<string, unknown>;
  state(page?: string): Record<string, unknown>;
  forwards(): Record<string, string>;
}
type Middleware = (req: any, res: any, next?: any) => unknown;
export function serve(site: Site, options?: { path?: string; allow?: (req: any) => boolean | Promise<boolean> }): Middleware;
export function forward(site: Site, options?: { lasting?: boolean }): Middleware;
export function goodLink(url: string): boolean;
export function goodTarget(to: unknown, parts: Record<string, string>): boolean;
export function split(to: string): { page: string; part?: string } | null;
export function slash(address: string): string;
export function place(to: string, places: Places, here: string): { href: string; gone: boolean };
export function rich(text: string, find?: (to: string) => string | null): string;
type Marks = Record<string, string>;
export class Page {
  readonly id: string; readonly data: any; readonly site: any; readonly editing: boolean;
  get(where: string): any;
  each(where: string): string[];
  rich(where: string): string;
  parts(): string[];
  menu(): { at: string; label: string; href: string; gone: boolean; current: boolean }[];
  edit(where: string): Marks; editRich(where: string): Marks; item(where: string): Marks; photo(where: string): Marks;
  part(name: string): Marks; link(where: string): Marks & { href: string }; html(): Marks;
}
export function openPage(site: Site, address: string | undefined, options?: { editing?: boolean }): Page | null;
export function allPages(site: Site, options?: { editing?: boolean }): { id: string; address: string; name: string }[];
export function attributes(marks: Marks): string;
