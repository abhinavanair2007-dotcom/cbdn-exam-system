const fs = require('fs');
let h = fs.readFileSync('source.html', 'utf8');

/* 1. Replace the Claude-only db lookup with Supabase (falls back to local mode if not configured) */
const re = /if \(window\.claude && window\.claude\.use\) \{\s*db = await Promise\.race\(\[window\.claude\.use\('db'\)[^\n]*\n\s*\}/;
if (!re.test(h)) { console.error('Could not find the Store.init block. Is source.html the full, unmodified file?'); process.exit(1); }
h = h.replace(re, "if (window.CBDN_CONFIG && window.supabase && !/YOUR-/.test(window.CBDN_CONFIG.url)) db = makeSupabaseDb();");

/* 2. Load the Supabase library, config and adapter before the app script */
const tags = `<script src="https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.45.4/dist/umd/supabase.js"></script>
<script src="config.js"></script>
<script src="supabase-adapter.js"></script>
</head>`;
if (!h.includes('</head>')) { console.error('No </head> found'); process.exit(1); }
h = h.replace('</head>', tags);

fs.mkdirSync('public', { recursive: true });
fs.writeFileSync('public/index.html', h);
fs.copyFileSync('config.js', 'public/config.js');
fs.copyFileSync('supabase-adapter.js', 'public/supabase-adapter.js');
fs.writeFileSync('public/.nojekyll', '');
console.log('Built public/index.html');