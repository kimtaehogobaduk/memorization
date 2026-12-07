// Minimal Express-like request/response so the original route handlers run unchanged.
export interface Request {
  headers: Record<string, string | undefined>;
  // deno-lint-ignore no-explicit-any
  body: any;
  params: Record<string, string>;
  query: Record<string, string>;
}

export class Response {
  statusCode = 200;
  headers: Record<string, string> = {};
  bodyText: string | null = null;
  status(code: number) { this.statusCode = code; return this; }
  setHeader(name: string, value: string) { this.headers[name] = value; return this; }
  json(payload: unknown) { this.headers["Content-Type"] = "application/json"; this.bodyText = JSON.stringify(payload); return this; }
  end() { return this; }
  send(text: string) { this.bodyText = text; return this; }
}
