// Cloudflare Worker: accepts resolution submissions and appends them to data/resolutions.json.
// See worker/README.txt for setup. Required secret: GITHUB_TOKEN (fine-grained, this repo only, Contents: read/write).

const OWNER = 'amandacirillo';
const REPO = 'ringoesrampagers';
const BRANCH = 'main';
const PATH = 'data/resolutions.json';
const ALLOWED_ORIGINS = ['https://ringoesrampagers.org', 'https://www.ringoesrampagers.org', 'https://amandacirillo.github.io'];
const MAX_ENTRIES = 200;

function cors(origin) {
  return {
    'Access-Control-Allow-Origin': ALLOWED_ORIGINS.includes(origin) ? origin : ALLOWED_ORIGINS[0],
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
    'Vary': 'Origin',
  };
}

function reply(body, status, origin) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json', ...cors(origin) },
  });
}

const b64decode = s => new TextDecoder().decode(Uint8Array.from(atob(s.replace(/\n/g, '')), c => c.charCodeAt(0)));
const b64encode = s => btoa(String.fromCharCode(...new TextEncoder().encode(s)));

export default {
  async fetch(request, env) {
    const origin = request.headers.get('Origin') || '';
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors(origin) });
    if (request.method !== 'POST') return reply({ success: false, message: 'Method not allowed' }, 405, origin);
    if (!ALLOWED_ORIGINS.includes(origin)) return reply({ success: false, message: 'Forbidden' }, 403, origin);

    let input;
    try { input = await request.json(); } catch { return reply({ success: false, message: 'Bad request' }, 400, origin); }

    // Honeypot: real users never fill this hidden field
    if (input.website) return reply({ success: true }, 200, origin);

    const text = String(input.text || '').trim().slice(0, 200);
    const name = String(input.name || '').trim().slice(0, 40);
    if (!text) return reply({ success: false, message: 'Resolution is required' }, 400, origin);

    const api = `https://api.github.com/repos/${OWNER}/${REPO}/contents/${PATH}`;
    const headers = {
      'Authorization': `Bearer ${env.GITHUB_TOKEN}`,
      'Accept': 'application/vnd.github+json',
      'User-Agent': 'rampagers-resolutions-worker',
    };

    // Retry if the file changed between read and write (e.g. simultaneous submissions)
    for (let attempt = 0; attempt < 4; attempt++) {
      const cur = await fetch(`${api}?ref=${BRANCH}`, { headers });
      if (!cur.ok) return reply({ success: false, message: 'Could not read data' }, 502, origin);
      const file = await cur.json();

      let data;
      try { data = JSON.parse(b64decode(file.content)); } catch { data = { resolutions: [] }; }
      data.resolutions = Array.isArray(data.resolutions) ? data.resolutions : [];
      if (data.resolutions.length >= MAX_ENTRIES) return reply({ success: false, message: 'Submissions are full' }, 429, origin);
      data.resolutions.push({ name, text });

      const put = await fetch(api, {
        method: 'PUT',
        headers: { ...headers, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: 'New resolution submitted',
          content: b64encode(JSON.stringify(data, null, 2)),
          sha: file.sha,
          branch: BRANCH,
        }),
      });
      if (put.ok) return reply({ success: true }, 200, origin);
      if (put.status !== 409 && put.status !== 422) break;
    }
    return reply({ success: false, message: 'Could not save' }, 502, origin);
  },
};
