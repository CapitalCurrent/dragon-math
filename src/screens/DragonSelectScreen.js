import React, { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { useGame } from '../context/GameContext';
import { DRAGON_LIST } from '../data/dragons';

import { EGG_ART, stylesAvailable, morphSetFor } from '../components/DragonSprite';
import { ART_STYLES, getArtStyle, setArtStyle } from '../utils/artStyle';
import { isPuppet, preloadPuppets } from '../components/PuppetScene';

// Art-style picker: only shown when at least one dragon has more than one style exported
// (the puppet dragons have one look, so they do not count).
function StylePicker({ style, onChange }) {
  const available = new Set(DRAGON_LIST.filter(d => !isPuppet(d)).flatMap(stylesAvailable));
  const choices = ART_STYLES.filter(s => available.has(s.id));
  if (choices.length < 2) return null;
  return (
    <div className="flex items-center gap-2 mb-5">
      <span className="text-xs uppercase tracking-wider text-gray-500">Art style</span>
      {choices.map(s => (
        <button
          key={s.id}
          onClick={() => onChange(s.id)}
          className="px-3 py-1 rounded-full text-sm font-bold transition-all"
          style={{
            background: style === s.id ? '#ff6b35' : '#ffffff12',
            color: style === s.id ? '#0a0a2a' : '#cbd5e1',
            border: `2px solid ${style === s.id ? '#ff9800' : '#ffffff25'}`,
          }}
        >
          {s.label}
        </button>
      ))}
    </div>
  );
}

export default function DragonSelectScreen() {
  const { selectDragon, level } = useGame();
  const isCounting = typeof level === 'string' && level.startsWith('0');
  // the chosen art style lives here so the egg portraits below re-render with it
  const [style, setStyle] = useState(getArtStyle());
  const changeStyle = (id) => { setArtStyle(id); setStyle(id); };
  // the puppet dragons' pictures (about 2 MB each) start loading while the eggs are being looked at
  useEffect(() => { preloadPuppets(); }, []);

  return (
    <div className="min-h-screen flex flex-col items-center px-4 py-8">
      <motion.h1
        className="text-3xl md:text-4xl font-black text-white mb-2"
        initial={{ opacity: 0, y: -20 }}
        animate={{ opacity: 1, y: 0 }}
      >
        Choose Your Egg!
      </motion.h1>
      <motion.p
        className="text-gray-400 mb-6 text-center"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 0.2 }}
      >
        {isCounting ? 'Count the dinos to hatch your dragon!' : 'Answer math facts to hatch your dragon and help it grow!'}
      </motion.p>

      <StylePicker style={style} onChange={changeStyle} />

      <div className="grid grid-cols-2 md:grid-cols-3 gap-4 max-w-3xl w-full">
        {DRAGON_LIST.map((dragon, index) => (
          <motion.button
            key={dragon.id}
            className="flex flex-col items-center p-5 rounded-2xl transition-all"
            style={{
              background: `linear-gradient(135deg, #0a0a2a, ${dragon.colors.primary}15)`,
              border: `3px solid ${dragon.colors.primary}40`,
            }}
            initial={{ opacity: 0, y: 30 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: index * 0.1 }}
            whileHover={{
              scale: 1.05,
              borderColor: dragon.colors.primary,
              boxShadow: `0 0 30px ${dragon.colors.glow}35`,
            }}
            whileTap={{ scale: 0.95 }}
            onClick={() => selectDragon(dragon.id)}
          >
            {/* Egg preview */}
            <div className="mb-3 h-[150px] flex items-end justify-center">
              <img
                src={morphSetFor(dragon, isPuppet(dragon) ? ART_STYLES[0].id : style)?.eggPortrait || EGG_ART[dragon.id]}
                alt={`${dragon.name} egg`}
                className="max-h-[150px] w-auto select-none pointer-events-none"
                style={{ filter: `drop-shadow(0 6px 16px ${dragon.colors.glow}45)` }}
              />
            </div>

            <h3
              className="text-lg font-bold"
              style={{ color: dragon.colors.accent }}
            >
              {dragon.name}
            </h3>

            <p className="text-xs text-gray-400 mt-1">
              {dragon.stages[0].description}
            </p>

            {/* Skill preview */}
            <div className="flex gap-1.5 mt-2">
              {dragon.skills.map((skill) => (
                <span key={skill.name} className="text-sm opacity-40" title={skill.name}>
                  {skill.icon}
                </span>
              ))}
            </div>
          </motion.button>
        ))}
      </div>
    </div>
  );
}
