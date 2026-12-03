// Pull-request guard. Runs from the BASE branch (pull_request_target), never executes PR code:
// it only reads the PR's file list and diffs through the GitHub API, then reports to the maintainer.
// shortcut: pattern matching, not a real code audit; a human still reads every PR before merging.

const HIGH_PATHS = [
  [/^\.github\//, 'changes CI, the guard itself or repo automation'],
  [/^(package\.json|package-lock\.json|\.npmrc)$/, 'changes dependencies or install behaviour'],
  [/^(wrangler\.toml|vite\.config\.ts|tsconfig\.json|worker\/tsconfig\.json)$/, 'changes build or deploy configuration'],
  [/^worker\/(auth|index)\.ts$/, 'changes sign-in, sessions or the request router'],
  [/^(public\/data\/countries\.json|scripts\/(build-countries|check-india)\.py)$/, 'changes MAP BORDERS or their check'],
  [/^(LICENSE|LICENSE-CONTENT|CLA\.md|CONTRIBUTING\.md|CODE_OF_CONDUCT\.md|AGENTS\.md|CLAUDE\.md|SECURITY\.md)$/, 'changes licences or project rules'],
  [/\.(exe|dll|so|dylib|node|wasm|sh|bat|ps1|cmd|jar|bin)$/i, 'adds an executable or binary'],
  [/(^|\/)\.(env|dev\.vars)/, 'adds a secrets file'],
];

const HIGH_CODE = [
  [/\beval\s*\(|new Function\s*\(/, 'runs text as code (eval / new Function)'],
  [/child_process|execSync|spawnSync|\bexec\s*\(|\bspawn\s*\(/, 'runs shell commands'],
  [/\b(curl|wget)\b.*\|\s*(ba)?sh/, 'downloads and runs a script'],
  [/process\.env|import\.meta\.env\.(?!DEV|PROD|MODE)/, 'reads environment variables (possible secret access)'],
  [/document\.cookie|navigator\.clipboard|indexedDB|getUserMedia|geolocation/, 'touches cookies, clipboard, camera/mic or location'],
  [/\batob\s*\(|fromCharCode|\\x[0-9a-f]{2}\\x[0-9a-f]{2}\\x[0-9a-f]{2}/i, 'decodes hidden text (possible obfuscation)'],
  [/[A-Za-z0-9+/]{220,}={0,2}/, 'contains a very long encoded blob'],
  [/[‪-‮⁦-⁩]/, 'contains invisible text-direction characters (can disguise code)'],
  [/import\s*\(\s*['"`]https?:|<script[^>]+src=["']https?:/i, 'loads code from another website'],
  [/\b(postinstall|preinstall|prepare)\b\s*["']?\s*:/, 'adds an install script'],
  [/serializeAttachment|DB\.prepare\(|\.exec\(`/, 'touches stored data or database queries'],
];

// Hosts the project already talks to. Anything else in added code is flagged.
const ALLOWED_HOSTS = /^(localhost|127\.0\.0\.1|api\.open-meteo\.com|api\.resend\.com|texttospeech\.googleapis\.com|fonts\.(googleapis|gstatic)\.com|www\.w3\.org|creativecommons\.org|github\.com|open-meteo\.com)$/;
const URL_RE = /\b(?:https?|wss?):\/\/([a-z0-9.-]+)/gi;

const CONTENT_PATHS = /^(src\/shared\/(films|narration)\/|src\/shared\/world\.ts|src\/journey\/kits\/|docs\/|README\.md)/;
const SENSITIVE = /\b(war|wars|army|military|soldier|troops|missile|terror\w*|occup\w+|disputed|border\w*|annex\w*|invasion|invad\w+|genocide|apartheid|colon\w+|kashmir|ladakh|aksai|arunachal|tibet|taiwan|xinjiang|uyghur|hong kong|crimea|donbas|ukraine|palestin\w*|gaza|west bank|golan|jerusalem|hamas|hezbollah|zion\w*|jihad|caste|hindutva|khalistan|pok|modi|putin|trump|biden|netanyahu|xi jinping|election|regime|sanction\w*|refugee\w*|blasphem\w*|infidel\w*|kafir)\b/i;

/** files: [{filename, status, additions, patch?}] from the GitHub API. Returns { high: string[], review: string[] }. */
export function scan(files) {
  const high = new Set(), review = new Set();
  let added = 0;
  for (const f of files) {
    added += f.additions ?? 0;
    for (const [re, why] of HIGH_PATHS) if (re.test(f.filename)) high.add(`\`${f.filename}\`: ${why}`);
    if (f.status !== 'removed' && f.patch === undefined && (f.additions ?? 0) > 0) {
      review.add(`\`${f.filename}\`: diff too large or binary, could not be scanned. Read it by hand.`);
      continue;
    }
    const lines = (f.patch ?? '').split('\n').filter((l) => l.startsWith('+') && !l.startsWith('+++'));
    const isCode = /\.(ts|js|mjs|cjs|html|css|json|py|toml|yml|yaml)$/.test(f.filename);
    for (const line of lines) {
      if (isCode && !CONTENT_PATHS.test(f.filename)) {
        for (const [re, why] of HIGH_CODE) if (re.test(line)) high.add(`\`${f.filename}\`: ${why}`);
        for (const m of line.matchAll(URL_RE)) if (!ALLOWED_HOSTS.test(m[1].toLowerCase())) high.add(`\`${f.filename}\`: talks to a new website \`${m[1]}\``);
      }
      const hit = SENSITIVE.exec(line);
      if (hit && (CONTENT_PATHS.test(f.filename) || /\.(md|json|ts)$/.test(f.filename))) review.add(`\`${f.filename}\`: sensitive word "${hit[0]}"`);
    }
  }
  if (added > 1500) review.add(`Large change: ${added} added lines. Ask for it to be split.`);
  return { high: [...high], review: [...review] };
}

async function main() {
  const { GITHUB_TOKEN: token, REPO: repo, PR: pr, OWNER_LOGIN: owner } = process.env;
  const api = async (path, init) => {
    const r = await fetch(`https://api.github.com/repos/${repo}${path}`, {
      ...init, headers: { Authorization: `Bearer ${token}`, Accept: 'application/vnd.github+json', 'Content-Type': 'application/json' },
    });
    if (!r.ok) throw new Error(`${path}: ${r.status}`);
    return r.json();
  };
  const files = [];
  for (let page = 1; page <= 30; page++) {
    const batch = await api(`/pulls/${pr}/files?per_page=100&page=${page}`);
    files.push(...batch);
    if (batch.length < 100) break;
  }
  const { high, review } = scan(files);
  const info = await api(`/pulls/${pr}`);
  const first = !['OWNER', 'MEMBER', 'COLLABORATOR', 'CONTRIBUTOR'].includes(info.author_association);
  const list = (a) => a.slice(0, 40).map((x) => `- ${x}`).join('\n');
  const body = [
    '<!-- loners-guard -->',
    `### PR guard for @${owner}`,
    high.length ? `**HIGH RISK (${high.length}).** Do not run this code locally until each item is understood.\n${list(high)}` : 'No high-risk patterns found.',
    review.length ? `**Read carefully (${review.length}).**\n${list(review)}` : '',
    first ? 'This is the author\'s first contribution here.' : '',
    '_Automatic pattern check. It can miss things and it can over-warn; it does not replace reading the diff._',
  ].filter(Boolean).join('\n\n');
  const comments = await api(`/issues/${pr}/comments?per_page=100`);
  const mine = comments.find((c) => c.body?.includes('<!-- loners-guard -->'));
  if (mine) await api(`/issues/comments/${mine.id}`, { method: 'PATCH', body: JSON.stringify({ body }) });
  else await api(`/issues/${pr}/comments`, { method: 'POST', body: JSON.stringify({ body }) });
  const labels = [high.length ? 'guard: high risk' : 'guard: clean', ...(review.length ? ['guard: read carefully'] : [])];
  await api(`/issues/${pr}/labels`, { method: 'PUT', body: JSON.stringify({ labels }) }).catch(() => {});
  if (high.length) { console.log(body); process.exit(1); }
}

if (process.env.PR) await main();
