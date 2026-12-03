RESOLUTIONS WORKER SETUP (one time, ~10 minutes, free)

This tiny relay lets the public resolutions form add entries to
data/resolutions.json without exposing a GitHub token on the website.

1. Create a GitHub token (fine-grained):
   https://github.com/settings/personal-access-tokens/new
   - Repository access: Only select repositories -> ringoesrampagers
   - Permissions -> Repository permissions -> Contents: Read and write
   - Copy the token (starts with github_pat_...)

2. Create a free Cloudflare account: https://dash.cloudflare.com/sign-up

3. In Cloudflare: Workers & Pages -> Create -> Create Worker.
   Name it e.g. "rampagers-resolutions", click Deploy, then "Edit code".
   Replace the code with the contents of worker/resolutions-worker.js and Deploy.

4. Worker -> Settings -> Variables and Secrets -> Add:
   Type: Secret, Name: GITHUB_TOKEN, Value: (the token from step 1). Deploy.

5. Copy the worker URL (https://rampagers-resolutions.<you>.workers.dev) and
   paste it into resolutions.html at:   const WORKER_URL = '';

Notes:
- Submissions appear on the site about a minute after they are sent
  (GitHub Pages rebuild). Delete or edit entries any time in admin.html.
- Max 200 entries; text is limited to 200 characters, names to 40.
- Until WORKER_URL is set, the form keeps emailing submissions to you instead.
- If the token expires, submissions will fail until you create a new one
  and update the GITHUB_TOKEN secret.
