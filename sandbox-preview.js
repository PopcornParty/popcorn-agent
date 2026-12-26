const PREVIEW_DIAGNOSTICS = `(()=>{let sent=0;const send=(kind,message)=>{if(sent>=30)return;sent++;try{parent.postMessage({__popcornPreview:true,kind,message:String(message).slice(0,600)},'*')}catch{}};window.addEventListener('error',event=>send('error',(event.message||'Runtime error')+(event.lineno?' (line '+event.lineno+')':'')));window.addEventListener('unhandledrejection',event=>{let reason=event.reason;send('error',reason&&reason.message?reason.message:String(reason||'Unhandled promise rejection'))});for(const kind of ['error','warn']){const original=console[kind].bind(console);console[kind]=(...args)=>{send(kind,args.map(value=>{try{return typeof value==='string'?value:String(value)}catch{return '[unreadable]'}}).join(' '));original(...args)}}})();`;

const PREVIEW_CSP = "default-src 'none'; script-src 'unsafe-inline' https://cdn.jsdelivr.net/npm/three@*/ https://unpkg.com/three@*/; style-src 'unsafe-inline'; img-src data: blob:; font-src data:; media-src data: blob:; connect-src 'none'; object-src 'none'; base-uri 'none'; form-action 'none'";
const MAX_ASSET_CHARS = 200000;

function safePath(path, htmlPath) {
  if (typeof path !== 'string' || !path || path.startsWith('/') || path.startsWith('//') || path.includes('\\') || /^[a-z][a-z0-9+.-]*:/i.test(path)) return null;
  let decoded;
  try { decoded = decodeURIComponent(path.split(/[?#]/,1)[0]); } catch { return null; }
  const parts = htmlPath.split('/').slice(0,-1);
  for (const part of decoded.split('/')) {
    if (!part || part === '.') continue;
    if (part === '..') { if (!parts.length) return null; parts.pop(); }
    else parts.push(part);
  }
  return parts.join('/');
}

function attribute(tag, name) {
  const escaped = name.replace(/[.*+?^$()|[\]\\]/g, '\\$&');
  const match = tag.match(new RegExp("\\b" + escaped + "\\s*=\\s*(?:\"([^\"]*)\"|'([^']*)'|([^\\s>]+))",'i'));
  return match ? (match[1] ?? match[2] ?? match[3] ?? '') : null;
}

function toDataUrl(path, content) {
  if (typeof content !== 'string' || content.length > MAX_ASSET_CHARS) return null;
  const ext = path.split('.').pop().toLowerCase();
  const mime = ({png:'image/png',jpg:'image/jpeg',jpeg:'image/jpeg',gif:'image/gif',webp:'image/webp',svg:'image/svg+xml',avif:'image/avif'})[ext];
  if (!mime) return null;
  const bytes = new TextEncoder().encode(content);
  let binary = '';
  for (let i=0;i<bytes.length;i+=0x8000) binary += String.fromCharCode(...bytes.subarray(i,i+0x8000));
  return 'data:' + mime + ';base64,' + btoa(binary);
}

export function buildSandboxedPreviewDocument(html, files = [], htmlPath = 'index.html') {
  if (typeof html !== 'string') throw new TypeError('Preview HTML must be a string.');
  if (html.length > MAX_ASSET_CHARS) throw new Error('HTML preview is limited to 200,000 characters.');
  if (!Array.isArray(files) || files.length > 20) throw new Error('Preview accepts at most 20 proposed files.');
  const assets = new Map();
  for (const file of files) {
    if (!file || typeof file.path !== 'string' || typeof file.content !== 'string') continue;
    if (file.content.length > MAX_ASSET_CHARS) continue;
    assets.set(file.path.replace(/^\.\//,''),file.content);
  }
  const resolveAsset = (value, fromPath = htmlPath) => {
    const path = safePath(value,fromPath);
    const content = path ? assets.get(path) : undefined;
    return typeof content === 'string' ? {path,content} : null;
  };
  const resolve = value => resolveAsset(value)?.content;
  const bundleCss = (css, cssPath, stack = []) => {
    if (stack.includes(cssPath) || stack.length > 10) return '';
    const nextStack = [...stack,cssPath];
    let output = css.replace(/@import\s+(?:url\(\s*)?(['"])([^'"]+)\1\s*\)?\s*;/gi,(whole,quote,url) => {
      const imported = resolveAsset(url,cssPath);
      if (!imported || !/\.css$/i.test(imported.path)) return whole;
      return bundleCss(imported.content,imported.path,nextStack);
    });
    output = output.replace(/url\(\s*(?:"([^"]*)"|'([^']*)'|([^)]*))\s*\)/gi,(whole,doubleQuoted,singleQuoted,bare) => {
      const url = (doubleQuoted ?? singleQuoted ?? bare ?? '').trim();
      if (!url || /^(?:data:|blob:|https?:|#|\/\/)/i.test(url)) return whole;
      const asset = resolveAsset(url,cssPath);
      const dataUrl = asset && toDataUrl(asset.path,asset.content);
      return dataUrl ? 'url("' + dataUrl + '")' : whole;
    });
    return output;
  };
  let body = html
    .replace(/<!doctype\b[^>]*>/gi,'')
    .replace(/<\/?(?:html|head|body)\b[^>]*>/gi,'')
    .replace(/<meta\b[^>]*http-equiv\s*=\s*["']?refresh["']?[^>]*>/gi,'')
    .replace(/<meta\b[^>]*http-equiv\s*=\s*["']?content-security-policy["']?[^>]*>/gi,'')
    .replace(/<base\b[^>]*>/gi,'');

  body = body.replace(/<link\b[^>]*>/gi, tag => {
    if (!/\brel\s*=\s*["']?stylesheet/i.test(tag)) return tag;
    const href = attribute(tag,'href');
    const css = href && resolve(href);
    return typeof css === 'string' ? '<style>' + bundleCss(css,safePath(href,htmlPath)).replace(/<\/style/gi,'<\\/style') + '</style>' : tag;
  });
  body = body.replace(/<script\b([^>]*)>([\s\S]*?)<\/script\s*>/gi, (whole, attrs) => {
    const src = attribute('<script ' + attrs + '>','src');
    if (!src || /\btype\s*=\s*["']?module/i.test(attrs)) return whole;
    const local = resolve(src);
    if (typeof local !== 'string') return whole;
    const safeCode = local.replace(/<\/script/gi,'<\\/script');
    const cleanAttrs = attrs.replace(/\s+src\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/i,'');
    return '<script' + (cleanAttrs.trim() ? ' ' + cleanAttrs.trim() : '') + '>' + safeCode + '</script>';
  });
  body = body.replace(/<img\b[^>]*>/gi, tag => {
    const src = attribute(tag,'src');
    if (!src || /^(?:data:|blob:|https?:|#)/i.test(src)) return tag;
    const path = safePath(src,htmlPath);
    const content = path && assets.get(path);
    const dataUrl = path && typeof content === 'string' ? toDataUrl(path,content) : null;
    if (!dataUrl) return tag;
    return tag.replace(/(\bsrc\s*=\s*)(?:"[^"]*"|'[^']*'|[^\s>]+)/i, '$1"' + dataUrl + '"');
  });

  const policy = '<meta http-equiv="Content-Security-Policy" content="' + PREVIEW_CSP + '">';
  return '<!doctype html><html><head>' + policy + '<script>' + PREVIEW_DIAGNOSTICS + '</script></head><body>' + body + '</body></html>';
}
