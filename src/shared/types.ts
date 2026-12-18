export type TrustStatus =
  | 'verified'
  | 'ecosystem_listed'
  | 'trusted_custom'
  | 'local_dev'
  | 'neutral'
  | 'warning'
  | 'danger';

export type RegistryTier = 'official' | 'ecosystem';

export type OfficialCategory =
  | 'core'
  | 'docs'
  | 'wallet'
  | 'explorer'
  | 'community'
  | 'code';

export interface OfficialEntry {
  id: string;
  name: string;
  url: string;
  hostname: string;
  tier: RegistryTier;
  /** If true, any subdomain of hostname is also verified (e.g. *.midnight.network). */
  allowSubdomains?: boolean;
  /** Optional path prefix requirement (e.g. github.com/midnightntwrk). */
  pathPrefix?: string;
  category: OfficialCategory;
  description: string;
}

export interface DomainAssessment {
  status: TrustStatus;
  hostname: string;
  url: string;
  riskScore: number; // 0 (safe) .. 100 (high phishing risk)
  title: string;
  reasons: string[];
  matchedOfficial?: OfficialEntry;
  recommendedUrl?: string;
}

export interface GuardSettings {
  bannerEnabled: boolean;
  walletGuardEnabled: boolean;
  allowlist: string[];
  blocklist: string[];
}

export const DEFAULT_SETTINGS: GuardSettings = {
  bannerEnabled: true,
  walletGuardEnabled: true,
  allowlist: [],
  blocklist: [],
};

export interface WalletGuardEvent {
  type: 'MIDNIGHT_WALLET_REQUEST';
  requestId: string;
  method: string;
  walletName: string;
  networkId?: string;
  summary: string;
}

export interface WalletGuardDecision {
  type: 'MIDNIGHT_WALLET_DECISION';
  requestId: string;
  allow: boolean;
}
