/**
 * A small Google Drive REST v3 client (only what Palimpsest needs). It works with the `drive.file` permission:
 * it sees only files this app created. Files are found by their `appProperties`, not by name, so people can rename
 * or move them in Drive.
 */

export type FetchFn = (url: string, init?: RequestInit) => Promise<Response>;

export interface DriveFile {
  id: string;
  name: string;
  version?: string;
  modifiedTime?: string;
  parents?: string[];
  appProperties?: Record<string, string>;
  trashed?: boolean;
}

/** The access token is missing or expired: sign in to Google again. */
export class AuthError extends Error {
  constructor() {
    super('Signed out of Google');
  }
}

/** Drive answered with an error (or couldn't be reached: status 0). */
export class DriveError extends Error {
  /** Google's short name for the cause, such as "storageQuotaExceeded". */
  constructor(public status: number, message: string, public reason = '') {
    super(message);
  }
  /** Nothing is wrong, it just can't be done right now: no connection, too many requests, or trouble at Google. */
  get passing(): boolean {
    return this.status === 0 || this.status === 429 || this.status >= 500 || /rateLimitExceeded/i.test(this.reason);
  }
}

/** Google's own words and reason from an error answer. */
async function errorFrom(res: Response): Promise<DriveError> {
  const text = await res.text().catch(() => '');
  try {
    const { error } = JSON.parse(text) as { error: { message?: string; errors?: { reason?: string }[] } };
    return new DriveError(res.status, error.message ?? '', error.errors?.[0]?.reason ?? '');
  } catch {
    return new DriveError(res.status, text.slice(0, 200));
  }
}

/** What to tell the user about an error that won't pass by itself. */
export function explain(e: unknown): string {
  if (!(e instanceof DriveError)) return 'Something went wrong while saving to your Drive.';
  switch (e.reason) {
    case 'storageQuotaExceeded': return 'Your Google Drive is full.';
    case 'accessNotConfigured': {
      const project = /project (\d+)/.exec(e.message)?.[1];
      return `Google Drive access is switched off for this app${project ? ` (Google project ${project})` : ''}.`;
    }
    case 'insufficientPermissions': return 'Palimpsest isn’t allowed to use your Drive. Sign out, sign in again, and keep the Google Drive box ticked.';
    default: return `Google Drive says: ${e.message.replace(/https?:\S+/g, '').trim() || 'no reason given'} (${[e.status, e.reason].filter(Boolean).join(', ')})`;
  }
}

const API = 'https://www.googleapis.com/drive/v3';
const UPLOAD = 'https://www.googleapis.com/upload/drive/v3';
const FIELDS = 'id,name,version,modifiedTime,parents,appProperties,trashed';
export const FOLDER = 'application/vnd.google-apps.folder';
/** Bigger files use a resumable upload (multipart is meant for up to 5 MB). */
export const RESUMABLE_OVER = 4 * 1024 * 1024;

export class Drive {
  constructor(private fetchFn: FetchFn, private token: () => string | null) {}

  private async call(url: string, init: RequestInit = {}): Promise<Response> {
    const t = this.token();
    if (!t) throw new AuthError();
    let res: Response;
    try {
      res = await this.fetchFn(url, { ...init, headers: { ...(init.headers as Record<string, string>), Authorization: `Bearer ${t}` } });
    } catch (e) {
      throw new DriveError(0, e instanceof Error ? e.message : 'Network error');
    }
    if (res.status === 401) throw new AuthError();
    if (!res.ok) throw await errorFrom(res);
    return res;
  }

  /** Files matching a Drive query (all pages). */
  async find(q: string): Promise<DriveFile[]> {
    const out: DriveFile[] = [];
    let page: string | undefined;
    do {
      const u = new URLSearchParams({ q, fields: `nextPageToken,files(${FIELDS})`, pageSize: '200', spaces: 'drive' });
      if (page) u.set('pageToken', page);
      const r = (await (await this.call(`${API}/files?${u}`)).json()) as { files?: DriveFile[]; nextPageToken?: string };
      out.push(...(r.files ?? []));
      page = r.nextPageToken;
    } while (page);
    return out;
  }

  async get(id: string): Promise<DriveFile> {
    return (await this.call(`${API}/files/${encodeURIComponent(id)}?fields=${FIELDS}`)).json();
  }

  async createFolder(name: string, parent: string | null, appProperties: Record<string, string>): Promise<DriveFile> {
    const meta = { name, mimeType: FOLDER, appProperties, ...(parent ? { parents: [parent] } : {}) };
    return (await this.call(`${API}/files?fields=${FIELDS}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(meta) })).json();
  }

  /** Change a file's metadata (name, trashed, …). */
  async patch(id: string, meta: Record<string, unknown>): Promise<DriveFile> {
    return (await this.call(`${API}/files/${encodeURIComponent(id)}?fields=${FIELDS}`, {
      method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(meta),
    })).json();
  }

  /** Move to the Drive trash (it can still be restored from there). */
  trash(id: string): Promise<DriveFile> {
    return this.patch(id, { trashed: true });
  }

  /** Create (no id) or replace a file's content, with metadata, in one multipart request. */
  async write(id: string | undefined, meta: Record<string, unknown>, body: Blob): Promise<DriveFile> {
    if (body.size > RESUMABLE_OVER) return this.writeResumable(id, meta, body);
    const boundary = `pal${Math.random().toString(36).slice(2)}`;
    const head = `--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify(meta)}\r\n--${boundary}\r\nContent-Type: ${body.type || 'application/octet-stream'}\r\n\r\n`;
    const multipart = new Blob([head, body, `\r\n--${boundary}--`], { type: `multipart/related; boundary=${boundary}` });
    const url = id
      ? `${UPLOAD}/files/${encodeURIComponent(id)}?uploadType=multipart&fields=${FIELDS}`
      : `${UPLOAD}/files?uploadType=multipart&fields=${FIELDS}`;
    return (await this.call(url, { method: id ? 'PATCH' : 'POST', headers: { 'Content-Type': `multipart/related; boundary=${boundary}` }, body: multipart })).json();
  }

  /** Large files (clips over 4 MB): start a resumable session, then send the bytes in one request. */
  private async writeResumable(id: string | undefined, meta: Record<string, unknown>, body: Blob): Promise<DriveFile> {
    const url = id ? `${UPLOAD}/files/${encodeURIComponent(id)}?uploadType=resumable&fields=${FIELDS}` : `${UPLOAD}/files?uploadType=resumable&fields=${FIELDS}`;
    const start = await this.call(url, {
      method: id ? 'PATCH' : 'POST',
      headers: { 'Content-Type': 'application/json; charset=UTF-8', 'X-Upload-Content-Type': body.type || 'application/octet-stream' },
      body: JSON.stringify(meta),
    });
    const session = start.headers.get('Location');
    if (!session) throw new DriveError(0, 'Google Drive did not start the upload.');
    return (await this.call(session, { method: 'PUT', body })).json();
  }

  async download(id: string): Promise<Blob> {
    return (await this.call(`${API}/files/${encodeURIComponent(id)}?alt=media`)).blob();
  }
}
