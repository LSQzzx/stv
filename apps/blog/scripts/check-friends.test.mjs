import assert from 'node:assert/strict';
import test from 'node:test';
import {
  checkFriendUrl,
  decideAutoHide,
  normalizeFriendUrlKey,
  normalizeSocialUrl,
  parseFriendYaml,
  updateFriendYaml,
  validateFriendRecords,
} from './check-friends.ts';

test('parseFriendYaml parses scalars, quotes, block scalars, arrays, and nested maps', () => {
  const sample = `
# Example friend entry
name: "Hello # World"
url: https://example.com/blog/#top # inline comment
group: friends
description:
  zh: "中文简介"
  en: |
    Line one
    Line two
  ja: '日本語''s bio'
tags: [design, "web"]
socials:
  x: "@alice"
  telegram: https://t.me/alice
  email: alice@example.com
order: 7
hidden: false
lastChecked: "2027-01-01"
`;
  const parsed = parseFriendYaml(sample);
  assert.equal(parsed.name, 'Hello # World');
  assert.equal(parsed.url, 'https://example.com/blog/#top');
  assert.equal(parsed.group, 'friends');
  assert.deepEqual(parsed.description, {
    zh: '中文简介',
    en: 'Line one\nLine two',
    ja: "日本語's bio",
  });
  assert.deepEqual(parsed.tags, ['design', 'web']);
  assert.deepEqual(parsed.socials, {
    x: '@alice',
    telegram: 'https://t.me/alice',
    email: 'alice@example.com',
  });
  assert.equal(parsed.order, 7);
  assert.equal(parsed.hidden, false);
  assert.equal(parsed.lastChecked, '2027-01-01');
});

test('parseFriendYaml parses block arrays and empty flow objects', () => {
  const sample = `
name: Block List
url: https://block.example/
tags:
  - rust
  - systems
socials: {}
`;
  const parsed = parseFriendYaml(sample);
  assert.deepEqual(parsed.tags, ['rust', 'systems']);
  assert.deepEqual(parsed.socials, {});
});

test('validateFriendRecords accepts valid records and flags violations', () => {
  const valid = [
    {
      slug: 'alpha-blog',
      filePath: 'content/friends/alpha-blog.yaml',
      raw: '',
      data: {
        name: 'Alpha',
        url: 'https://alpha.example/',
        group: 'friends',
        tags: ['blog'],
        socials: { x: '@alpha', email: 'alpha@example.com' },
        hidden: false,
        lastChecked: '2027-01-01',
        order: 1,
      },
    },
  ];
  assert.deepEqual(validateFriendRecords(valid), []);

  const invalid = [
    ...valid,
    {
      slug: 'Bad_Slug',
      filePath: 'content/friends/Bad_Slug.yaml',
      raw: '',
      data: {
        name: '',
        url: 'https://www.alpha.example',
        group: 'unknown',
        tags: ['a', 'b', 'c', 'd', 'e'],
        socials: { x: 'javascript:alert(1)', myspace: 'nope' },
        hidden: 'no',
        lastChecked: '2027-02-30',
        order: 1.5,
      },
    },
  ];
  const issues = validateFriendRecords(invalid);
  assert.ok(issues.some((i) => i.message.includes('Invalid slug')));
  assert.ok(issues.some((i) => i.message.includes('Missing or empty "name"')));
  assert.ok(issues.some((i) => i.message.includes('Duplicate URL')));
  assert.ok(issues.some((i) => i.message.includes('Invalid "group"')));
  assert.ok(issues.some((i) => i.message.includes('at most 4')));
  assert.ok(issues.some((i) => i.message.includes('socials.x')));
  assert.ok(issues.some((i) => i.message.includes('socials.myspace')));
  assert.ok(issues.some((i) => i.message.includes('"hidden" must be a boolean')));
  assert.ok(issues.some((i) => i.message.includes('"lastChecked"')));
  assert.ok(issues.some((i) => i.message.includes('"order"')));
});

test('normalizeFriendUrlKey treats www and trailing slash as duplicates', () => {
  assert.equal(normalizeFriendUrlKey('https://www.example.com/'), normalizeFriendUrlKey('https://example.com'));
  assert.notEqual(
    normalizeFriendUrlKey('https://example.com/a/'),
    normalizeFriendUrlKey('https://example.com/b/'),
  );
});

