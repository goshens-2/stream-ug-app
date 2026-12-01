"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { createClient } from "@/lib/supabase/client";

type VJ = { id: string; name: string; slug: string; bio: string | null; avatar_url: string | null };
type Movie = { id: string; title: string; poster_url: string | null; category_id: string | null };
type Category = { id: string; name: string };

export default function VJDirectoryPage() {
  const [vjs, setVjs] = useState<VJ[]>([]);
  const [moviesByVj, setMoviesByVj] = useState<Record<string, Movie[]>>({});
  const [categories, setCategories] = useState<Record<string, string[]>>({});
  const [samples, setSamples] = useState<Record<string, Movie[]>>({});
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const rotateSamples = (all: Record<string, Movie[]>, names: Record<string, string[]>) => {
    const next: Record<string, Movie[]> = {};
    Object.entries(all).forEach(([id, movies]) => {
      if (!movies.length) { next[id] = []; return; }
      const catNames = names[id] || [];
      const preferred = catNames.length > 1
        ? movies.filter((m) => m.category_id && catNames.includes(m.category_id))
        : movies;
      const pool = preferred.length ? preferred : movies;
      const shuffled = [...pool].sort(() => Math.random() - 0.5);
      next[id] = shuffled.slice(0, 3);
    });
    setSamples(next);
  };

  useEffect(() => {
    let active = true;
    void (async () => {
      const supabase = createClient();
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) { window.location.replace("/login"); return; }
      const [{ data: vjRows, error: vjError }, { data: categoryRows }] = await Promise.all([
        supabase.from("vjs").select("id,name,slug,bio,avatar_url").eq("is_active", true).order("name"),
        supabase.from("categories").select("id,name"),
      ]);
      if (!active) return;
      if (vjError) { setError(vjError.message); setLoading(false); return; }
      const list = (vjRows || []) as VJ[];
      setVjs(list);
      const categoryNames = Object.fromEntries(((categoryRows || []) as Category[]).map((x) => [x.id, x.name]));
      const links = await supabase.from("content_vjs").select("vj_id,content_id").in("vj_id", list.length ? list.map((v) => v.id) : ["00000000-0000-0000-0000-000000000000"]);
      if (!active) return;
      if (links.error) { setError(links.error.message); setLoading(false); return; }
      const ids = [...new Set((links.data || []).map((x: { content_id: string }) => x.content_id))];
      const { data: movieRows, error: movieError } = ids.length
        ? await supabase.from("content").select("id,title,poster_url,category_id").in("id", ids)
        : { data: [] as Movie[], error: null };
      if (!active) return;
      if (movieError) { setError(movieError.message); setLoading(false); return; }
      const movies = (movieRows || []) as Movie[];
      const byVj: Record<string, Movie[]> = {};
      const catsByVj: Record<string, string[]> = {};
      for (const vj of list) {
        const assigned = (links.data || []).filter((x: { vj_id: string }) => x.vj_id === vj.id)
          .map((x: { content_id: string }) => movies.find((m) => m.id === x.content_id))
          .filter((m): m is Movie => Boolean(m));
        byVj[vj.id] = assigned;
        catsByVj[vj.id] = [...new Set(assigned.map((m) => m.category_id).filter((x): x is string => Boolean(x)))];
      }
      setMoviesByVj(byVj);
      setCategories(Object.fromEntries(Object.entries(catsByVj).map(([id, cats]) => [id, cats.map((c) => categoryNames[c] || c)])));
      rotateSamples(byVj, catsByVj);
      setLoading(false);
    })();
    return () => { active = false; };
  }, []);

  useEffect(() => {
    const timer = window.setInterval(() => rotateSamples(moviesByVj, categories), 600000);
    return () => window.clearInterval(timer);
  }, [moviesByVj, categories]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return vjs;
    return vjs.filter((vj) => vj.name.toLowerCase().includes(q) ||
      (moviesByVj[vj.id] || []).some((m) => m.title.toLowerCase().includes(q)));
  }, [search, vjs, moviesByVj]);

  return (
    <main className="min-h-screen bg-[#08090c] text-white">
      <header className="sticky top-0 z-20 border-b border-white/10 bg-[#08090c]/90 px-3 py-3 backdrop-blur-xl sm:px-5">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3">
          <Link href="/browse" className="text-lg font-black tracking-[.18em]">STREAM<span className="text-[#f04455]"> UG</span></Link>
          <Link href="/browse" className="rounded-full border border-white/15 px-3 py-2 text-xs font-semibold text-white/70 hover:bg-white/10">← Browse</Link>
        </div>
      </header>
      <div className="mx-auto max-w-6xl px-3 py-6 sm:px-5 sm:py-9">
        <p className="text-[10px] font-black uppercase tracking-[.24em] text-[#ff8791]">STREAM UG · VJ COLLECTION</p>
        <h1 className="mt-2 text-2xl font-black tracking-tight sm:text-4xl">Choose your VJ</h1>
        <p className="mt-2 max-w-xl text-sm leading-6 text-white/50">Explore translated movies and find titles by VJ or movie name.</p>
        <div className="mt-5">
          <label htmlFor="vj-search" className="sr-only">Search VJs or movies</label>
          <input id="vj-search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search VJ name or movie…" className="w-full rounded-xl border border-white/15 bg-[#141720] px-4 py-3 text-sm outline-none placeholder:text-white/35 focus:border-[#f04455] sm:max-w-xl" />
        </div>
        {loading ? <p className="mt-8 animate-pulse text-sm text-white/40">Loading VJ profiles…</p> :
          error ? <p role="alert" className="mt-7 rounded-xl border border-red-400/20 p-4 text-sm text-red-200">{error}</p> :
          !filtered.length ? <div className="mt-7 rounded-xl border border-dashed border-white/15 p-8 text-center text-sm text-white/45">{search ? "No VJs or movies matched your search." : "No VJ profiles have been added yet."}</div> :
          <div className="mt-7 grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-3">
            {filtered.map((vj) => (
              <article key={vj.id} className="min-w-0 overflow-hidden rounded-2xl border border-white/10 bg-gradient-to-br from-[#171a23] to-[#101117] shadow-lg">
                <div className="flex items-start gap-4 p-4 sm:p-5">
                  <div className="h-20 w-20 shrink-0 overflow-hidden rounded-xl border border-white/10 bg-white/10 sm:h-24 sm:w-24">
                    {vj.avatar_url ? <img src={vj.avatar_url} alt={vj.name} className="h-full w-full object-cover" /> :
                      <div className="grid h-full place-items-center text-xl font-black text-white/70">{vj.name.charAt(0).toUpperCase()}</div>}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-[10px] font-black uppercase tracking-[.18em] text-[#ff8791]">STREAM UG VJ</p>
                    <h2 className="mt-1 break-words text-lg font-black sm:text-xl">{vj.name}</h2>
                    <p className="mt-2 line-clamp-3 text-sm leading-6 text-white/60">{vj.bio || "Movies translated and presented by " + vj.name + "."}</p>
                  </div>
                </div>
                <div className="px-4 pb-3 sm:px-5">
                  <div className="flex flex-wrap gap-2">
                    {(categories[vj.id] || []).slice(0, 3).map((name) => <span key={name} className="max-w-full truncate rounded-full border border-white/10 bg-white/5 px-2.5 py-1.5 text-xs font-semibold text-white/70">{name}</span>)}
                    {!categories[vj.id]?.length && <span className="text-[10px] text-white/35">Categories coming soon</span>}
                  </div>
                </div>
                <div className="grid grid-cols-3 gap-2 px-4 pb-4 sm:gap-3 sm:px-5">
                  {(samples[vj.id] || []).map((movie) => (
                    <Link key={movie.id} href={"/content/" + movie.id} className="group min-w-0 overflow-hidden rounded-xl border border-white/10 bg-black/20">
                      <div className="aspect-[2/3] overflow-hidden bg-white/5">
                        {movie.poster_url ? <img src={movie.poster_url} alt={movie.title} loading="lazy" className="h-full w-full object-cover transition group-hover:scale-105" /> : <div className="grid h-full place-items-center p-2 text-center text-[9px] font-bold text-white/60">{movie.title}</div>}
                      </div>
                      <p className="line-clamp-2 min-h-10 px-2 py-2 text-xs font-semibold leading-4 text-white/75">{movie.title}</p>
                    </Link>
                  ))}
                  {!samples[vj.id]?.length && <div className="col-span-3 rounded-lg border border-dashed border-white/10 px-2 py-3 text-center text-[10px] text-white/35">Movie samples appear when titles are assigned.</div>}
                </div>
                <div className="border-t border-white/10 p-4 sm:p-5">
                  <Link href={"/vj/" + encodeURIComponent(vj.slug)} className="block w-full rounded-xl bg-[#e73545] px-4 py-3 text-center text-sm font-black text-white transition hover:bg-[#f04455]">Browse all movies by this VJ ↗</Link>
                </div>
              </article>
            ))}
          </div>}
      </div>
    </main>
  );
}
