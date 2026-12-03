function makeSupabaseDb() {
  const sb = supabase.createClient(CBDN_CONFIG.url, CBDN_CONFIG.key);
  const listeners = {};
  sb.channel('docs-rt')
    .on('postgres_changes', { event: '*', schema: 'public', table: 'docs' }, p => {
      const row = p.eventType === 'DELETE' ? p.old : p.new;
      const l = row && listeners[row.coll];
      if (l) l(p.eventType, row);
    })
    .subscribe();

  const chk = r => { if (r.error) { console.error('Supabase error:', r.error); throw r.error; } return r; };

  return {
    async _check() {
      const r = await sb.from('docs').select('id').limit(1);
      return r.error ? (r.error.message || JSON.stringify(r.error)) : null;
    },
    collection(c) {
      const blob = c === 'blobs';
      return {
        doc(id) {
          return {
            async set(data) {
              chk(blob
                ? await sb.from('blobs').upsert({ id, data })
                : await sb.from('docs').upsert({ coll: c, id, data, updated_at: new Date().toISOString() }));
            },
            async delete() {
              chk(blob
                ? await sb.from('blobs').delete().eq('id', id)
                : await sb.from('docs').delete().eq('coll', c).eq('id', id));
            },
            async get() {
              const r = chk(blob
                ? await sb.from('blobs').select('data').eq('id', id).maybeSingle()
                : await sb.from('docs').select('data').eq('coll', c).eq('id', id).maybeSingle());
              return { exists: !!r.data, data: () => r.data && r.data.data };
            }
          };
        },
        orderBy() { return this; },
        limit() { return this; },
        onSnapshot(cb, errCb) {
          const map = new Map();
          const emit = () => cb({
            docs: [...map].map(([id, d]) => ({ id, data: () => d })),
            metadata: { fromCache: false }
          });
          listeners[c] = (type, row) => {
            if (type === 'DELETE') map.delete(row.id); else map.set(row.id, row.data);
            emit();
          };
          (async () => {
            try {
              for (let from = 0; ; from += 1000) {
                const r = chk(await sb.from('docs').select('id,data').eq('coll', c).range(from, from + 999));
                r.data.forEach(x => map.set(x.id, x.data));
                if (r.data.length < 1000) break;
              }
              emit();
            } catch (e) { errCb && errCb(e); }
          })();
          return () => { delete listeners[c]; };
        }
      };
    }
  };
}