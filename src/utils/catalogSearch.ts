export interface CatalogItem {
  id: string;
  title: string;
  category: string;
  size: string;
  color: string;
  brand: string;
  fabric: string;
  priceINR: number;
  mediaUrl: string;
  mediaType: 'image' | 'video';
  description: string;
  ownerId?: string;
}

export interface SearchFilters {
  query: string;
  category: string;
  size: string;
  color: string;
  brand: string;
  fabric: string;
}

export interface SearchResult {
  items: CatalogItem[];
  correctedQuery: string | null;
  didAutoCorrect: boolean;
}

const VOCABULARY = [
  'blouse',
  'bridal',
  'maggam',
  'aari',
  'zari',
  'frock',
  'gown',
  'lehenga',
  'choli',
  'top',
  'kurta',
  'salwar',
  'saree',
  'fall',
  'pico',
  'embroidery',
  'silk',
  'velvet',
  'organza',
  'cotton',
  'georgette',
  'brocade',
  'net',
  'kids',
  'alteration',
  'magenta',
  'maroon',
  'gold',
  'emerald',
  'royal',
  'blue',
  'pink',
  'purple',
  'red',
  'green',
  'yellow',
  'pastel',
  'ivory',
  'black',
  'white',
  'party',
  'festive',
  'wedding',
  'designer',
  'custom',
  'shravani',
  'kanjeevaram',
  'banarasi',
  'anarkali',
  'peplum',
  'boatneck',
  'sleeveless',
];

const SYNONYMS: Record<string, string[]> = {
  blus: ['blouse'],
  blos: ['blouse'],
  blous: ['blouse'],
  bluses: ['blouse'],
  frok: ['frock'],
  froks: ['frock'],
  froc: ['frock'],
  gawn: ['gown'],
  gowns: ['gown'],
  lehanga: ['lehenga'],
  lehnga: ['lehenga'],
  lahenga: ['lehenga'],
  lengaha: ['lehenga'],
  choly: ['choli'],
  tops: ['top'],
  kurti: ['kurta'],
  kurthi: ['kurta'],
  sari: ['saree'],
  sarees: ['saree'],
  sary: ['saree'],
  salwaar: ['salwar'],
  panjabi: ['salwar'],
  punjabi: ['salwar'],
  bridle: ['bridal'],
  marrige: ['wedding', 'bridal'],
  marriage: ['wedding', 'bridal'],
  shadi: ['wedding', 'bridal'],
  magam: ['maggam'],
  ari: ['aari'],
  embrodery: ['embroidery'],
  embroidry: ['embroidery'],
  alter: ['alteration'],
  repair: ['alteration'],
  fitting: ['alteration'],
  dress: ['frock', 'gown'],
  partywear: ['party', 'gown'],
  kid: ['kids'],
  baby: ['kids'],
  child: ['kids'],
};

export function levenshteinDistance(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  if (m === 0) return n;
  if (n === 0) return m;

  const prev = new Array<number>(n + 1);
  const curr = new Array<number>(n + 1);
  for (let j = 0; j <= n; j++) prev[j] = j;

  for (let i = 1; i <= m; i++) {
    curr[0] = i;
    for (let j = 1; j <= n; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      curr[j] = Math.min(prev[j] + 1, curr[j - 1] + 1, prev[j - 1] + cost);
    }
    for (let j = 0; j <= n; j++) prev[j] = curr[j];
  }
  return prev[n];
}

export function correctSpellingToken(rawToken: string): { corrected: string; changed: boolean } {
  const token = rawToken.toLowerCase().replace(/[^a-z0-9]/g, '');
  if (token.length < 3) return { corrected: token, changed: false };

  if (SYNONYMS[token]) {
    return { corrected: SYNONYMS[token][0], changed: SYNONYMS[token][0] !== token };
  }

  if (VOCABULARY.includes(token)) {
    return { corrected: token, changed: false };
  }

  let bestWord = token;
  let bestDist = Infinity;
  const maxAllowed = token.length <= 4 ? 1 : token.length <= 7 ? 2 : 3;

  for (const candidate of VOCABULARY) {
    if (Math.abs(candidate.length - token.length) > maxAllowed) continue;
    const dist = levenshteinDistance(token, candidate);
    if (dist < bestDist && dist <= maxAllowed) {
      bestDist = dist;
      bestWord = candidate;
    }
  }

  return { corrected: bestWord, changed: bestWord !== token };
}

export function filterAndCorrectCatalog(items: CatalogItem[], filters: SearchFilters): SearchResult {
  const trimmed = filters.query.trim().toLowerCase();
  const tokens = trimmed.length > 0 ? trimmed.split(/\s+/).filter(Boolean) : [];

  const correctedTokens: string[] = [];
  let didAutoCorrect = false;
  const expandedTokens: string[] = [];

  for (const t of tokens) {
    const clean = t.replace(/[^a-z0-9]/g, '');
    if (!clean) continue;
    if (SYNONYMS[clean]) {
      correctedTokens.push(SYNONYMS[clean][0]);
      didAutoCorrect = didAutoCorrect || SYNONYMS[clean][0] !== clean;
      expandedTokens.push(...SYNONYMS[clean]);
    } else {
      const res = correctSpellingToken(clean);
      correctedTokens.push(res.corrected);
      if (res.changed) didAutoCorrect = true;
      expandedTokens.push(res.corrected);
    }
  }

  const facetFiltered = items.filter((item) => {
    if (filters.category !== 'All' && item.category !== filters.category) return false;
    if (filters.size !== 'All' && !item.size.toLowerCase().includes(filters.size.toLowerCase())) return false;
    if (filters.color !== 'All' && item.color.toLowerCase() !== filters.color.toLowerCase()) return false;
    if (filters.brand !== 'All' && item.brand !== filters.brand) return false;
    if (filters.fabric !== 'All' && item.fabric !== filters.fabric) return false;
    return true;
  });

  if (expandedTokens.length === 0) {
    return { items: facetFiltered, correctedQuery: null, didAutoCorrect: false };
  }

  const matches = (item: CatalogItem, searchTerms: string[]) => {
    const haystack = `${item.title} ${item.category} ${item.color} ${item.brand} ${item.fabric} ${item.size} ${item.description}`.toLowerCase();
    return searchTerms.every((term) => haystack.includes(term));
  };

  let results = facetFiltered.filter((item) => matches(item, tokens));
  let usedCorrection = false;

  if (results.length === 0) {
    results = facetFiltered.filter((item) =>
      expandedTokens.some((term) => {
        const haystack = `${item.title} ${item.category} ${item.color} ${item.brand} ${item.fabric} ${item.size} ${item.description}`.toLowerCase();
        return haystack.includes(term);
      }),
    );
    usedCorrection = didAutoCorrect && results.length > 0;
  } else if (didAutoCorrect) {
    // Also include fuzzy-matched items when user had a slight typo
    const extra = facetFiltered.filter((item) => matches(item, correctedTokens));
    const seen = new Set(results.map((r) => r.id));
    for (const e of extra) {
      if (!seen.has(e.id)) results.push(e);
    }
    usedCorrection = true;
  }

  return {
    items: results,
    correctedQuery: usedCorrection ? correctedTokens.join(' ') : null,
    didAutoCorrect: usedCorrection,
  };
}
