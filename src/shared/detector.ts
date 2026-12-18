import {
  BRAND_KEYWORDS,
  KNOWN_SCAM_DOMAINS,
  OFFICIAL_REGISTRY,
  PHISHING_LURE_KEYWORDS,
  PROTECTED_BRAND_DOMAINS,
  WALLET_BRAND_KEYWORDS,
} from './registry.ts';
import type { DomainAssessment, GuardSettings, OfficialEntry } from './types.ts';
import { DEFAULT_SETTINGS } from './types.ts';

export function normalizeHostname(host: string): string {
  return host.trim().toLowerCase().replace(/^www\./, '').replace(/\.$/, '');
}

/**
 * Replaces common visual confusables (homoglyphs / leetspeak) to catch lookalikes
 * like `midn1ght.network`, `midnlght.network`, `m1dnight-claim.com`, `rnidnight.network`.
 */
export function normalizeConfusables(input: string): string {
  return input
    .toLowerCase()
    .replace(/rn/g, 'm')
    .replace(/vv/g, 'w')
    .replace(/0/g, 'o')
    .replace(/1/g, 'i')
    .replace(/l/g, 'i')
    .replace(/3/g, 'e')
    .replace(/4/g, 'a')
    .replace(/5/g, 's')
    .replace(/7/g, 't')
    .replace(/@/g, 'a');
}

export function levenshtein(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  if (m === 0) return n;
  if (n === 0) return m;

  let prev = new Array<number>(n + 1);
  let curr = new Array<number>(n + 1);
  for (let j = 0; j <= n; j++) prev[j] = j;

  for (let i = 1; i <= m; i++) {
    curr[0] = i;
    for (let j = 1; j <= n; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      curr[j] = Math.min(prev[j] + 1, curr[j - 1] + 1, prev[j - 1] + cost);
    }
    [prev, curr] = [curr, prev];
  }
  return prev[n];
}

function getRegistrablePart(hostname: string): string {
  const parts = hostname.split('.').filter(Boolean);
  if (parts.length <= 2) return hostname;
  return parts.slice(-2).join('.');
}

function getDomainLabel(hostname: string): string {
  const parts = hostname.split('.').filter(Boolean);
  if (parts.length <= 1) return hostname;
  return parts[parts.length - 2];
}

function matchesOfficial(hostname: string, pathname: string): OfficialEntry | undefined {
  // Check more specific entries (with pathPrefix or exact subdomain) first
  const sorted = [...OFFICIAL_REGISTRY].sort((a, b) => {
    const aSpec = (a.pathPrefix ? 2 : 0) + (a.allowSubdomains ? 0 : 1);
    const bSpec = (b.pathPrefix ? 2 : 0) + (b.allowSubdomains ? 0 : 1);
    return bSpec - aSpec;
  });

  for (const entry of sorted) {
    const target = normalizeHostname(entry.hostname);
    const hostMatch = entry.allowSubdomains
      ? hostname === target || hostname.endsWith(`.${target}`)
      : hostname === target;

    if (!hostMatch) continue;

    if (entry.pathPrefix) {
      const normalizedPath = pathname.toLowerCase();
      const prefix = entry.pathPrefix.toLowerCase();
      if (normalizedPath === prefix || normalizedPath.startsWith(`${prefix}/`)) {
        return entry;
      }
      continue;
    }

    return entry;
  }

  return undefined;
}

function isLocalDevelopment(hostname: string): boolean {
  return (
    hostname === 'localhost' ||
    hostname === '127.0.0.1' ||
    hostname === '::1' ||
    hostname.endsWith('.localhost')
  );
}

