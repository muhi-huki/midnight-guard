import type { OfficialEntry } from './types.ts';

/**
 * Curated registry of verified Midnight Network ecosystem sites.
 * Keep this list conservative — only official, well-known resources belong here.
 */
export const OFFICIAL_REGISTRY: OfficialEntry[] = [
  {
    id: 'midnight-main',
    name: 'Midnight Network',
    url: 'https://midnight.network',
    hostname: 'midnight.network',
    allowSubdomains: true,
    category: 'core',
    description: 'Official Midnight Network website and portals',
  },
  {
    id: 'midnight-docs',
    name: 'Midnight Docs',
    url: 'https://docs.midnight.network',
    hostname: 'docs.midnight.network',
    allowSubdomains: false,
    category: 'docs',
    description: 'Official developer documentation & Compact reference',
  },
  {
    id: 'midnight-foundation',
    name: 'Midnight Foundation',
    url: 'https://midnight.foundation',
    hostname: 'midnight.foundation',
    allowSubdomains: true,
    category: 'core',
    description: 'Official Midnight Foundation site & governance updates',
  },
  {
    id: 'midnight-city',
    name: 'Midnight City',
    url: 'https://midnight.city',
    hostname: 'midnight.city',
    allowSubdomains: true,
    category: 'core',
    description: 'Official Midnight City interactive live network simulation',
  },
  {
    id: 'midnight-gd',
    name: 'Midnight Glacier Drop',
    url: 'https://www.midnight.gd',
    hostname: 'midnight.gd',
    allowSubdomains: true,
    category: 'core',
    description: 'Official Midnight Glacier Drop, claim & Scavenger Mine portals',
  },
  {
    id: 'midnight-gd-redeem',
    name: 'Midnight Redemption Portal',
    url: 'https://redeem.midnight.gd',
    hostname: 'redeem.midnight.gd',
    allowSubdomains: false,
    category: 'core',
    description: 'Official NIGHT token thawing & redemption portal',
  },
  {
    id: 'midnight-tge',
    name: 'Midnight TGE',
    url: 'https://midnighttge.io',
    hostname: 'midnighttge.io',
    allowSubdomains: true,
    category: 'core',
    description: 'Official Midnight Token Generation Event (TGE) infrastructure',
  },
  {
    id: 'midnight-domains',
    name: 'Midnight Domains (.night)',
    url: 'https://midnight.domains',
    hostname: 'midnight.domains',
    allowSubdomains: true,
    category: 'core',
    description: 'Official .night domain name registrar & service hub',
  },
  {
    id: 'lace-wallet',
    name: 'Lace Wallet',
    url: 'https://www.lace.io',
    hostname: 'lace.io',
    allowSubdomains: true,
    category: 'wallet',
    description: 'Official Lace browser wallet supporting Midnight',
  },
  {
    id: 'midnight-explorer',
    name: 'Midnight Explorer',
    url: 'https://midnightexplorer.com',
    hostname: 'midnightexplorer.com',
    allowSubdomains: true,
    category: 'explorer',
    description: 'Community-maintained Midnight block & contract explorer',
  },
  {
    id: 'midnight-github',
    name: 'Midnight GitHub',
    url: 'https://github.com/midnightntwrk',
    hostname: 'github.com',
    pathPrefix: '/midnightntwrk',
    category: 'code',
    description: 'Official Midnight Network GitHub repositories',
  },
];

/**
 * Protected brand domains used for typosquatting / lookalike comparison.
 */
export const PROTECTED_BRAND_DOMAINS: Array<{
  domain: string;
  label: string;
  officialUrl: string;
}> = [
  { domain: 'midnight.network', label: 'Midnight Network', officialUrl: 'https://midnight.network' },
  { domain: 'midnight.foundation', label: 'Midnight Foundation', officialUrl: 'https://midnight.foundation' },
  { domain: 'midnight.city', label: 'Midnight City', officialUrl: 'https://midnight.city' },
  { domain: 'midnight.gd', label: 'Midnight Glacier Drop', officialUrl: 'https://www.midnight.gd' },
  { domain: 'midnighttge.io', label: 'Midnight TGE', officialUrl: 'https://midnighttge.io' },
  { domain: 'midnight.domains', label: 'Midnight Domains', officialUrl: 'https://midnight.domains' },
  { domain: 'midnightexplorer.com', label: 'Midnight Explorer', officialUrl: 'https://midnightexplorer.com' },
  { domain: 'lace.io', label: 'Lace Wallet', officialUrl: 'https://www.lace.io' },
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
export const BRAND_KEYWORDS = ['midnight', 'midnightntwrk', 'glacierdrop', 'nighttoken', 'mnlace'];
export const WALLET_BRAND_KEYWORDS = ['lacewallet', 'lace-wallet', 'laceio'];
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
