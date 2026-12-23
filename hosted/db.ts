/** Saved data in Supabase, behind the same small interface the claude.ai database has. */
import type { SupabaseClient } from '@supabase/supabase-js';
import type { Db, Query, Snapshot } from '../src/lib/claude';

const RETRY = 15_000;

/** data/users/<id>[/lists/<list>][/<doc>] */
export function place(path: string): { list: string; id?: string } {
  const [, , , ...rest] = path.split('/');
  return rest[0] === 'lists' ? { list: rest[1], id: rest[2] } : { list: 'main', id: rest[0] };
}

export function accountDb(supabase: SupabaseClient, userId: string): Db {
  let writing = 0;
  let writes = 0;
  const refreshers = new Set<() => void>();

  async function write(job: () => PromiseLike<{ error: unknown }>): Promise<void> {
    writing += 1;
    writes += 1;
    try {
      const { error } = await job();
      if (error) throw error;
    } finally { writing -= 1; }
  }

  function query(path: string, newest = false, max = 1000): Query {
    return {
      orderBy: (_field, dir) => query(path, dir === 'desc', max),
      limit: (n) => query(path, newest, n),
      onSnapshot(next: (s: Snapshot) => void, onError?: (e: unknown) => void) {
        let retry: ReturnType<typeof setTimeout> | undefined;
        const load = async (): Promise<void> => {
          clearTimeout(retry);
          const before = writes;
          const { data, error } = await supabase.from('docs').select('id,data')
            .eq('user_id', userId).eq('list', place(path).list)
            .order('created_at', { ascending: !newest }).limit(max);
          if (error) { onError?.(error); retry = setTimeout(load, RETRY); return; }
          // Something was saved while this was loading, so it may be out of date.
          if (writing || writes !== before) { retry = setTimeout(load, 500); return; }
          next({ metadata: { fromCache: false }, docs: data.map((d) => ({ id: d.id as string, data: () => d.data as unknown })) });
        };
        refreshers.add(() => void load());
        void load();
      },
    };
  }

  // Pick up changes made on another device.
  const refresh = () => { if (document.visibilityState === 'visible') for (const go of refreshers) go(); };
  document.addEventListener('visibilitychange', refresh);
  addEventListener('online', refresh);

  return {
    doc(path) {
      const { list, id } = place(path);
      return {
        set: (data) => write(() => supabase.from('docs').upsert({ user_id: userId, list, id, data })),
        delete: () => write(() => supabase.from('docs').delete().eq('user_id', userId).eq('list', list).eq('id', id!)),
      };
    },
    collection: (path) => query(path),
  };
}
