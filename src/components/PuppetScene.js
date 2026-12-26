import React, { useEffect, useLayoutEffect, useRef } from 'react';
import { createPuppet, loadDragon } from '../puppet/dragonPuppet';
import { FROST } from '../puppet/frost';
import { EMBER } from '../puppet/ember';
import { dragonCamera, toCave } from '../puppet/camera';
import caveFrost from '../assets/art/cave-bg.webp';
import caveEmber from '../assets/art/cave-ember-pool.webp';

// The puppet dragons (Frost Wing v2.10.0, Ember Drake v2.12.0): her cave, her egg and the dragon that grows, drawn by
// src/puppet/dragonPuppet.js. The pictures live in public/<dragon>/ (about 115 small files each).
//
// In the game it replaces both the cave background and the dragon: one picture of the cave with her in it,
// framed by a camera so she always stands on the painted floor, in the space the game leaves for her
// (stageRef upright, left of the question sideways). The number she eats flies from the answer bubble
// into her mouth on a layer above the game's buttons.

const PUPPETS = { frost: { D: FROST, cave: caveFrost }, ember: { D: EMBER, cave: caveEmber } };
const baseOf = id => `${process.env.PUBLIC_URL || ''}/${id}`;
const VERSION = require('../../package.json').version;

export const isPuppet = dragon => !!PUPPETS[dragon?.id];
// start fetching the pictures early (the select screen), one dragon after the other, so the egg is there when it is picked
export const preloadPuppets = () => Object.values(PUPPETS).reduce((p, { D }) => p.then(() => loadDragon(D, baseOf(D.id), VERSION)).catch(() => {}), Promise.resolve());

const answersFor = progress => Math.round(Math.min(1, Math.max(0, progress || 0)) * 20);

