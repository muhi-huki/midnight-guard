import type { OfficialEntry } from './types.ts';

/**
 * Curated two-tier registry for the Midnight Network ecosystem:
 * - `official`: Core Midnight Network / Midnight Foundation / Lace / official GitHub orgs.
 * - `ecosystem`: Community-run tools and dApps listed in Midnight documentation.
 */
export const OFFICIAL_REGISTRY: OfficialEntry[] = [
  // --- Official Core ---
  {
    id: 'midnight-main',
    name: 'Midnight Network',
    url: 'https://midnight.network',
    hostname: 'midnight.network',
    tier: 'official',
    allowSubdomains: true,
    category: 'core',
    description: 'Official Midnight Network website and portals',
  },
  {
    id: 'midnight-docs',
    name: 'Midnight Docs',
    url: 'https://docs.midnight.network',
    hostname: 'docs.midnight.network',
    tier: 'official',
    allowSubdomains: false,
    category: 'docs',
    description: 'Official developer documentation & Compact reference',
  },
  {
    id: 'midnight-foundation',
    name: 'Midnight Foundation',
    url: 'https://midnight.foundation',
    hostname: 'midnight.foundation',
    tier: 'official',
    allowSubdomains: true,
    category: 'core',
    description: 'Official Midnight Foundation site & governance updates',
  },
  {
    id: 'midnight-city',
    name: 'Midnight City',
    url: 'https://midnight.city',
    hostname: 'midnight.city',
    tier: 'official',
    allowSubdomains: true,
    category: 'core',
    description: 'Midnight City interactive live network simulation (linked from midnight.network)',
  },
  {
    id: 'midnight-gd',
    name: 'Midnight Glacier Drop',
    url: 'https://www.midnight.gd',
    hostname: 'midnight.gd',
    tier: 'official',
    allowSubdomains: true,
    category: 'core',
    description: 'Official Midnight Glacier Drop, claim & Scavenger Mine portals',
  },
  {
    id: 'midnight-gd-redeem',
    name: 'Midnight Redemption Portal',
    url: 'https://redeem.midnight.gd',
    hostname: 'redeem.midnight.gd',
    tier: 'official',
    allowSubdomains: false,
    category: 'core',
    description: 'Official NIGHT token thawing & redemption portal',
  },
  {
    id: 'midnight-tge',
    name: 'Midnight TGE',
    url: 'https://midnighttge.io',
    hostname: 'midnighttge.io',
    tier: 'official',
    allowSubdomains: true,
    category: 'core',
    description: 'Official Midnight Token Generation Event (TGE) infrastructure',
  },
  {
    id: 'lace-wallet',
    name: 'Lace Wallet',
    url: 'https://www.lace.io',
    hostname: 'lace.io',
    tier: 'official',
    allowSubdomains: true,
    category: 'wallet',
    description: 'Official Lace browser wallet supporting Midnight',
  },
  {
    id: 'midnight-github',
    name: 'Midnight GitHub',
    url: 'https://github.com/midnightntwrk',
    hostname: 'github.com',
    tier: 'official',
    pathPrefix: '/midnightntwrk',
    category: 'code',
    description: 'Official Midnight Network GitHub repositories',
  },
  {
    id: 'lfdt-minokawa',
    name: 'LFDT-Minokawa GitHub',
    url: 'https://github.com/LFDT-Minokawa',
    hostname: 'github.com',
    tier: 'official',
    pathPrefix: '/lfdt-minokawa',
    category: 'code',
    description: 'Official Compact compiler & LFDT-Minokawa repositories',
  },

  // --- Listed in Midnight Docs (Community / Ecosystem) ---
  {
    id: 'midnight-explorer',
    name: 'Midnight Explorer (TexLabs)',
    url: 'https://midnightexplorer.com',
    hostname: 'midnightexplorer.com',
    tier: 'ecosystem',
    allowSubdomains: true,
    category: 'explorer',
    description: 'Community-maintained block explorer (TexLabs), listed in Midnight docs',
  },
  {
    id: 'subscan-midnight',
    name: 'Subscan Midnight',
    url: 'https://midnight.subscan.io',
    hostname: 'midnight.subscan.io',
    tier: 'ecosystem',
    allowSubdomains: false,
    category: 'explorer',
    description: 'Subscan explorer for Midnight, listed in Midnight docs',
  },
  {
    id: '1am-wallet',
    name: '1AM Wallet',
    url: 'https://1am.xyz',
    hostname: '1am.xyz',
    tier: 'ecosystem',
    allowSubdomains: true,
    category: 'wallet',
    description: 'Community Midnight wallet, listed in Midnight docs',
  },
  {
    id: 'midnames',
    name: 'Midnames (midnight.domains)',
    url: 'https://midnight.domains',
    hostname: 'midnight.domains',
    tier: 'ecosystem',
    allowSubdomains: true,
    category: 'community',
    description: 'Community .night naming service, listed in Midnight docs',
  },
];

export interface ProtectedBrand {
  domain: string;
  label: string;
  officialUrl: string;
  /** Short brand names (e.g. lace.io, 1am.xyz) use confusable-only matching to avoid false positives. */
  shortBrand?: boolean;
}

/**
 * Protected brand domains used for typosquatting / lookalike comparison.
 */
export const PROTECTED_BRAND_DOMAINS: ProtectedBrand[] = [
  { domain: 'midnight.network', label: 'Midnight Network', officialUrl: 'https://midnight.network' },
  { domain: 'midnight.foundation', label: 'Midnight Foundation', officialUrl: 'https://midnight.foundation' },
  { domain: 'midnight.city', label: 'Midnight City', officialUrl: 'https://midnight.city' },
  { domain: 'midnight.gd', label: 'Midnight Glacier Drop', officialUrl: 'https://www.midnight.gd' },
  { domain: 'midnighttge.io', label: 'Midnight TGE', officialUrl: 'https://midnighttge.io' },
  { domain: 'midnightexplorer.com', label: 'Midnight Explorer', officialUrl: 'https://midnightexplorer.com' },
  { domain: 'lace.io', label: 'Lace Wallet', officialUrl: 'https://www.lace.io', shortBrand: true },
  { domain: '1am.xyz', label: '1AM Wallet', officialUrl: 'https://1am.xyz', shortBrand: true },
];

/**
 * Known scam/phishing hostnames (community-reported seed list).
 */
export const KNOWN_SCAM_DOMAINS: string[] = [
  'midnight-glacierdrop.com',
  'midnight-claim.com',
  'claim-midnight.network',
  'midnight-airdrop.io',
  'midnight-dust.com',
  'lace-midnight.com',
];

/**
 * Brand tokens and high-risk phishing lure words commonly paired on scam domains.
 */
export const BRAND_KEYWORDS = ['midnight', 'midnite', 'midnightntwrk', 'glacierdrop', 'nighttoken', 'mnlace'];
export const WALLET_BRAND_KEYWORDS = ['lacewallet', 'lace-wallet', 'laceio', '1am-wallet', '1amwallet', '1amxyz'];
export const PHISHING_LURE_KEYWORDS = [
  'claim',
  'airdrop',
  'glacier',
  'drop',
  'dust',
  'night',
  'faucet',
  'wallet',
  'connect',
  'sync',
  'verify',
  'validate',
  'reward',
  'rewards',
  'bonus',
  'portal',
  'stake',
  'staking',
  'bridge',
  'swap',
  'migrate',
  'restore',
  'seed',
  'recovery',
];