export function assessUrl(
  rawUrl: string,
  settings: GuardSettings = DEFAULT_SETTINGS
): DomainAssessment {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    return {
      status: 'neutral',
      hostname: '',
      url: rawUrl,
      riskScore: 0,
      title: 'Unsupported URL',
      reasons: [],
    };
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    return {
      status: 'neutral',
      hostname: parsed.hostname,
      url: rawUrl,
      riskScore: 0,
      title: 'Browser Page',
      reasons: [],
    };
  }

  const hostname = normalizeHostname(parsed.hostname);
  const registrable = getRegistrablePart(hostname);

  // 1. Local dev check
  if (isLocalDevelopment(hostname)) {
    return {
      status: 'local_dev',
      hostname,
      url: rawUrl,
      riskScore: 0,
      title: 'Local Development',
      reasons: ['Running on localhost — wallet prompts are still monitored.'],
    };
  }

  // 2. User blocklist or known scam domains
  const userBlocked = settings.blocklist.some((d) => {
    const norm = normalizeHostname(d);
    return hostname === norm || hostname.endsWith(`.${norm}`);
  });
  const knownScam = KNOWN_SCAM_DOMAINS.some(
    (d) => hostname === d || hostname.endsWith(`.${d}`)
  );

  if (userBlocked || knownScam) {
    return {
      status: 'danger',
      hostname,
      url: rawUrl,
      riskScore: 100,
      title: 'Known Phishing / Blocked Site',
      reasons: [
        userBlocked
          ? 'This domain is on your personal blocklist.'
          : 'This domain matches a known Midnight phishing/scam report.',
      ],
      recommendedUrl: 'https://midnight.network',
    };
  }

  // 3. Verified official Midnight ecosystem site
  const official = matchesOfficial(hostname, parsed.pathname);
  if (official) {
    return {
      status: 'verified',
      hostname,
      url: rawUrl,
      riskScore: 0,
      title: `Verified: ${official.name}`,
      reasons: [official.description],
      matchedOfficial: official,
    };
  }

  // 4. User custom allowlist
  const userAllowed = settings.allowlist.some((d) => {
    const norm = normalizeHostname(d);
    return hostname === norm || hostname.endsWith(`.${norm}`);
  });
  if (userAllowed) {
    return {
      status: 'trusted_custom',
      hostname,
      url: rawUrl,
      riskScore: 0,
      title: 'Trusted (Custom Allowlist)',
      reasons: ['You manually added this domain to your allowlist.'],
    };
  }

  // 5. Heuristic phishing & lookalike detection
  const reasons: string[] = [];
  let riskScore = 0;
  let recommendedUrl: string | undefined;

  // 5a. Punycode / IDN homograph check
  if (hostname.includes('xn--')) {
    reasons.push('Uses internationalized punycode (xn--), commonly abused in homograph phishing.');
    riskScore += 55;
  }

  // 5b. Typosquatting against protected brand domains (full registrable domain & confusable-normalized)
  const confusableHost = normalizeConfusables(hostname);
  const confusableReg = normalizeConfusables(registrable);
  const confusableLabel = normalizeConfusables(getDomainLabel(hostname));

  for (const brand of PROTECTED_BRAND_DOMAINS) {
    const brandConfusable = normalizeConfusables(brand.domain);
    const brandLabel = normalizeConfusables(getDomainLabel(brand.domain));

    const exactDist = levenshtein(registrable, brand.domain);
    const confusableDist = levenshtein(confusableReg, brandConfusable);
    const labelDist = levenshtein(confusableLabel, brandLabel);

    const isShortBrand = brandLabel.length <= 4; // e.g., "lace"
    const labelHit = isShortBrand
      ? confusableLabel === brandLabel && registrable !== brand.domain
      : labelDist <= 1 && registrable !== brand.domain;

    const brandHyphenated = normalizeConfusables(brand.domain.replace(/\./g, '-'));
    const hyphenSpoof = confusableLabel === brandHyphenated || confusableHost.includes(brandHyphenated);

    if (exactDist <= 2 || confusableDist <= 2 || labelHit || hyphenSpoof) {
      reasons.push(
        `Closely mimics official ${brand.label} domain (${brand.domain}) — possible typosquatting.`
      );
      riskScore = Math.max(riskScore, 90);
      recommendedUrl = brand.officialUrl;
      break;
    }
  }

  // 5c. Subdomain spoofing (e.g., midnight.network.evil.com or docs.midnight.network.xyz)
  for (const brand of PROTECTED_BRAND_DOMAINS) {
    if (hostname.includes(brand.domain) && hostname !== brand.domain && !hostname.endsWith(`.${brand.domain}`)) {
      reasons.push(`Embeds "${brand.domain}" inside an unrelated domain.`);
      riskScore = Math.max(riskScore, 95);
      recommendedUrl = brand.officialUrl;
      break;
    }
  }

  // 5d. Brand keyword + phishing lure keyword detection
  const hasMidnightBrand =
    BRAND_KEYWORDS.some((kw) => hostname.includes(kw)) ||
    confusableHost.includes(normalizeConfusables('midnight'));
  const hasWalletBrand = WALLET_BRAND_KEYWORDS.some((kw) => hostname.includes(kw));

  const hostTokens = hostname.split(/[.-]+/).filter(Boolean);
  const hostWithoutMidnight = hostname.replace(/midnight/g, '');
  const matchedLures = PHISHING_LURE_KEYWORDS.filter((kw) =>
    kw === 'night'
      ? hostTokens.includes('night') || hostWithoutMidnight.includes('night')
      : hostname.includes(kw)
  );

  if ((hasMidnightBrand || hasWalletBrand) && matchedLures.length > 0) {
    reasons.push(
      `Combines Midnight/Lace branding with high-risk lure keyword(s): ${matchedLures.slice(0, 3).join(', ')}.`
    );
    riskScore = Math.max(riskScore, 85);
    recommendedUrl = recommendedUrl ?? (hasWalletBrand ? 'https://www.lace.io' : 'https://midnight.network');
  } else if (hasMidnightBrand) {
    reasons.push('Contains "midnight" in an unverified domain name. Verify before connecting a wallet.');
    riskScore = Math.max(riskScore, 45);
    recommendedUrl = recommendedUrl ?? 'https://midnight.network';
  }

  // 5e. Suspicious TLD boost when already flagged
  const suspiciousTlds = ['.xyz', '.top', '.click', '.gq', '.tk', '.ml', '.cf', '.icu', '.vip', '.online', '.site'];
  if (riskScore > 0 && suspiciousTlds.some((tld) => hostname.endsWith(tld))) {
    reasons.push('Hosted on a TLD frequently used in crypto phishing campaigns.');
    riskScore = Math.min(100, riskScore + 15);
  }

  if (riskScore >= 75) {
    return {
      status: 'danger',
      hostname,
      url: rawUrl,
      riskScore,
      title: 'Suspected Midnight Phishing Site',
      reasons,
      recommendedUrl: recommendedUrl ?? 'https://midnight.network',
    };
  }

  if (riskScore >= 40) {
    return {
      status: 'warning',
      hostname,
      url: rawUrl,
      riskScore,
      title: 'Unverified Midnight-Related Domain',
      reasons,
      recommendedUrl: recommendedUrl ?? 'https://midnight.network',
    };
  }

  return {
    status: 'neutral',
    hostname,
    url: rawUrl,
    riskScore: 0,
    title: 'Unlisted Site',
    reasons: ['Not in the official Midnight registry.'],
  };
}
