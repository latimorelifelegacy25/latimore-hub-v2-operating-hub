import React, { useEffect, useMemo, useRef, useState } from 'react';
import { BUSINESS_PLAN_CANON } from '../data/businessPlanCanon';

type PlanBlock =
  | { type: 'h'; level: number; text: string; id: string }
  | { type: 'p'; text: string }
  | { type: 'table'; title?: string; headers: string[]; rows: string[][] };

const PLAN_DATA_FILE = 'data/latimore_strategic_business_plan_blocks.json';

function safeId(raw: string) {
  return (raw || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60);
}

export default function BusinessPlan() {
  const [blocks, setBlocks] = useState<PlanBlock[]>([]);
  const [loadErr, setLoadErr] = useState<string | null>(null);
  const [q, setQ] = useState('');
  const [activeId, setActiveId] = useState<string | null>(null);
  const contentRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        setLoadErr(null);
        const url = `${import.meta.env.BASE_URL}${PLAN_DATA_FILE}`;
        const res = await fetch(url);
        if (!res.ok) throw new Error(`Failed to load business plan data (${res.status})`);
        const data = await res.json();
        if (!cancelled) setBlocks(Array.isArray(data?.blocks) ? data.blocks : []);
      } catch (e: any) {
        if (!cancelled) setLoadErr(e?.message || 'Failed to load business plan data');
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const outline = useMemo(() => {
    const items = blocks
      .filter((b): b is Extract<PlanBlock, { type: 'h' }> => b.type === 'h')
      .filter((h) => h.level <= 3)
      .map((h) => ({
        ...h,
        key: h.id || safeId(h.text),
      }));

    const query = q.trim().toLowerCase();
    if (!query) return items;
    return items.filter((i) => i.text.toLowerCase().includes(query));
  }, [blocks, q]);

  const scrollTo = (id: string) => {
    const el = document.getElementById(id);
    if (!el) return;
    el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    setActiveId(id);
  };

  const copyCanon = async () => {
    try {
      await navigator.clipboard.writeText(BUSINESS_PLAN_CANON);
      alert('Copied Business Plan Canon to clipboard.');
    } catch {
      alert('Copy failed (clipboard permissions).');
    }
  };

  const copySection = async (headingId: string) => {
    const idx = blocks.findIndex((b) => b.type === 'h' && b.id === headingId);
    if (idx === -1) return;
    const heading = blocks[idx] as Extract<PlanBlock, { type: 'h' }>;
    const level = heading.level;

    const parts: string[] = [`${heading.text}`];
    for (let i = idx + 1; i < blocks.length; i++) {
      const b = blocks[i];
      if (b.type === 'h' && b.level <= level) break;
      if (b.type === 'p') parts.push(b.text);
      if (b.type === 'table') {
        parts.push('');
        parts.push(b.title ? `${b.title}` : 'Table');
        parts.push([b.headers.join(' | ')].join(''));
        parts.push(...b.rows.map((r) => r.join(' | ')));
      }
    }

    const payload = parts.filter(Boolean).join('\n\n');

    try {
      await navigator.clipboard.writeText(payload);
      alert('Section copied.');
    } catch {
      alert('Copy failed (clipboard permissions).');
    }
  };

  return (
    <div className="max-w-7xl mx-auto space-y-8 animate-fadeIn pb-32">
      <header className="flex flex-col xl:flex-row justify-between items-start xl:items-end gap-6">
        <div className="space-y-2">
          <h1 className="text-4xl font-black text-slate-900 tracking-tight">Strategic Business Plan</h1>
          <p className="text-slate-500 font-medium tracking-wide">
            Embedded from your DOCX export — searchable outline, fast section copy, and download links.
          </p>
        </div>

        <div className="flex flex-wrap gap-3">
          <a
            className="px-6 py-4 rounded-2xl bg-slate-900 text-white text-[10px] font-black uppercase tracking-widest hover:bg-[#c5a059] transition-all"
            href={`${import.meta.env.BASE_URL}docs/Latimore Life & Legacy LLC- A Strategic Business Plan.docx`}
            target="_blank"
            rel="noopener"
          >
            Download DOCX
          </a>
          <a
            className="px-6 py-4 rounded-2xl bg-white text-slate-700 border border-slate-200 text-[10px] font-black uppercase tracking-widest hover:bg-slate-50 transition-all"
            href={`${import.meta.env.BASE_URL}docs/Latimore_30-Day_Social_Calendar_2026-02-09_to_2026-03-10.xlsx`}
            target="_blank"
            rel="noopener"
          >
            Download 30-Day Calendar
          </a>
          <button
            onClick={copyCanon}
            className="px-6 py-4 rounded-2xl bg-white text-slate-700 border border-slate-200 text-[10px] font-black uppercase tracking-widest hover:bg-slate-50 transition-all"
          >
            Copy Canon Summary
          </button>
        </div>
      </header>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-8">
        {/* Outline */}
        <aside className="xl:col-span-4 bg-white rounded-[2.5rem] border border-slate-100 shadow-sm overflow-hidden">
          <div className="p-8 border-b border-slate-100">
            <div className="flex items-center justify-between gap-4">
              <div>
                <h2 className="text-lg font-black text-slate-900 tracking-tight">Outline</h2>
                <p className="text-xs text-slate-500 mt-1">Jump to any main section (H1–H3).</p>
              </div>
              <div className="w-11 h-11 bg-[#c5a059]/10 rounded-2xl flex items-center justify-center">
                <i className="fa-solid fa-diagram-project text-[#c5a059]"></i>
              </div>
            </div>

            <div className="mt-5">
              <input
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Filter outline…"
                className="w-full px-5 py-4 rounded-2xl border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:ring-2"
              />
            </div>
          </div>

          <div className="max-h-[70vh] overflow-y-auto p-4 space-y-1">
            {loadErr ? (
              <div className="p-6 text-sm text-rose-600">{loadErr}</div>
            ) : outline.length ? (
              outline.map((h) => (
                <div key={h.key} className="group">
                  <button
                    onClick={() => scrollTo(h.id)}
                    className={`w-full text-left px-4 py-3 rounded-2xl border transition-all flex items-start gap-3 ${
                      activeId === h.id
                        ? 'bg-slate-900 text-white border-slate-900'
                        : 'bg-white text-slate-700 border-slate-100 hover:bg-slate-50'
                    }`}
                  >
                    <span className={`mt-0.5 text-[9px] font-black uppercase tracking-widest ${activeId === h.id ? 'text-white/80' : 'text-slate-400'}`}>
                      H{h.level}
                    </span>
                    <span className="text-sm font-bold leading-snug">{h.text}</span>
                  </button>

                  <div className="px-4 pb-3 pt-2">
                    <button
                      onClick={() => copySection(h.id)}
                      className="text-[10px] font-black uppercase tracking-widest text-slate-400 hover:text-[#c5a059] transition-all"
                    >
                      Copy section
                    </button>
                  </div>
                </div>
              ))
            ) : (
              <div className="p-6 text-sm text-slate-500">Loading…</div>
            )}
          </div>
        </aside>

        {/* Content */}
        <section className="xl:col-span-8" ref={contentRef}>
          <div className="bg-white rounded-[2.5rem] border border-slate-100 shadow-sm overflow-hidden">
            <div className="p-8 border-b border-slate-100">
              <h2 className="text-lg font-black text-slate-900 tracking-tight">Plan Text</h2>
              <p className="text-xs text-slate-500 mt-1">
                This is a readable extraction. For formatting / page layout, use the DOCX download.
              </p>
            </div>

            <div className="p-8 space-y-5">
              {!blocks.length && !loadErr ? (
                <div className="text-sm text-slate-500">Loading blocks…</div>
              ) : null}

              {blocks.map((b, idx) => {
                if (b.type === 'h') {
                  const Tag = (b.level === 1 ? 'h2' : b.level === 2 ? 'h3' : 'h4') as any;
                  return (
                    <div key={`${b.id}-${idx}`} className="pt-4">
                      <Tag
                        id={b.id}
                        className={`font-black text-slate-900 tracking-tight scroll-mt-24 ${
                          b.level === 1
                            ? 'text-2xl'
                            : b.level === 2
                              ? 'text-xl'
                              : 'text-lg'
                        }`}
                      >
                        {b.text}
                      </Tag>
                    </div>
                  );
                }

                if (b.type === 'table') {
                  return (
                    <div key={`t-${idx}`} className="bg-slate-50/60 border border-slate-100 rounded-3xl p-6 overflow-x-auto">
                      {b.title ? <p className="text-sm font-black text-slate-800 mb-3">{b.title}</p> : null}
                      <table className="w-full text-sm">
                        <thead>
                          <tr>
                            {b.headers.map((h, i) => (
                              <th key={i} className="text-left text-[10px] font-black uppercase tracking-widest text-slate-400 pb-3 pr-4">
                                {h}
                              </th>
                            ))}
                          </tr>
                        </thead>
                        <tbody>
                          {b.rows.map((row, rIdx) => (
                            <tr key={rIdx} className="border-t border-slate-200/60">
                              {row.map((cell, cIdx) => (
                                <td key={cIdx} className="py-3 pr-4 text-slate-600 align-top leading-relaxed">
                                  {cell}
                                </td>
                              ))}
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  );
                }

                return (
                  <p key={`p-${idx}`} className="text-sm text-slate-700 leading-relaxed">
                    {b.text}
                  </p>
                );
              })}
            </div>
          </div>

          <div className="mt-8 bg-white rounded-[2.5rem] border border-slate-100 shadow-sm p-8">
            <h3 className="text-lg font-black text-slate-900 tracking-tight">Canon Snapshot</h3>
            <p className="text-xs text-slate-500 mt-1">This is what the AI co-pilot sees as permanent context.</p>
            <pre className="mt-5 p-6 bg-slate-900 text-slate-100 rounded-3xl overflow-x-auto text-[12px] leading-relaxed">
              {BUSINESS_PLAN_CANON}
            </pre>
          </div>
        </section>
      </div>
    </div>
  );
}
