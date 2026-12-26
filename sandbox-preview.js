const PREVIEW_CSP = "default-src 'none'; script-src 'unsafe-inline' https://cdn.jsdelivr.net/npm/three@*/ https://unpkg.com/three@*/; style-src 'unsafe-inline'; img-src data: blob:; font-src data:; media-src data: blob:; connect-src 'none'; object-src 'none'; base-uri 'none'; form-action 'none'";

export function buildSandboxedPreviewDocument(html) {
  if (typeof html !== 'string') throw new TypeError('Preview HTML must be a string.');
  if (html.length > 200000) throw new Error('HTML preview is limited to 200,000 characters.');
  // Rebuild the document shell so no executable content can appear before the policy.
  const body = html
    .replace(/<!doctype\b[^>]*>/gi,'')
    .replace(/<\/?(?:html|head|body)\b[^>]*>/gi,'')
    .replace(/<meta\b[^>]*http-equiv\s*=\s*["']?refresh["']?[^>]*>/gi,'')
    .replace(/<meta\b[^>]*http-equiv\s*=\s*["']?content-security-policy["']?[^>]*>/gi,'')
    .replace(/<base\b[^>]*>/gi,'');
  const policy = '<meta http-equiv="Content-Security-Policy" content="' + PREVIEW_CSP + '">';
  return '<!doctype html><html><head>' + policy + '</head><body>' + body + '</body></html>';
}
