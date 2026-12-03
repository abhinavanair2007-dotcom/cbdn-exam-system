const fs = require('fs');
let h = fs.readFileSync('source.html', 'utf8');

const re = /if \(window\.claude && window\.claude\.use\) \{\s*db = await Promise\.race\(\[window\.claude\.use\('db'\)[^\n]*\n\s*\}/;
if (!re.test(h)) { console.error('ERROR: could not find the Store.init block. source.html must be the full original file.'); process.exit(1); }

const replacement = `if (window.CBDN_CONFIG && window.supabase && !/YOUR-/.test(window.CBDN_CONFIG.url + window.CBDN_CONFIG.key)) {
        try {
          db = makeSupabaseDb();
          const bad = await db._check();
          if (bad) { db = null; setTimeout(() => alert('Could not connect to Supabase:\\n' + bad), 600); }
        } catch (e) { db = null; setTimeout(() => alert('Supabase setup error:\\n' + e.message), 600); }
      } else { setTimeout(() => alert('config.js is missing, or still contains the placeholder URL or key.'), 600); }`;
h = h.replace(re, () => replacement);

const tags = `<script src="https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.45.4/dist/umd/supabase.js"></script>
<script src="config.js"></script>
<script src="supabase-adapter.js"></script>
</head>`;
if (!h.includes('</head>')) { console.error('ERROR: no </head> in source.html'); process.exit(1); }
h = h.replace('</head>', () => tags);

fs.mkdirSync('public', { recursive: true });
fs.writeFileSync('public/index.html', h);
fs.copyFileSync('config.js', 'public/config.js');
fs.copyFileSync('supabase-adapter.js', 'public/supabase-adapter.js');

const test = `<!doctype html><meta charset="utf-8"><title>Supabase test</title>
<body style="font-family:sans-serif;padding:20px"><h2>Supabase connection test</h2>
<pre id="o" style="font-size:16px;white-space:pre-wrap"></pre>
<script src="https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.45.4/dist/umd/supabase.js"></script>
<script src="config.js"></script>
<script>
(async()=>{const o=document.getElementById('o');const log=t=>o.textContent+=t+'\\n';
const c=window.CBDN_CONFIG; if(!c){log('FAIL: config.js did not load');return;}
log('URL: '+c.url); log('Key: '+String(c.key).slice(0,10)+'... length '+String(c.key).length);
if(!window.supabase){log('FAIL: supabase library did not load');return;}
const sb=supabase.createClient(c.url,c.key);
let r=await sb.from('docs').upsert({coll:'test',id:'t1',data:{ok:true}});
log('WRITE: '+(r.error?'FAIL '+JSON.stringify(r.error):'OK'));
r=await sb.from('docs').select('id').eq('coll','test');
log('READ: '+(r.error?'FAIL '+JSON.stringify(r.error):'OK'));
r=await sb.from('docs').delete().eq('coll','test');
log('DELETE: '+(r.error?'FAIL '+JSON.stringify(r.error):'OK'));
})();
</script>`;
fs.writeFileSync('public/test.html', test);
console.log('Built public/index.html and public/test.html');