test('normalizeSocialUrl matches domain rules', () => {
  assert.equal(normalizeSocialUrl('x', '@handle'), 'https://x.com/handle');
  assert.equal(normalizeSocialUrl('telegram', '@channel'), 'https://t.me/channel');
  assert.equal(normalizeSocialUrl('mastodon', '@me@mastodon.social'), 'https://mastodon.social/@me');
  assert.equal(normalizeSocialUrl('email', 'hi@example.com'), 'mailto:hi@example.com');
  assert.equal(normalizeSocialUrl('x', 'javascript:alert(1)'), '');
});

test('checkFriendUrl handles HEAD->GET fallback, bot protection, and retries', async () => {
  const methods = [];
  const head405Get200 = async (_url, init) => {
    methods.push(init.method);
    return new Response(null, { status: init.method === 'HEAD' ? 405 : 200 });
  };
  const ok = await checkFriendUrl('https://ok.example/', { fetchImpl: head405Get200, retryDelayMs: 0 });
  assert.deepEqual(ok, { url: 'https://ok.example/', reachable: true, status: 200 });
  assert.deepEqual(methods, ['HEAD', 'GET']);

  const bot = await checkFriendUrl('https://waf.example/', {
    fetchImpl: async () => new Response(null, { status: 403 }),
    retryDelayMs: 0,
  });
  assert.deepEqual(bot, {
    url: 'https://waf.example/',
    reachable: true,
    status: 403,
    note: 'bot-protected',
  });

  let attempts = 0;
  const flaky = await checkFriendUrl('https://flaky.example/', {
    fetchImpl: async () => {
      attempts += 1;
      return new Response(null, { status: attempts === 1 ? 502 : 200 });
    },
    retryDelayMs: 0,
  });
  assert.equal(flaky.reachable, true);
  assert.equal(attempts, 2);

  const dead = await checkFriendUrl('https://dead.example/', {
    fetchImpl: async () => new Response(null, { status: 404 }),
    retryDelayMs: 0,
  });
  assert.deepEqual(dead, {
    url: 'https://dead.example/',
    reachable: false,
    status: 404,
    reason: 'HTTP 404',
  });
});

test('updateFriendYaml hides, updates reason, and restores cleanly', () => {
  const original = `name: Example\nurl: https://example.com/\ngroup: friends\norder: 1\nhidden: false\n`;

  const hidden = updateFriendYaml(original, {
    hidden: true,
    hiddenReason: 'HTTP 404',
    lastChecked: '2027-01-02',
  });
  assert.equal(
    hidden,
    `name: Example\nurl: https://example.com/\ngroup: friends\norder: 1\nhidden: true\nhiddenReason: "HTTP 404"\nlastChecked: "2027-01-02"\n`,
  );
  const parsedHidden = parseFriendYaml(hidden);
  assert.equal(parsedHidden.hidden, true);
  assert.equal(parsedHidden.hiddenReason, 'HTTP 404');
  assert.equal(parsedHidden.lastChecked, '2027-01-02');

  const restored = updateFriendYaml(hidden, {
    hidden: false,
    lastChecked: '2027-01-03',
  });
  assert.equal(
    restored,
    `name: Example\nurl: https://example.com/\ngroup: friends\norder: 1\nhidden: false\nlastChecked: "2027-01-03"\n`,
  );
  const parsedRestored = parseFriendYaml(restored);
  assert.equal(parsedRestored.hidden, false);
  assert.equal(parsedRestored.hiddenReason, undefined);
  assert.equal(parsedRestored.lastChecked, '2027-01-03');

  assert.equal(decideAutoHide(false, undefined, { url: 'https://a.example/', reachable: false, reason: 'HTTP 404' }).action, 'hide');
  assert.equal(decideAutoHide(true, 'HTTP 404', { url: 'https://a.example/', reachable: true, status: 200 }).action, 'restore');
  assert.equal(decideAutoHide(true, 'HTTP 404', { url: 'https://a.example/', reachable: false, reason: 'HTTP 404' }).changed, false);
  assert.equal(decideAutoHide(false, undefined, { url: 'https://a.example/', reachable: true, status: 200 }).changed, false);
});
