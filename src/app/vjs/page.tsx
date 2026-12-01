"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";

type VJ = { id: string; name: string; slug: string; bio: string | null; avatar_url: string | null };
type Movie = { id: string; title: string; poster_url: string | null; category_id: string | null };
type Category = { id: string; name: string };

export default function VJDirectoryPage() {
  const [vjs, setVjs] = useState<VJ[]>([]);
  const [samples, setSamples] = useState<Record<string, Movie[]>>({});
  const [categories, setCategories] = useState<Record<string, string[]>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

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
      const links = await supabase.from("content_vjs").select("vj_id,content_id").in("vj_id", list.map((v) => v.id).length ? list.map((v) => v.id) : ["00000000-0000-0000-0000-000000000000"]);
      if (!active) return;
      if (links.error) { setError(links.error.message); setLoading(false); return; }
      const ids = [...new Set((links.data || []).map((x: { content_id: string }) => x.content_id))];
      const { data: movieRows } = ids.length
        ? await supabase.from("content").select("id,title,poster_url,category_id").in("id", ids)
        : { data: [] as Movie[] };
      if (!active) return;
      const movies = (movieRows || []) as Movie[];
      const byVj: Record<string, Movie[]> = {};
      const catsByVj: Record<string, string[]> = {};
      for (const vj of list) {
        const assigned = (links.data || []).filter((x: { vj_id: string }) => x.vj_id === vj.id)
          .map((x: { content_id: string }) => movies.find((m) => m.id === x.content_id))
          .filter((m): m is Movie => Boolean(m));
        byVj[vj.id] = assigned.slice(0, 3);
        catsByVj[vj.id] = [...new Set(assigned.map((m) => m.category_id ? categoryNames[m.category_id] : null).filter((x): x is string => Boolean(x)))];
      }
      setSamples(byVj);
      setCategories(catsByVj);
      setLoading(false);
    })();
    return () => { active = false; };
  }, []);

  return (
    <main className="min-h-screen bg-[#08090c] text-white">
      <header className="sticky top-0 z-20 border-b border-white/10 bg-[#08090c]/90 px-4 py-4 backdrop-blur-xl sm:px-6">
        <div className="mx-auto flex max-w-5xl items-center justify-between">
          <Link href="/browse" className="text-lg font-black tracking-[.18em]">STREAM<span className="text-[#f04455]"> UG</span></Link>
          <Link href="/browse" className="rounded-full border border-white/15 px-4 py-2 text-xs font-semibold text-white/70 hover:bg-white/10">← Back to browse</Link>
        </div>
      </header>
      <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6 sm:py-12">
        <p className="text-[10px] font-black uppercase tracking-[.28em] text-[#ff8791]">STREAM UG · VJ COLLECTION</p>
        <h1 className="mt-2 text-3xl font-black tracking-tight sm:text-4xl">Choose your VJ</h1>
        <p className="mt-2 max-w-xl text-sm leading-6 text-white/50">Meet the voices behind your favourite translated movies. Pick a VJ to explore their movie categories.</p>
        {loading ? <p className="mt-10 animate-pulse text-sm text-white/40">Loading VJ profiles…</p> :
          error ? <p role="alert" className="mt-8 rounded-xl border border-red-400/20 p-4 text-sm text-red-200">{error}</p> :
          !vjs.length ? <div className="mt-8 rounded-2xl border border-dashed border-white/15 p-10 text-center text-sm text-white/45">No VJ profiles have been added yet.</div> :
          <div className="mt-7 space-y-4">
            {vjs.map((vj) => (
              <article key={vj.id} className="overflow-hidden rounded-2xl border border-white/10 bg-gradient-to-br from-[#171a23] to-[#101117] shadow-[0_16px_50px_rgba(0,0,0,.22)]">
                <div className="flex flex-col gap-4 p-4 sm:p-5">
                  <div className="flex items-start gap-3 sm:gap-4">
                    <div className="h-16 w-16 shrink-0 overflow-hidden rounded-2xl border border-white/10 bg-white/10 sm:h-20 sm:w-20">
                      {vj.avatar_url ? <img src={vj.avatar_url} alt={vj.name} className="h-full w-full object-cover" /> :
                        <div className="grid h-full place-items-center text-2xl font-black text-white/70">{vj.name.charAt(0).toUpperCase()}</div>}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-[9px] font-black uppercase tracking-[.2em] text-[#ff8791]">STREAM UG VJ</p>
                      <h2 className="mt-1 text-xl font-black sm:text-2xl">{vj.name}</h2>
                      <p className="mt-2 text-xs leading-5 text-white/60 sm:text-sm">{vj.bio || "Explore movies translated and presented by " + vj.name + "."}</p>
                    </div>
                    <Link href={"/vj/" + encodeURIComponent(vj.slug)} className="hidden shrink-0 rounded-xl bg-[#e73545] px-3 py-2.5 text-[10px] font-black leading-4 text-white shadow-lg shadow-red-950/30 transition hover:bg-[#f04455] sm:block">Browse VJ<br />movie categories ↗</Link>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {(categories[vj.id] || []).length ? categories[vj.id].slice(0, 5).map((name) => <span key={name} className="rounded-full border border-white/10 bg-white/5 px-3 py-1.5 text-[10px] font-semibold text-white/65">{name}</span>) : <span className="text-[10px] text-white/35">Categories will appear as movies are assigned</span>}
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    {(samples[vj.id] || []).length ? samples[vj.id].map((movie) => (
                      <Link key={movie.id} href={"/content/" + movie.id} className="group min-w-0 overflow-hidden rounded-xl border border-white/10 bg-black/20">
                        <div className="aspect-[4/3] overflow-hidden bg-white/5">
                          {movie.poster_url ? <img src={movie.poster_url} alt={movie.title} loading="lazy" className="h-full w-full object-cover transition group-hover:scale-105" /> : <div className="grid h-full place-items-center p-2 text-center text-[10px] font-bold text-white/60">{movie.title}</div>}
                        </div>
                        <p className="truncate px-2 py-2 text-[10px] font-semibold text-white/70">{movie.title}</p>
                      </Link>
                    )) : <div className="col-span-3 rounded-xl border border-dashed border-white/10 px-3 py-4 text-center text-[10px] text-white/35">Movie samples will appear here once titles are assigned to this VJ.</div>}
                  </div>
                  <Link href={"/vj/" + encodeURIComponent(vj.slug)} className="rounded-xl bg-[#e73545] px-4 py-3 text-center text-xs font-black text-white shadow-lg shadow-red-950/20 transition hover:bg-[#f04455] sm:hidden">Browse VJ movie categories ↗</Link>
                </div>
              </article>
            ))}
          </div>}
      </div>
    </main>
  );
}