export default function PuppetScene({
  dragon, mode = 'game', progress = 0, eating = false, showMerge = false, label = '', activeSkill = null,
  roundDone = false, onRoundDone,
  questionRef, stageRef, hudRef, rowLayout = false, onAge, size = 420,
}) {
  const { D, cave } = PUPPETS[dragon.id];
  const svgRef = useRef(null);
  const topRef = useRef(null);
  const eng = useRef(null);
  const cam = useRef(null);
  const n = mode === 'victory' ? 20 : answersFor(progress);
  const nRef = useRef(n);
  nRef.current = n;
  const fed = useRef(n);   // the answer she was last told about
  const onAgeRef = useRef(onAge);
  onAgeRef.current = onAge;
  const onRoundDoneRef = useRef(onRoundDone);
  onRoundDoneRef.current = onRoundDone;

  // the engine: one per mount (StrictMode mounts twice in development: the first is destroyed cleanly)
  useEffect(() => {
    const e = createPuppet(D, {
      svg: svgRef.current, top: topRef.current, base: baseOf(D.id), version: VERSION, cave,
      onAge: i => onAgeRef.current && onAgeRef.current(i),
    });
    eng.current = e;
    if (mode === 'victory') {
      // the last right answer, eaten again on the victory screen: she grows to fully grown and roars
      e.jump(19);
      fed.current = 20;
      let t = 0;
      e.ready.then(() => {
        t = setTimeout(() => e.feed(20, { label: String(label || '★'), from: [960, 330], r0: 40 }), 700);
      });
      return () => { clearTimeout(t); e.destroy(); eng.current = null; };
    }
    e.jump(nRef.current);
    fed.current = nRef.current;
    if (typeof window !== 'undefined') window.__puppet = e;   // for the browser checks (tools/dragon-morph)
    return () => {
      e.destroy();
      eng.current = null;
      if (window.__puppet === e) window.__puppet = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, D]);

  // the camera: re-framed whenever the screen or the game's layout changes size
  useLayoutEffect(() => {
    const svg = svgRef.current;
    if (!svg) return undefined;
    const place = () => {
      const e = eng.current;
      const box = svg.getBoundingClientRect();
      const W = box.width, H = box.height;
      if (!W || !H) return;
      let c;
      if (mode === 'victory') {
        // a portrait of her: the cave around the grown-up, her feet near the bottom of the frame
        c = dragonCamera(W, H, { l: 0.04 * W, t: 0.05 * H, r: 0.96 * W, b: 0.95 * H }, { cover: false, world: D.WORLD });
      } else {
        const hud = hudRef && hudRef.current ? hudRef.current.getBoundingClientRect() : null;
        // upright, her antlers may reach up beside the progress bar (it is short, and the badge sits higher)
        const topY = hud ? hud.bottom - box.top + (rowLayout ? 6 : -16) : 60;
        let stage;
        if (rowLayout) {
          const q = questionRef && questionRef.current ? questionRef.current.getBoundingClientRect() : null;
          stage = { l: 0, t: topY, r: q ? q.left - box.left - 12 : W * 0.55, b: H };
        } else {
          const p = stageRef && stageRef.current ? stageRef.current.getBoundingClientRect() : null;
          stage = p && p.height > 40
            ? { l: p.left - box.left, t: Math.min(topY, p.top - box.top), r: p.right - box.left, b: p.bottom - box.top }
            : { l: 0, t: topY, r: W, b: H * 0.5 };
        }
        c = dragonCamera(W, H, stage, { world: D.WORLD });
      }
      cam.current = c;
      if (e) e.setView(c.vb, c.covers);
    };
    place();
    const ro = typeof ResizeObserver === 'function' ? new ResizeObserver(place) : null;
    if (ro) {
      ro.observe(svg);
      if (stageRef && stageRef.current) ro.observe(stageRef.current);
      if (questionRef && questionRef.current) ro.observe(questionRef.current);
    }
    window.addEventListener('resize', place);
    const late = setTimeout(place, 400);   // fonts and the first question settle the layout
    return () => { if (ro) ro.disconnect(); window.removeEventListener('resize', place); clearTimeout(late); };
  }, [mode, D, rowLayout, stageRef, questionRef, hudRef]);

  // a right answer: the number leaves the answer bubble the moment the game sends it flying
  useEffect(() => {
    if (mode !== 'game' || !eating) return;
    const e = eng.current;
    if (!e) return;
    const target = nRef.current;
    fed.current = target;
    let from = null, r0 = 46;
    const q = questionRef && questionRef.current, c = cam.current;
    if (q && c) {
      const b = q.getBoundingClientRect(), sb = svgRef.current.getBoundingClientRect();
      from = toCave(c, [b.left + b.width / 2 - sb.left, b.top + b.height / 2 - sb.top]);
      r0 = (window.innerWidth >= 768 ? 56 : 48) / c.s;   // the answer bubble: w-24 / md:w-28
    }
    e.feed(target, { label: String(label), from, r0 });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [eating]);

  // the progress moved with no number flying (the dev panel): go straight there
  useEffect(() => {
    if (mode !== 'game' || showMerge || eating) return;
    if (n !== fed.current) { fed.current = n; if (eng.current) eng.current.jump(n); }
  }, [mode, n, showMerge, eating]);

  // a skill: she performs that power herself, in her cave, and it leaves its own mark (v2.11.0; Iona picked
  // them on the powers page 12/25). If she cannot (not loaded yet) she roars.
  useEffect(() => {
    if (mode !== 'game' || !activeSkill || !eng.current) return;
    if (!eng.current.power(activeSkill.name)) eng.current.roar();
  }, [mode, activeSkill]);

  // the round is over: the win screen waits until she has eaten the last number and finished any power (v2.11.0)
  useEffect(() => {
    if (mode !== 'game' || !roundDone) return;
    const t0 = Date.now();
    let quiet = 0;
    const id = setInterval(() => {
      const s = eng.current && eng.current.state();
      quiet = !s || (s.n >= nRef.current && !s.busy && !s.jobs) ? quiet + 1 : 0;
      if (quiet >= 4 || Date.now() - t0 > 12000) {   // still for 0.8 s (or 12 s at most)
        clearInterval(id);
        if (onRoundDoneRef.current) onRoundDoneRef.current();
      }
    }, 200);
    return () => clearInterval(id);
  }, [mode, roundDone]);

  if (mode === 'victory') {
    return (
      <div style={{
        width: size, height: size, position: 'relative', borderRadius: 28, overflow: 'hidden',
        boxShadow: `0 0 0 2px ${dragon.colors.primary}44, 0 18px 50px rgba(0,0,0,0.55), 0 0 60px ${dragon.colors.glow}55`,
        background: D.C.dark,
      }}>
        <svg ref={svgRef} role="img" aria-label={`Your ${D.label}, fully grown`}
          preserveAspectRatio="xMidYMid slice"
          style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', display: 'block' }} />
      </div>
    );
  }
  return (
    <>
      <svg ref={svgRef} role="img" aria-label={`Your ${D.label} dragon in her cave`}
        preserveAspectRatio="xMidYMid slice"
        style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', display: 'block', pointerEvents: 'none' }} />
      <svg ref={topRef} aria-hidden="true" preserveAspectRatio="xMidYMid slice"
        style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', display: 'block', pointerEvents: 'none', zIndex: 50 }} />
    </>
  );
}
