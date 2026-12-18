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

  const lace = assessUrl('https://www.lace.io/');
  assert.equal(lace.status, 'verified');

  const gh = assessUrl('https://github.com/midnightntwrk/midnight-js');
  assert.equal(gh.status, 'verified');
  assert.equal(gh.matchedOfficial?.id, 'midnight-github');

  const minokawa = assessUrl('https://github.com/LFDT-Minokawa/compact');
  assert.equal(minokawa.status, 'verified');
  assert.equal(minokawa.matchedOfficial?.id, 'lfdt-minokawa');
});

test('marks community projects listed in Midnight docs as ecosystem_listed (not verified official)', () => {
  const explorer = assessUrl('https://midnightexplorer.com/');
  assert.equal(explorer.status, 'ecosystem_listed');

  const subscan = assessUrl('https://midnight.subscan.io/');
  assert.equal(subscan.status, 'ecosystem_listed');

  const oneAm = assessUrl('https://1am.xyz/');
  assert.equal(oneAm.status, 'ecosystem_listed');

  const midnames = assessUrl('https://midnight.domains/');
  assert.equal(midnames.status, 'ecosystem_listed');

  const midnamesSub = assessUrl('https://get.midnight.domains/');
  assert.equal(midnamesSub.status, 'ecosystem_listed');
});

test('does not verify unrelated GitHub repos as official Midnight', () => {
  const otherRepo = assessUrl('https://github.com/someone-else/midnight-fake');
  assert.notEqual(otherRepo.status, 'verified');
  assert.notEqual(otherRepo.status, 'ecosystem_listed');
});

test('does NOT false-alarm on ordinary sites (must stay neutral)', () => {
  const mustStayNeutral = [
    'https://palace.io/',
    'https://place.io/',
    'https://face.io/',
    'https://necklace.io/',
    'https://lace.com/',
    'https://midnight.com/',
    'https://midnightcafe.com/',
    'https://midnight-news-blog.org/',
    'https://example.com/',
  ];

  for (const url of mustStayNeutral) {
    const res = assessUrl(url);
    assert.equal(res.status, 'neutral', `Expected ${url} to stay neutral, got ${res.status}`);
    assert.equal(res.riskScore, 0);
  }
});

test('flags typosquatting, phonetic spoofs, and visual confusables as danger', () => {
  const fakes = [
    'https://midnlght.network/',
    'https://m1dnight.network/',
    'https://midnite.network/',
    'https://midnight-network.xyz/',
    'https://midnight.network.evil-site.com/',
    'https://1arn.xyz/',
    'https://1am-wallet.app/',
    'https://l4ce.io/',
  ];

  for (const url of fakes) {
    const res = assessUrl(url);
    assert.equal(res.status, 'danger', `Expected ${url} to be danger, got ${res.status}`);
    assert.ok(res.riskScore >= 85);
  }
});

test('flags embedded "@" credential spoofing URLs and exposes the real host', () => {
  const res = assessUrl('https://midnight.network@evil.com/');
  assert.equal(res.status, 'danger');
  assert.equal(res.hostname, 'evil.com');
  assert.ok(res.riskScore >= 90);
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
