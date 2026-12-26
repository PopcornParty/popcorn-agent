import { spawnSync } from 'node:child_process';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { extname, join } from 'node:path';

const SAFE_PATH = /^(?!\/)(?!.*(?:^|\/)\.\.(?:\/|$))[A-Za-z0-9_./@+-]+$/;
const JS_EXTENSIONS = new Set(['.js','.mjs','.cjs']);

export async function validateProposals(proposals, options = {}) {
  const maxFiles = Number.isInteger(options.maxFiles) ? options.maxFiles : 20;
  const maxFileChars = Number.isInteger(options.maxFileChars) ? options.maxFileChars : 20000;
  const maxTotalChars = Number.isInteger(options.maxTotalChars) ? options.maxTotalChars : 400000;
  const errors = [];
  const checks = [];
  const warnings = [];
  if (!Array.isArray(proposals)) return {ok:false,checked:0,errors:['Proposals must be an array.'],warnings};
  if (proposals.length > maxFiles) errors.push('Too many proposed files: maximum is ' + maxFiles + '.');
  const seen = new Set();
  const seenWindows = new Map();
  const validItems = [];
  let totalChars = 0;
  for (const item of proposals) {
    if (!item || typeof item.path !== 'string' || !SAFE_PATH.test(item.path) || item.path.includes('\\') || item.path.length >= 240) {
      errors.push('Invalid or unsafe proposed file path: ' + String(item && item.path));
      continue;
    }
    const segments = item.path.split('/');
    if (segments.some(part => !part || part === '.' || part === '..' || part.endsWith('.') || /^(con|prn|aux|nul|com[1-9]|lpt[1-9])(?:\\..*)?$/i.test(part))) {
      errors.push('Invalid or Windows-incompatible path segment in proposed file path: ' + item.path);
      continue;
    }
    if (seen.has(item.path)) {
      errors.push('Duplicate proposed file path: ' + item.path);
      continue;
    }
    seen.add(item.path);
    const pathSegments = item.path.split('/');
    let windowsCollision = false;
    for (let index=0; index<pathSegments.length; index++) {
      const prefix = pathSegments.slice(0,index+1).join('/');
      const windowsKey = prefix.toLowerCase();
      if (seenWindows.has(windowsKey) && seenWindows.get(windowsKey) !== prefix) {
        errors.push('Case-insensitive path collision between ' + seenWindows.get(windowsKey) + ' and ' + prefix + '. Windows filesystems cannot keep both paths.');
        windowsCollision = true;
        break;
      }
      seenWindows.set(windowsKey,prefix);
    }
    if (windowsCollision) continue;
    if (typeof item.content !== 'string' || item.content.length === 0) {
      errors.push('Proposed file is empty or has no text content: ' + item.path);
      continue;
    }
    if (item.content.length > maxFileChars) {
      errors.push('Proposed file exceeds the ' + maxFileChars + ' character limit: ' + item.path);
      continue;
    }
    totalChars += item.content.length;
    validItems.push(item);
  }
  for (const current of seen) {
    const segments = current.split('/');
    for (let index=1; index<segments.length; index++) {
      const parent = segments.slice(0,index).join('/');
      if (seen.has(parent)) errors.push('File/directory path conflict: ' + parent + ' cannot be both a file and a parent directory of ' + current + '.');
    }
  }
  if (totalChars > maxTotalChars) errors.push('Combined proposed file contents exceed the ' + maxTotalChars + ' character limit.');
  let tempDir = null;
  try {
    for (const item of validItems) {
      const extension = extname(item.path).toLowerCase();
      if (extension === '.json') {
        try {
          JSON.parse(item.content);
          checks.push({path:item.path,check:'JSON parse',status:'passed'});
        } catch (error) {
          errors.push(item.path + ': invalid JSON — ' + error.message);
          checks.push({path:item.path,check:'JSON parse',status:'failed'});
        }
      } else if (JS_EXTENSIONS.has(extension)) {
        if (!tempDir) tempDir = await mkdtemp(join(tmpdir(),'popcorn-agent-validate-'));
        const syntaxExtension = extension === '.cjs' ? '.cjs' : '.mjs';
        const filePath = join(tempDir,'proposal-' + checks.length + syntaxExtension);
        await writeFile(filePath,item.content,{encoding:'utf8',flag:'wx'});
        const result = spawnSync(process.execPath,['--check',filePath],{
          encoding:'utf8',
          timeout:5000,
          maxBuffer:1024*1024,
          windowsHide:true
        });
        if (result.error) {
          errors.push(item.path + ': JavaScript syntax check could not run — ' + result.error.message);
          checks.push({path:item.path,check:'JavaScript syntax',status:'failed'});
        } else if (result.status !== 0) {
          const detail = (result.stderr || result.stdout || 'Unknown syntax error').trim().slice(0,1200);
          errors.push(item.path + ': JavaScript syntax error — ' + detail);
          checks.push({path:item.path,check:'JavaScript syntax',status:'failed'});
        } else {
          checks.push({path:item.path,check:'JavaScript syntax',status:'passed'});
        }
      } else if (/\.(jsx|tsx)$/.test(extension)) {
        warnings.push(item.path + ': JSX/TSX syntax is not checked by the built-in validator; the project build must verify it.');
      }
    }
  } finally {
    if (tempDir) await rm(tempDir,{recursive:true,force:true});
  }
  return {ok:errors.length===0,checked:checks.length,checks,errors,warnings};
}
