import test from 'node:test';
import assert from 'node:assert/strict';
import { assessUrl } from '../src/shared/detector.ts';
import { DEFAULT_SETTINGS } from '../src/shared/types.ts';

test('verifies official Midnight Network domains and subdomains', () => {
  const main = assessUrl('https://midnight.network/');
  assert.equal(main.status, 'verified');
  assert.equal(main.riskScore, 0);

  const docs = assessUrl('https://docs.midnight.network/develop/compact');
  assert.equal(docs.status, 'verified');
  assert.equal(docs.matchedOfficial?.id, 'midnight-docs');

  const foundation = assessUrl('https://www.midnight.foundation/blog');
  assert.equal(foundation.status, 'verified');

  const city = assessUrl('https://midnight.city/');
  assert.equal(city.status, 'verified');
  assert.equal(city.matchedOfficial?.id, 'midnight-city');

  const gd = assessUrl('https://www.midnight.gd/');
  assert.equal(gd.status, 'verified');
  assert.equal(gd.matchedOfficial?.id, 'midnight-gd');

  const gdClaim = assessUrl('https://claim.midnight.gd/');
  assert.equal(gdClaim.status, 'verified');

  const gdRedeem = assessUrl('https://redeem.midnight.gd/');
  assert.equal(gdRedeem.status, 'verified');
  assert.equal(gdRedeem.matchedOfficial?.id, 'midnight-gd-redeem');

  const tge = assessUrl('https://mainnet.prod.gd.midnighttge.io/');
  assert.equal(tge.status, 'verified');

  const domains = assessUrl('https://get.midnight.domains/');
  assert.equal(domains.status, 'verified');

  const lace = assessUrl('https://www.lace.io/');
  assert.equal(lace.status, 'verified');

  const gh = assessUrl('https://github.com/midnightntwrk/midnight-js');
  assert.equal(gh.status, 'verified');
  assert.equal(gh.matchedOfficial?.id, 'midnight-github');
});

test('does not verify unrelated GitHub repos as official Midnight', () => {
  const otherRepo = assessUrl('https://github.com/someone-else/midnight-fake');
  assert.notEqual(otherRepo.status, 'verified');
});

test('flags typosquatting and visual confusables as danger', () => {
  const typo1 = assessUrl('https://midnlght.network/');
  assert.equal(typo1.status, 'danger');
  assert.ok(typo1.riskScore >= 85);

  const typo2 = assessUrl('https://m1dnight.network/');
  assert.equal(typo2.status, 'danger');

  const typo3 = assessUrl('https://midnight-network.xyz/');
  assert.equal(typo3.status, 'danger');

  const subdomainSpoof = assessUrl('https://midnight.network.evil-site.com/');
  assert.equal(subdomainSpoof.status, 'danger');
});

test('flags brand + phishing lure keyword domains as danger', () => {
  const claimScam = assessUrl('https://midnight-glacier-claim.xyz/');
  assert.equal(claimScam.status, 'danger');
  assert.equal(claimScam.recommendedUrl, 'https://midnight.network');

  const dustScam = assessUrl('https://claim-midnight-dust.online/');
  assert.equal(dustScam.status, 'danger');

  const laceScam = assessUrl('https://lace-wallet-connect.com/');
  assert.equal(laceScam.status, 'danger');
});

test('flags punycode homograph domains as warning or danger', () => {
  const puny = assessUrl('https://xn--mdnght-9va.network/');
  assert.ok(puny.status === 'warning' || puny.status === 'danger');
});

test('flags unverified generic midnight domain as warning', () => {
  const unverified = assessUrl('https://midnight-news-blog.org/');
  assert.equal(unverified.status, 'warning');
});

test('leaves normal unrelated websites neutral', () => {
  const normal = assessUrl('https://example.com/');
  assert.equal(normal.status, 'neutral');
  assert.equal(normal.riskScore, 0);
});

test('respects custom allowlist and blocklist', () => {
  const allowed = assessUrl('https://midnight-community-tool.org/', {
    ...DEFAULT_SETTINGS,
    allowlist: ['midnight-community-tool.org'],
  });
  assert.equal(allowed.status, 'trusted_custom');

  const blocked = assessUrl('https://example.com/', {
    ...DEFAULT_SETTINGS,
    blocklist: ['example.com'],
  });
  assert.equal(blocked.status, 'danger');
});

test('recognizes localhost as local_dev', () => {
  const local = assessUrl('http://localhost:5173/');
  assert.equal(local.status, 'local_dev');
});
