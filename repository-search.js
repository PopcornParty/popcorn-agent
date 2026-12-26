const STOP_WORDS = new Set(['the','and','for','with','from','into','file','files','src','app','project']);

export function searchRepositoryPaths(items, query, limit = 40) {
  if (!Array.isArray(items) || typeof query !== 'string' || !query.trim()) return [];
  const terms = [...new Set(query.toLowerCase().split(/[^a-z0-9]+/).filter(term => term.length > 1 && !STOP_WORDS.has(term)))];
  if (!terms.length) return [];
  const candidates = items
    .filter(item => item && item.type === 'blob' && typeof item.path === 'string')
    .map(item => {
      const path = item.path.toLowerCase();
      const segments = path.split('/');
      const matched = terms.filter(term => path.includes(term));
      if (matched.length !== terms.length) return null;
      const score = matched.reduce((sum,term) => sum + (segments.some(segment => segment === term || segment.startsWith(term + '.')) ? 5 : 1),0)
        + (segments.length <= 2 ? 2 : 0);
      return {path:item.path,size:item.size || 0,score};
    })
    .filter(Boolean)
    .sort((a,b) => b.score-a.score || a.path.localeCompare(b.path))
    .slice(0,Math.max(1,Math.min(100,limit)));
  return candidates.map(({path,size}) => ({path,size}));
}
