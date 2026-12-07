/* Grand Line Interactive Character Database, Vivre Card Dossier & Side-by-Side Compare.
   Purely read-only over CharacterDBIndex + /api/catalog/character + /api/community/aggregate.
   Never mutates op-tier-v5 or saved user rankings. */
(function (global) {
  'use strict';

  const TIER_SCORE = { 'S+': 7, S: 6, A: 5, B: 4, C: 3, D: 2, F: 1, '?': 0 };
  const MONTH_LABELS = [
    '', 'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December'
  ];

  const SBS_FIELDS = {
    hobby: 'Hobby',
    animal_association: 'Animal Resemblance',
    hypothetical_real_world_origin: 'Real-World Origin',
    sleep_schedule: 'Sleep Schedule',
    cooking_specialty: 'Cooking Specialty',
    flower_association: 'Flower',
    theme_color: 'Theme Color',
    least_favorite_food: 'Least Favorite Food',
    preferred_island_season: 'Favorite Island Season',
    affiliated_ship: 'Ship',
    character_scent: 'Scent',
    hypothetical_non_pirate_career: 'Alternate Career',
    ship_height_cm: 'Ship Height',
    ship_length_cm: 'Ship Length',
  };

  // In-memory session caches
  const catalogCache = new Map();
  const catalogInFlight = new Map();
  let communityCache = null;
  let communityPromise = null;

  function fetchCharacterCatalog(id) {
    const key = String(id);
    if (catalogCache.has(key)) return Promise.resolve(catalogCache.get(key));
    if (catalogInFlight.has(key)) return catalogInFlight.get(key);
    const p = fetch('/api/catalog/character?id=' + encodeURIComponent(key), { credentials: 'same-origin' })
      .then(r => (r.ok ? r.json() : null))
      .then(data => {
        if (data && Array.isArray(data.facts)) {
          catalogCache.set(key, data);
          return data;
        }
        return null;
      })
      .catch(() => null)
      .finally(() => { catalogInFlight.delete(key); });
    catalogInFlight.set(key, p);
    return p;
  }

  function fetchCommunityStats() {
    if (communityCache) return Promise.resolve(communityCache);
    if (communityPromise) return communityPromise;
    communityPromise = fetch('/api/community/summary', { credentials: 'same-origin' })
      .then(r => (r.ok ? r.json() : null))
      .then(data => {
        if (data && Array.isArray(data.characters)) {
          const map = new Map();
          for (const row of data.characters) {
            const cid = Number.isInteger(row?.id) ? row.id : row?.characterId;
            if (row && Number.isInteger(cid)) {
              map.set(cid, {
                ...row,
                characterId: cid,
                votes: Number.isFinite(row.voteCount) ? row.voteCount : (row.votes || 0)
              });
            }
          }
          communityCache = map;
          return map;
        }
        return new Map();
      })
      .catch(() => new Map())
      .finally(() => { communityPromise = null; });
    return communityPromise;
  }

  function useCommunityStats() {
    const React = global.React;
    const [stats, setStats] = React.useState(() => communityCache || new Map());
    React.useEffect(() => {
      let alive = true;
      fetchCommunityStats().then(m => { if (alive && m && m.size) setStats(m); });
      return () => { alive = false; };
    }, []);
    return stats;
  }

  function tierSlug(t) {
    if (!t) return 'none';
    if (t === 'S+') return 'splus';
    if (t === '?') return 'q';
    return String(t).toLowerCase();
  }

  function scoreToTierLabel(avg) {
    if (!Number.isFinite(avg)) return null;
    if (avg >= 6.4) return 'S+';
    if (avg >= 5.5) return 'S';
    if (avg >= 4.5) return 'A';
    if (avg >= 3.5) return 'B';
    if (avg >= 2.5) return 'C';
    if (avg >= 1.5) return 'D';
    return 'F';
  }

  // Log-smoothed visual width so normal humans AND 8,000cm giants remain readable side-by-side
  function visualHeightPct(cm, maxCm) {
    if (!Number.isFinite(cm) || !Number.isFinite(maxCm) || cm <= 0 || maxCm <= 0) return 0;
    const ratio = maxCm / Math.min(cm, maxCm);
    if (ratio <= 4.5) {
      return Math.max(8, Math.round((cm / maxCm) * 100));
    }
    const logVal = Math.log10(cm + 10);
    const logMax = Math.log10(maxCm + 10);
    return Math.max(12, Math.round((logVal / logMax) * 100));
  }

  function uniqueValues(facts, field) {
    const out = [];
    const seen = new Set();
    for (const f of facts || []) {
      if (f.field !== field || f.value == null) continue;
      const v = String(f.value).trim();
      const k = v.toLowerCase();
      if (v && !seen.has(k)) {
        seen.add(k);
        out.push(v);
      }
    }
    return out;
  }

  function HeightComparisonBar({ name, heightCm, refName, refCm }) {
    const React = global.React;
    const e = React.createElement;
    if (!Number.isFinite(heightCm) || heightCm <= 0) return null;
    const rName = refName || 'Luffy';
    const rCm = refCm || 174;
    const maxCm = Math.max(heightCm, rCm);
    const ratio = heightCm / rCm;
    const multText = Math.abs(ratio - 1) < 0.04
      ? `Same height as ${rName}`
      : ratio > 1
        ? `${ratio >= 10 ? Math.round(ratio) : ratio.toFixed(1)}× taller than ${rName}`
        : `${ratio.toFixed(2)}× ${rName}'s height`;

    return e('div', { className: 'vc-height-ruler' },
      e('div', { className: 'vc-height-head' },
        e('strong', null, 'Height Scale'),
        e('span', null, multText)
      ),
      e('div', { className: 'vc-height-bars' },
        e('div', { className: 'vc-height-row' },
          e('span', { style: { overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', fontWeight: 700 } }, name),
          e('div', { className: 'vc-height-track' },
            e('div', { className: 'vc-height-fill', style: { width: visualHeightPct(heightCm, maxCm) + '%' } })
          ),
          e('span', { style: { textAlign: 'right', fontWeight: 600 } }, heightCm.toLocaleString() + ' cm')
        ),
        e('div', { className: 'vc-height-row' },
          e('span', { style: { overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', opacity: 0.85 } }, rName),
          e('div', { className: 'vc-height-track' },
            e('div', { className: 'vc-height-fill is-ref', style: { width: visualHeightPct(rCm, maxCm) + '%' } })
          ),
          e('span', { style: { textAlign: 'right', opacity: 0.85 } }, rCm.toLocaleString() + ' cm')
        )
      )
    );
  }

  /* ── Vivre Card Panel (embedded inside CharacterDossier) ──────────── */
  function VivreCardPanel({
    char,
    assignments,
    onFilterDatabase,
    onToggleCompare,
    isCompared,
    onSendToBattle
  }) {
    const React = global.React;
    const e = React.createElement;
    const db = global.CharacterDBIndex;
    const meta = db ? db.getMeta(char.id) : null;
    const communityMap = useCommunityStats();
    const commRow = communityMap.get(char.id) || null;

    const [catalogPayload, setCatalogPayload] = React.useState(() => catalogCache.get(String(char.id)) || null);
    const [loading, setLoading] = React.useState(false);

    React.useEffect(() => {
      let alive = true;
      const cached = catalogCache.get(String(char.id));
      if (cached) {
        setCatalogPayload(cached);
        setLoading(false);
        return;
      }
      setCatalogPayload(null);
      setLoading(true);
      fetchCharacterCatalog(char.id).then(data => {
        if (!alive) return;
        setCatalogPayload(data);
        setLoading(false);
      });
      return () => { alive = false; };
    }, [char.id]);

    const facts = catalogPayload?.facts || [];
    const sources = catalogPayload?.sources || [];

    const abilities = uniqueValues(facts, 'abilities');
    const equipment = uniqueValues(facts, 'equipment');
    const limitations = uniqueValues(facts, 'limitations');
    const appearance = uniqueValues(facts, 'appearance');
    const sbsEntries = [];
    for (const [field, label] of Object.entries(SBS_FIELDS)) {
      const vals = uniqueValues(facts, field);
      if (vals.length) {
        let display = vals.join(' · ');
        if ((field === 'ship_height_cm' || field === 'ship_length_cm') && /^\d+$/.test(display)) {
          display = Number(display).toLocaleString() + ' cm';
        }
        sbsEntries.push({ field, label, value: display });
      }
    }

    const triggerFilter = patch => {
      if (typeof onFilterDatabase === 'function') onFilterDatabase(patch);
    };

    const vitals = [];
    if (meta?.era) {
      const chText = meta.ch != null && meta.ch > 0 ? `Ch. ${meta.ch}` : (meta.ch === 0 ? 'Ch. 0' : '');
      vitals.push({
        label: 'Debut',
        value: chText ? `${chText} · ${meta.era}` : meta.era,
        onClick: () => triggerFilter({ era: meta.era })
      });
    }
    if (meta?.h) {
      vitals.push({ label: 'Height', value: db.formatHeight(meta.h) });
    }
    if (meta?.a != null) {
      vitals.push({ label: 'Age', value: meta.aLabel || String(meta.a) });
    }
    if (meta?.b) {
      vitals.push({
        label: 'Birthday',
        value: db.formatBirthday(meta.b),
        onClick: () => triggerFilter({ birthMonth: String(meta.b[0]) })
      });
    }
    if (meta?.bt) {
      vitals.push({
        label: 'Blood Type',
        value: meta.bt,
        onClick: () => triggerFilter({ bloodType: meta.bt })
      });
    }
    if (meta?.o || meta?.pl) {
      const originLabel = meta.o && meta.pl && meta.pl.toLowerCase() !== meta.o.toLowerCase()
        ? `${meta.o} · ${meta.pl}`
        : (meta.o || meta.pl);
      vitals.push({
        label: 'Origin',
        value: originLabel,
        onClick: meta.o ? () => triggerFilter({ origin: meta.o }) : null
      });
    }
    if (meta?.sp) {
      vitals.push({
        label: 'Species',
        value: meta.sp,
        onClick: meta.spCat ? () => triggerFilter({ species: meta.spCat }) : null
      });
    }
    if (meta?.fc && meta.fc !== 'Independent & Other') {
      vitals.push({
        label: 'Faction',
        value: meta.fc,
        onClick: () => triggerFilter({ faction: meta.fc })
      });
    }
    if (meta?.food) {
      vitals.push({ label: 'Favorite Food', value: meta.food });
    }

    const commTier = commRow ? (commRow.consensusTier || scoreToTierLabel(commRow.avgScore)) : null;

    return e('section', { className: 'vc-panel', 'aria-label': 'Vivre Card profile' },
      e('div', { className: 'vc-section-head' },
        e('span', { className: 'vc-section-kicker' }, 'Vivre Card Profile'),
        e('div', { className: 'vc-action-row' },
          commTier && e('span', { className: 'db-subtitle-pill', title: `Community average across ${commRow.votes} crew votes` },
            `Crew Avg: ${commTier} (${commRow.votes})`
          ),
          typeof onToggleCompare === 'function' && e('button', {
            type: 'button',
            className: 'vc-action-btn' + (isCompared ? ' is-active' : ''),
            onClick: () => onToggleCompare(char.id)
          }, isCompared ? 'In Compare ✓' : 'Compare'),
          typeof onSendToBattle === 'function' && e('button', {
            type: 'button',
            className: 'vc-action-btn',
            onClick: () => onSendToBattle(char.id)
          },
            e('img', { src: 'assets/ui-icons/crossed-swords.png', alt: '', 'aria-hidden': true, className: 'gl-ui-icon', style: { width: 14, height: 14 } }),
            'Battle Arena'
          )
        )
      ),
      vitals.length > 0 && e('div', { className: 'vc-vitals-grid' },
        vitals.map(v => e('div', { key: v.label, className: 'vc-vital-card' },
          e('span', { className: 'vc-vital-label' }, v.label),
          v.onClick
            ? e('button', { type: 'button', className: 'vc-vital-val vc-trait-link', title: `Filter database by ${v.value}`, onClick: v.onClick }, v.value)
            : e('span', { className: 'vc-vital-val' }, v.value)
        ))
      ),
      meta?.h && char.id !== 0 && e(HeightComparisonBar, { name: char.name, heightCm: meta.h, refName: 'Monkey D. Luffy', refCm: 174 }),
      loading && e('p', { style: { fontSize: '0.85rem', opacity: 0.72, margin: 0 } }, 'Loading Vivre Card combat and canon records…'),
      (abilities.length > 0 || equipment.length > 0 || limitations.length > 0 || appearance.length > 0) && e('div', { className: 'vc-lore-grid' },
        abilities.length > 0 && e('div', { className: 'vc-lore-box' },
          e('h4', null, 'Abilities & Fighting Style'),
          e('ul', { className: 'vc-lore-list' }, abilities.map((t, i) => e('li', { key: i }, t)))
        ),
        equipment.length > 0 && e('div', { className: 'vc-lore-box' },
          e('h4', null, 'Equipment & Weapons'),
          e('ul', { className: 'vc-lore-list' }, equipment.map((t, i) => e('li', { key: i }, t)))
        ),
        appearance.length > 0 && e('div', { className: 'vc-lore-box' },
          e('h4', null, 'Appearance'),
          e('ul', { className: 'vc-lore-list' }, appearance.map((t, i) => e('li', { key: i }, t)))
        ),
        limitations.length > 0 && e('div', { className: 'vc-lore-box' },
          e('h4', null, 'Notable Battles & Limits'),
          e('ul', { className: 'vc-lore-list' }, limitations.map((t, i) => e('li', { key: i }, t)))
        )
      ),
      sbsEntries.length > 0 && e('div', { className: 'vc-sbs-inset' },
        e('span', { className: 'vc-section-kicker' }, 'SBS Corner Trivia'),
        e('div', { className: 'vc-sbs-grid' },
          sbsEntries.map(s => e('div', { key: s.field },
            e('strong', { style: { fontSize: '0.78rem', opacity: 0.8 } }, s.label + ': '),
            e('span', null, s.value)
          ))
        )
      ),
      sources.length > 0 && e('details', { className: 'vc-sources-details' },
        e('summary', null, `Verified Sources (${sources.length}) · Spoiler-safe through Ep. 1138 / Ch. 1104`),
        e('ul', { className: 'vc-sources-list' },
          sources.map(src => e('li', { key: src.id },
            src.url
              ? e('a', { href: src.url, target: '_blank', rel: 'noopener noreferrer' }, src.title || src.id)
              : (src.title || src.id)
          ))
        )
      )
    );
  }

  /* ── Interactive Character Database Workspace (replaces Roster tab) ── */
  function CharacterDatabaseWorkspace({
    activeCharacters,
    allCharacters,
    assignments,
    favorites,
    skipped,
    PortraitComponent,
    getAffiliation,
    getSummary,
    getArchivedLabel,
    onToggleFavorite,
    onOpenDossier,
    compareIds,
    onToggleCompare,
    onOpenCompare,
    externalFilter,
    onConsumeExternalFilter
  }) {
    const React = global.React;
    const e = React.createElement;
    const { useState, useMemo, useEffect } = React;
    const db = global.CharacterDBIndex;
    const communityMap = useCommunityStats();

    const [viewMode, setViewMode] = useState('cards'); // 'cards' | 'table'
    const [query, setQuery] = useState('');
    const [era, setEra] = useState('All');
    const [faction, setFaction] = useState('All');
    const [species, setSpecies] = useState('All');
    const [origin, setOrigin] = useState('All');
    const [birthMonth, setBirthMonth] = useState('All'); // 'All' | 'today' | 'this-month' | '1'..'12'
    const [bloodType, setBloodType] = useState('All');
    const [rankStatus, setRankStatus] = useState('all'); // all|ranked|unranked|skipped|archived|S+|S|A|B|C|D|F|?
    const [favoritesOnly, setFavoritesOnly] = useState(false);
    const [abilitiesOnly, setAbilitiesOnly] = useState(false);
    const [significantOnly, setSignificantOnly] = useState(false);
    const [sortBy, setSortBy] = useState('chrono');
    const [limit, setLimit] = useState(60);

    // Apply cross-link filter dispatched from any Character Dossier
    useEffect(() => {
      if (!externalFilter) return;
      setQuery(externalFilter.query ?? '');
      setEra(externalFilter.era ?? 'All');
      setFaction(externalFilter.faction ?? 'All');
      setSpecies(externalFilter.species ?? 'All');
      setOrigin(externalFilter.origin ?? 'All');
      setBirthMonth(externalFilter.birthMonth ?? 'All');
      setBloodType(externalFilter.bloodType ?? 'All');
      setRankStatus(externalFilter.rankStatus ?? 'all');
      setFavoritesOnly(Boolean(externalFilter.favoritesOnly));
      setAbilitiesOnly(Boolean(externalFilter.abilitiesOnly));
      setSignificantOnly(Boolean(externalFilter.significantOnly));
      setLimit(60);
      if (typeof onConsumeExternalFilter === 'function') onConsumeExternalFilter();
    }, [externalFilter]);

    const eraOrder = db?.ERA_ORDER || [];

    // Precompute facet options with character counts
    const facets = useMemo(() => {
      const eraCounts = new Map();
      const factionCounts = new Map();
      const speciesCounts = new Map();
      const originCounts = new Map();
      const bloodCounts = new Map();
      for (const c of activeCharacters) {
        const m = db?.getMeta(c.id);
        if (!m) continue;
        eraCounts.set(m.era, (eraCounts.get(m.era) || 0) + 1);
        factionCounts.set(m.fc, (factionCounts.get(m.fc) || 0) + 1);
        speciesCounts.set(m.spCat, (speciesCounts.get(m.spCat) || 0) + 1);
        if (m.o) originCounts.set(m.o, (originCounts.get(m.o) || 0) + 1);
        if (m.bt) bloodCounts.set(m.bt, (bloodCounts.get(m.bt) || 0) + 1);
      }
      const sortAlpha = entries => entries.sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
      return {
        eraCounts,
        factions: sortAlpha([...factionCounts.entries()]),
        species: sortAlpha([...speciesCounts.entries()]),
        origins: sortAlpha([...originCounts.entries()]),
        bloodTypes: sortAlpha([...bloodCounts.entries()]),
      };
    }, [activeCharacters]);

    const today = useMemo(() => {
      const d = new Date();
      return { month: d.getMonth() + 1, day: d.getDate() };
    }, []);

    const results = useMemo(() => {
      const pool = rankStatus === 'archived'
        ? allCharacters.filter(c => !activeCharacters.some(a => a.id === c.id))
        : activeCharacters;

      const q = query.trim().toLowerCase();
      const chQueryMatch = q.match(/^(?:ch\.?\s*|chapter\s+)(\d+)$/i);
      const chQueryNum = chQueryMatch ? Number(chQueryMatch[1]) : null;

      let list = pool.filter(c => {
        const m = db?.getMeta(c.id);
        if (era !== 'All' && m?.era !== era) return false;
        if (faction !== 'All' && m?.fc !== faction) return false;
        if (species !== 'All' && m?.spCat !== species) return false;
        if (origin !== 'All' && m?.o !== origin) return false;
        if (bloodType !== 'All' && m?.bt !== bloodType) return false;
        if (abilitiesOnly && !m?.ab) return false;
        if (favoritesOnly && !favorites.has(c.id)) return false;
        if (significantOnly && db?.isSignificant && !db.isSignificant(c)) return false;

        if (birthMonth !== 'All') {
          if (!m?.b) return false;
          if (birthMonth === 'today') {
            if (m.b[0] !== today.month || m.b[1] !== today.day) return false;
          } else if (birthMonth === 'this-month') {
            if (m.b[0] !== today.month) return false;
          } else if (m.b[0] !== Number(birthMonth)) {
            return false;
          }
        }

        const tier = assignments[c.id];
        if (rankStatus === 'ranked' && !tier) return false;
        if (rankStatus === 'unranked' && (tier || skipped.has(c.id))) return false;
        if (rankStatus === 'skipped' && !skipped.has(c.id)) return false;
        if (['S+', 'S', 'A', 'B', 'C', 'D', 'F', '?'].includes(rankStatus) && tier !== rankStatus) return false;

        if (q) {
          if (chQueryNum != null) {
            if (m?.ch !== chQueryNum) return false;
          } else {
            const hay = [
              c.name,
              getAffiliation ? getAffiliation(c) : '',
              m?.aff || '',
              m?.sp || '',
              m?.o || '',
              m?.pl || '',
              m?.food || '',
              m?.era || '',
              getSummary ? getSummary(c) : ''
            ].join(' ').toLowerCase();
            if (!hay.includes(q)) return false;
          }
        }
        return true;
      });

      list = list.slice();
      if (sortBy === 'chrono') {
        list.sort((a, b) => (db ? db.compareChrono(a, b) : a.id - b.id));
      } else if (sortBy === 'height-desc') {
        list.sort((a, b) => {
          const ha = db?.getMeta(a.id)?.h ?? -1;
          const hb = db?.getMeta(b.id)?.h ?? -1;
          if (hb !== ha) return hb - ha;
          return a.id - b.id;
        });
      } else if (sortBy === 'height-asc') {
        list.sort((a, b) => {
          const ha = db?.getMeta(a.id)?.h ?? 9999999;
          const hb = db?.getMeta(b.id)?.h ?? 9999999;
          if (ha !== hb) return ha - hb;
          return a.id - b.id;
        });
      } else if (sortBy === 'age-desc') {
        list.sort((a, b) => {
          const aa = db?.getMeta(a.id)?.a ?? -1;
          const ab = db?.getMeta(b.id)?.a ?? -1;
          if (ab !== aa) return ab - aa;
          return a.id - b.id;
        });
      } else if (sortBy === 'age-asc') {
        list.sort((a, b) => {
          const aa = db?.getMeta(a.id)?.a ?? 9999999;
          const ab = db?.getMeta(b.id)?.a ?? 9999999;
          if (aa !== ab) return aa - ab;
          return a.id - b.id;
        });
      } else if (sortBy === 'birthday') {
        list.sort((a, b) => {
          const ba = db?.getMeta(a.id)?.b;
          const bb = db?.getMeta(b.id)?.b;
          const ka = ba ? ba[0] * 100 + ba[1] : 9999;
          const kb = bb ? bb[0] * 100 + bb[1] : 9999;
          if (ka !== kb) return ka - kb;
          return a.name.localeCompare(b.name);
        });
      } else if (sortBy === 'your-tier') {
        list.sort((a, b) => {
          const ta = assignments[a.id] ? (TIER_SCORE[assignments[a.id]] ?? -1) : -2;
          const tb = assignments[b.id] ? (TIER_SCORE[assignments[b.id]] ?? -1) : -2;
          if (tb !== ta) return tb - ta;
          return db ? db.compareChrono(a, b) : a.id - b.id;
        });
      } else if (sortBy === 'community') {
        list.sort((a, b) => {
          const ca = communityMap.get(a.id);
          const cb = communityMap.get(b.id);
          const sa = ca ? ca.avgScore : -1;
          const sb = cb ? cb.avgScore : -1;
          if (sb !== sa) return sb - sa;
          return (cb?.votes || 0) - (ca?.votes || 0) || a.id - b.id;
        });
      } else if (sortBy === 'name') {
        list.sort((a, b) => a.name.localeCompare(b.name));
      }
      return list;
    }, [
      activeCharacters, allCharacters, assignments, skipped, favorites,
      query, era, faction, species, origin, birthMonth, bloodType,
      rankStatus, favoritesOnly, abilitiesOnly, significantOnly, sortBy, communityMap, today
    ]);

    const significantCount = useMemo(
      () => (db?.isSignificant ? activeCharacters.filter(c => db.isSignificant(c)).length : activeCharacters.length),
      [activeCharacters]
    );

    const hasFilters = Boolean(
      query || era !== 'All' || faction !== 'All' || species !== 'All' ||
      origin !== 'All' || birthMonth !== 'All' || bloodType !== 'All' ||
      rankStatus !== 'all' || favoritesOnly || abilitiesOnly || significantOnly
    );

    const clearAll = () => {
      setQuery('');
      setEra('All');
      setFaction('All');
      setSpecies('All');
      setOrigin('All');
      setBirthMonth('All');
      setBloodType('All');
      setRankStatus('all');
      setFavoritesOnly(false);
      setAbilitiesOnly(false);
      setSignificantOnly(false);
      setLimit(60);
    };

    const activeChips = [];
    if (era !== 'All') activeChips.push({ k: 'era', label: `Arc: ${era}`, clear: () => setEra('All') });
    if (faction !== 'All') activeChips.push({ k: 'faction', label: `Faction: ${faction}`, clear: () => setFaction('All') });
    if (species !== 'All') activeChips.push({ k: 'species', label: `Species: ${species}`, clear: () => setSpecies('All') });
    if (origin !== 'All') activeChips.push({ k: 'origin', label: `Origin: ${origin}`, clear: () => setOrigin('All') });
    if (bloodType !== 'All') activeChips.push({ k: 'blood', label: `Blood Type: ${bloodType}`, clear: () => setBloodType('All') });
    if (birthMonth !== 'All') {
      const lbl = birthMonth === 'today' ? 'Born Today' : birthMonth === 'this-month' ? `Born in ${MONTH_LABELS[today.month]}` : `Born in ${MONTH_LABELS[Number(birthMonth)]}`;
      activeChips.push({ k: 'bday', label: lbl, clear: () => setBirthMonth('All') });
    }
    if (rankStatus !== 'all') activeChips.push({ k: 'rank', label: `Rank: ${rankStatus}`, clear: () => setRankStatus('all') });
    if (favoritesOnly) activeChips.push({ k: 'fav', label: 'Favorites', clear: () => setFavoritesOnly(false) });
    if (abilitiesOnly) activeChips.push({ k: 'ab', label: 'Documented Abilities', clear: () => setAbilitiesOnly(false) });
    if (significantOnly) activeChips.push({ k: 'sig', label: 'Significant Characters', clear: () => setSignificantOnly(false) });

    const visibleSlice = results.slice(0, limit);

    return e('section', { className: 'roster-workspace db-workspace', 'aria-labelledby': 'roster-title' },
      /* Header */
      e('header', { className: 'db-header-bar' },
        e('div', { className: 'db-title-group' },
          e('h2', { id: 'roster-title' }, 'Character Database'),
          e('span', { className: 'roster-count db-subtitle-pill', role: 'status', 'aria-live': 'polite' },
            `${results.length.toLocaleString()} ${results.length === 1 ? 'character' : 'characters'}`
          )
        ),
        e('div', { className: 'db-header-actions' },
          e('div', { className: 'db-view-toggle', role: 'group', 'aria-label': 'Database view mode' },
            e('button', { type: 'button', className: 'db-view-btn' + (viewMode === 'cards' ? ' is-active' : ''), onClick: () => setViewMode('cards') }, 'Cards'),
            e('button', { type: 'button', className: 'db-view-btn' + (viewMode === 'table' ? ' is-active' : ''), onClick: () => setViewMode('table') }, 'Ledger Table')
          ),
          e('button', {
            type: 'button',
            className: 'db-compare-open-btn' + (compareIds.length === 2 ? ' has-pair' : ''),
            onClick: () => onOpenCompare && onOpenCompare(),
            disabled: compareIds.length < 2,
            title: compareIds.length < 2 ? 'Click VS on any 2 characters to compare them side-by-side' : 'Open side-by-side Vivre Card comparison'
          }, `Compare (${compareIds.length}/2)`)
        )
      ),

      /* Chronological Story Era Ribbon */
      e('div', { className: 'db-era-ribbon', role: 'tablist', 'aria-label': 'Filter by chronological story arc' },
        e('button', {
          type: 'button',
          className: 'db-era-pill' + (era === 'All' ? ' is-active' : ''),
          onClick: () => { setEra('All'); setLimit(60); }
        }, 'All Eras ', e('small', null, activeCharacters.length)),
        eraOrder.map(er => {
          const cnt = facets.eraCounts.get(er) || 0;
          if (!cnt) return null;
          return e('button', {
            key: er,
            type: 'button',
            className: 'db-era-pill' + (era === er ? ' is-active' : ''),
            onClick: () => { setEra(er); setLimit(60); }
          }, er + ' ', e('small', null, cnt));
        })
      ),

      /* Multi-Facet Filter Deck */
      e('div', { className: 'db-filter-deck' },
        e('div', { className: 'db-filter-row' },
          e('div', { className: 'db-search-wrap' },
            e('img', { src: 'assets/ui-icons/spyglass.png', alt: '', 'aria-hidden': true }),
            e('input', {
              type: 'search',
              className: 'db-search-input',
              'aria-label': 'Search characters, crews, food, origins, or chapters',
              placeholder: 'Search name, crew, origin, food, or "Ch. 828"…',
              value: query,
              onChange: ev => { setQuery(ev.target.value); setLimit(60); }
            })
          ),
          e('select', { className: 'db-select', 'aria-label': 'Filter by faction', value: faction, onChange: ev => { setFaction(ev.target.value); setLimit(60); } },
            e('option', { value: 'All' }, 'All Factions'),
            facets.factions.map(([f, cnt]) => e('option', { key: f, value: f }, `${f} (${cnt})`))
          ),
          e('select', { className: 'db-select', 'aria-label': 'Filter by species', value: species, onChange: ev => { setSpecies(ev.target.value); setLimit(60); } },
            e('option', { value: 'All' }, 'All Species'),
            facets.species.map(([s, cnt]) => e('option', { key: s, value: s }, `${s} (${cnt})`))
          ),
          e('select', { className: 'db-select', 'aria-label': 'Filter by origin sea', value: origin, onChange: ev => { setOrigin(ev.target.value); setLimit(60); } },
            e('option', { value: 'All' }, 'All Seas'),
            facets.origins.map(([o, cnt]) => e('option', { key: o, value: o }, `${o} (${cnt})`))
          ),
          e('select', { className: 'db-select', 'aria-label': 'Filter by birthday', value: birthMonth, onChange: ev => { setBirthMonth(ev.target.value); setLimit(60); } },
            e('option', { value: 'All' }, 'Any Birthday'),
            e('option', { value: 'today' }, 'Born Today'),
            e('option', { value: 'this-month' }, `Born in ${MONTH_LABELS[today.month]}`),
            MONTH_LABELS.slice(1).map((m, idx) => e('option', { key: m, value: String(idx + 1) }, m))
          ),
          e('select', { className: 'db-select', 'aria-label': 'Filter by your rank', value: rankStatus, onChange: ev => { setRankStatus(ev.target.value); setLimit(60); } },
            e('option', { value: 'all' }, 'All Ranks'),
            e('option', { value: 'ranked' }, 'Ranked'),
            e('option', { value: 'unranked' }, 'Unranked'),
            e('option', { value: 'skipped' }, 'Skipped'),
            e('option', { value: 'S+' }, 'Tier S+'),
            e('option', { value: 'S' }, 'Tier S'),
            e('option', { value: 'A' }, 'Tier A'),
            e('option', { value: 'B' }, 'Tier B'),
            e('option', { value: 'C' }, 'Tier C'),
            e('option', { value: 'D' }, 'Tier D'),
            e('option', { value: 'F' }, 'Tier F'),
            e('option', { value: '?' }, 'Tier ?'),
            e('option', { value: 'archived' }, 'Archived / Unverified')
          ),
          e('button', { type: 'button', className: 'db-clear-btn', disabled: !hasFilters, onClick: clearAll }, 'Clear')
        ),
        e('div', { className: 'db-filter-row-secondary' },
          e('div', { className: 'db-filter-secondary-controls' },
            e('select', { className: 'db-select is-sort', 'aria-label': 'Sort characters', value: sortBy, onChange: ev => { setSortBy(ev.target.value); setLimit(60); } },
              e('option', { value: 'chrono' }, 'Sort: Chronological (Ch. 1→1104)'),
              e('option', { value: 'height-desc' }, 'Sort: Height (Tallest First)'),
              e('option', { value: 'height-asc' }, 'Sort: Height (Shortest First)'),
              e('option', { value: 'age-desc' }, 'Sort: Age (Oldest First)'),
              e('option', { value: 'age-asc' }, 'Sort: Age (Youngest First)'),
              e('option', { value: 'birthday' }, 'Sort: Birthday Calendar (Jan→Dec)'),
              e('option', { value: 'your-tier' }, 'Sort: Your Tier (S+→F)'),
              e('option', { value: 'community' }, 'Sort: Crew Consensus'),
              e('option', { value: 'name' }, 'Sort: Name (A→Z)')
            ),
            e('button', {
              type: 'button',
              className: 'db-toggle-chip' + (significantOnly ? ' is-active' : ''),
              'aria-pressed': significantOnly,
              title: 'Show named anime characters with speaking roles & canon notables (hides 0-line SBS/background extras)',
              onClick: () => { setSignificantOnly(v => !v); setLimit(60); }
            }, `Significant Only (${significantCount})`),
            e('button', {
              type: 'button',
              className: 'db-toggle-chip' + (favoritesOnly ? ' is-active' : ''),
              'aria-pressed': favoritesOnly,
              onClick: () => { setFavoritesOnly(v => !v); setLimit(60); }
            }, `★ Favorites (${favorites.size})`),
            e('button', {
              type: 'button',
              className: 'db-toggle-chip' + (abilitiesOnly ? ' is-active' : ''),
              'aria-pressed': abilitiesOnly,
              onClick: () => { setAbilitiesOnly(v => !v); setLimit(60); }
            }, 'Documented Abilities')
          ),
          activeChips.length > 0 && e('div', { className: 'db-active-chips' },
            activeChips.map(ch => e('span', { key: ch.k, className: 'db-active-chip' },
              ch.label,
              e('button', { type: 'button', 'aria-label': `Remove ${ch.label}`, onClick: ch.clear }, '×')
            ))
          )
        )
      ),

      /* Empty State */
      results.length === 0 && e('div', { className: 'roster-empty' }, 'No characters match those filters.'),

      /* View 1: Upgraded Vivre Cards Grid */
      results.length > 0 && viewMode === 'cards' && e('ul', { className: 'db-grid' },
        visibleSlice.map(c => {
          const m = db?.getMeta(c.id);
          const tier = assignments[c.id];
          const isFav = favorites.has(c.id);
          const isCmp = compareIds.includes(c.id);
          const comm = communityMap.get(c.id);
          const commTier = comm ? (comm.consensusTier || scoreToTierLabel(comm.avgScore)) : null;
          const affText = (getAffiliation && getAffiliation(c)) || m?.aff || '';
          const eraChip = m?.ch != null && m.ch > 0 ? `${m.era} · Ch.${m.ch}` : (m?.era || c.saga);

          const quickVitals = [];
          if (m?.h) quickVitals.push(`${m.h.toLocaleString()} cm`);
          if (m?.a != null) quickVitals.push(`Age ${m.a}`);
          if (m?.b) quickVitals.push(db.formatBirthday(m.b));
          if (m?.o) quickVitals.push(m.o);

          return e('li', { key: c.id, className: 'db-card' + (isCmp ? ' is-compared' : '') },
            e('div', { className: 'db-card-actions-overlay' },
              e('button', {
                type: 'button',
                className: 'db-card-icon-btn' + (isFav ? ' is-active' : ''),
                title: isFav ? `Remove ${c.name} from favorites` : `Favorite ${c.name}`,
                'aria-label': `${isFav ? 'Remove' : 'Add'} ${c.name} ${isFav ? 'from' : 'to'} favorites`,
                'aria-pressed': isFav,
                onClick: ev => { ev.stopPropagation(); onToggleFavorite(c.id); }
              }, isFav ? '★' : '☆'),
              e('button', {
                type: 'button',
                className: 'db-card-icon-btn' + (isCmp ? ' is-active' : ''),
                title: isCmp ? `Remove ${c.name} from Compare` : `Add ${c.name} to side-by-side Compare`,
                'aria-label': `Compare ${c.name}`,
                'aria-pressed': isCmp,
                onClick: ev => { ev.stopPropagation(); onToggleCompare(c.id); }
              }, 'VS')
            ),
            e('button', {
              type: 'button',
              className: 'db-card-open',
              'aria-label': `Open Vivre Card dossier for ${c.name}`,
              onClick: ev => onOpenDossier(c.id, ev)
            },
              e('div', { className: 'db-card-portrait', 'data-poster-frame': true, 'data-tier': tier || undefined },
                global.WantedPosters && e(global.WantedPosters.Chrome, { name: c.name }),
                e(PortraitComponent, { char: c, size: 196, rounded: 0 }),
                e('span', { className: `roster-rank rank-${tierSlug(tier)}` }, tier || '—'),
                e('span', { className: 'db-card-era-tag' }, eraChip)
              ),
              e('div', { className: 'db-card-body' },
                e('div', { className: 'db-card-name-row' },
                  e('h3', { title: c.name }, c.name, getArchivedLabel ? getArchivedLabel(c) : null)
                ),
                affText && e('span', { className: 'db-card-aff', title: affText }, affText),
                quickVitals.length > 0 && e('div', { className: 'db-card-vitals' },
                  quickVitals.slice(0, 3).map((v, i) => e('span', { key: i, className: 'db-card-vital' }, v))
                ),
                (commTier || skipped.has(c.id)) && e('div', { className: 'db-card-crew-avg' },
                  commTier ? e('span', null, `Crew Avg: ${commTier}`) : e('span', null, ''),
                  skipped.has(c.id) && e('span', { style: { opacity: 0.72 } }, 'Skipped')
                )
              )
            )
          );
        })
      ),

      /* View 2: Compact Ledger Table */
      results.length > 0 && viewMode === 'table' && e('div', { className: 'db-table-wrap' },
        e('table', { className: 'db-table' },
          e('thead', null,
            e('tr', null,
              e('th', null, 'Character'),
              e('th', null, 'Era / Debut'),
              e('th', null, 'Species'),
              e('th', null, 'Height'),
              e('th', null, 'Age'),
              e('th', null, 'Origin'),
              e('th', null, 'Birthday'),
              e('th', null, 'Your Tier'),
              e('th', null, 'Crew Avg'),
              e('th', null, 'Compare')
            )
          ),
          e('tbody', null,
            visibleSlice.map(c => {
              const m = db?.getMeta(c.id);
              const tier = assignments[c.id];
              const isCmp = compareIds.includes(c.id);
              const comm = communityMap.get(c.id);
              const commTier = comm ? (comm.consensusTier || scoreToTierLabel(comm.avgScore)) : null;
              const affText = (getAffiliation && getAffiliation(c)) || m?.aff || '—';
              return e('tr', { key: c.id, onClick: ev => onOpenDossier(c.id, ev) },
                e('td', null,
                  e('div', { className: 'db-table-char' },
                    e('div', { className: 'db-table-thumb' }, e(PortraitComponent, { char: c, size: 42, rounded: 0 })),
                    e('div', null,
                      e('div', { className: 'db-table-name' }, c.name),
                      e('div', { className: 'db-table-sub' }, affText)
                    )
                  )
                ),
                e('td', null, m?.era || c.saga, m?.ch != null && m.ch > 0 ? e('small', { style: { display: 'block', opacity: 0.72 } }, `Ch. ${m.ch}`) : null),
                e('td', null, m?.sp || c.species || '—'),
                e('td', { style: { whiteSpace: 'nowrap' } }, m?.h ? `${m.h.toLocaleString()} cm` : '—'),
                e('td', null, m?.aLabel || (m?.a != null ? String(m.a) : '—')),
                e('td', null, m?.o || '—'),
                e('td', { style: { whiteSpace: 'nowrap' } }, m?.b ? db.formatBirthday(m.b) : '—'),
                e('td', null, e('span', { className: `db-tier-chip is-${tierSlug(tier)}` }, tier || '—')),
                e('td', null, commTier ? e('span', { className: `db-tier-chip is-${tierSlug(commTier)}` }, commTier) : '—'),
                e('td', null,
                  e('button', {
                    type: 'button',
                    className: 'vc-action-btn' + (isCmp ? ' is-active' : ''),
                    onClick: ev => { ev.stopPropagation(); onToggleCompare(c.id); }
                  }, isCmp ? 'Selected' : 'VS')
                )
              );
            })
          )
        )
      ),

      results.length > limit && e('button', {
        type: 'button',
        className: 'db-load-more',
        onClick: () => setLimit(n => n + 60)
      }, `Load More (${(results.length - limit).toLocaleString()} remaining)`)
    );
  }

  /* ── Side-by-Side Compare Floating Tray & Modal ────────────────────── */
  function CompareTrayAndModal({
    compareIds,
    compareOpen,
    setCompareOpen,
    onClear,
    onRemove,
    charactersById,
    assignments,
    PortraitComponent,
    getAffiliation,
    onOpenDossier,
    onSimulateBattle
  }) {
    const React = global.React;
    const e = React.createElement;
    const db = global.CharacterDBIndex;
    const communityMap = useCommunityStats();

    const [catA, setCatA] = React.useState(null);
    const [catB, setCatB] = React.useState(null);

    const charA = compareIds[0] != null ? charactersById[compareIds[0]] : null;
    const charB = compareIds[1] != null ? charactersById[compareIds[1]] : null;

    React.useEffect(() => {
      if (!compareOpen || !charA || !charB) return;
      let alive = true;
      fetchCharacterCatalog(charA.id).then(d => { if (alive) setCatA(d); });
      fetchCharacterCatalog(charB.id).then(d => { if (alive) setCatB(d); });
      const onKey = ev => { if (ev.key === 'Escape') setCompareOpen(false); };
      window.addEventListener('keydown', onKey);
      return () => { alive = false; window.removeEventListener('keydown', onKey); };
    }, [compareOpen, charA?.id, charB?.id]);

    if (!charA) return null;

    const metaA = db?.getMeta(charA.id);
    const metaB = charB ? db?.getMeta(charB.id) : null;
    const commA = communityMap.get(charA.id);
    const commB = charB ? communityMap.get(charB.id) : null;

    const abA = uniqueValues(catA?.facts, 'abilities');
    const abB = uniqueValues(catB?.facts, 'abilities');
    const eqA = uniqueValues(catA?.facts, 'equipment');
    const eqB = uniqueValues(catB?.facts, 'equipment');

    return e(React.Fragment, null,
      /* Floating Bottom Tray */
      !compareOpen && e('aside', { className: 'vc-compare-tray', role: 'region', 'aria-label': 'Character comparison tray' },
        e('span', { className: 'vc-compare-slot' }, charA.name),
        e('span', { className: 'vc-compare-vs' }, 'VS'),
        charB
          ? e('span', { className: 'vc-compare-slot' }, charB.name)
          : e('span', { className: 'vc-compare-slot', style: { opacity: 0.72, fontStyle: 'italic' } }, 'Select 2nd character…'),
        charB && e('button', { type: 'button', className: 'vc-tray-btn', onClick: () => setCompareOpen(true) }, 'Compare'),
        charB && typeof onSimulateBattle === 'function' && e('button', {
          type: 'button',
          className: 'vc-tray-btn is-ghost',
          onClick: () => onSimulateBattle(charA.id, charB.id)
        }, 'Battle Arena'),
        e('button', { type: 'button', className: 'vc-tray-btn is-ghost', onClick: onClear }, 'Clear')
      ),

      /* Full Compare Modal */
      compareOpen && charB && e('div', {
        className: 'vc-compare-backdrop',
        role: 'dialog',
        'aria-modal': true,
        'aria-label': `Compare ${charA.name} and ${charB.name}`,
        onClick: ev => { if (ev.target === ev.currentTarget) setCompareOpen(false); }
      },
        e('div', { className: 'vc-compare-modal' },
          e('header', { className: 'vc-compare-modal-head' },
            e('h3', null, 'Vivre Card Comparison'),
            e('div', { style: { display: 'flex', gap: 8 } },
              typeof onSimulateBattle === 'function' && e('button', {
                type: 'button',
                className: 'vc-tray-btn',
                onClick: () => { setCompareOpen(false); onSimulateBattle(charA.id, charB.id); }
              }, 'Simulate in Battle Arena →'),
              e('button', { type: 'button', className: 'vc-tray-btn is-ghost', onClick: () => setCompareOpen(false) }, 'Close')
            )
          ),
          e('div', { className: 'vc-compare-body' },
            e('div', { className: 'vc-compare-heroes' },
              e('div', { className: 'vc-compare-hero' },
                e('div', { className: 'vc-compare-hero-img' }, e(PortraitComponent, { char: charA, size: 80, rounded: 0 })),
                e('div', null,
                  e('h4', null, charA.name),
                  e('div', { className: 'db-card-aff' }, (getAffiliation && getAffiliation(charA)) || metaA?.aff || charA.saga),
                  e('button', { type: 'button', className: 'vc-trait-link', style: { fontSize: '0.8rem', marginTop: 4 }, onClick: () => { setCompareOpen(false); onOpenDossier(charA.id); } }, 'Open Dossier')
                )
              ),
              e('div', { style: { textAlign: 'center', fontFamily: "'Pirata One', Georgia, serif", fontSize: '1.5rem', color: '#9c6e1c' } }, 'VS'),
              e('div', { className: 'vc-compare-hero' },
                e('div', { className: 'vc-compare-hero-img' }, e(PortraitComponent, { char: charB, size: 80, rounded: 0 })),
                e('div', null,
                  e('h4', null, charB.name),
                  e('div', { className: 'db-card-aff' }, (getAffiliation && getAffiliation(charB)) || metaB?.aff || charB.saga),
                  e('button', { type: 'button', className: 'vc-trait-link', style: { fontSize: '0.8rem', marginTop: 4 }, onClick: () => { setCompareOpen(false); onOpenDossier(charB.id); } }, 'Open Dossier')
                )
              )
            ),
            metaA?.h && metaB?.h && e(HeightComparisonBar, { name: charA.name, heightCm: metaA.h, refName: charB.name, refCm: metaB.h }),
            e('table', { className: 'vc-compare-table' },
              e('tbody', null,
                [
                  ['Your Tier', assignments[charA.id] || 'Unranked', assignments[charB.id] || 'Unranked'],
                  ['Crew Consensus', commA ? `${commA.consensusTier || scoreToTierLabel(commA.avgScore)} (${commA.votes})` : '—', commB ? `${commB.consensusTier || scoreToTierLabel(commB.avgScore)} (${commB.votes})` : '—'],
                  ['Era / Debut', metaA?.ch ? `${metaA.era} · Ch. ${metaA.ch}` : (metaA?.era || charA.saga), metaB?.ch ? `${metaB.era} · Ch. ${metaB.ch}` : (metaB?.era || charB.saga)],
                  ['Species', metaA?.sp || charA.species || '—', metaB?.sp || charB.species || '—'],
                  ['Height', metaA?.h ? db.formatHeight(metaA.h) : '—', metaB?.h ? db.formatHeight(metaB.h) : '—'],
                  ['Age', metaA?.aLabel || (metaA?.a != null ? String(metaA.a) : '—'), metaB?.aLabel || (metaB?.a != null ? String(metaB.a) : '—')],
                  ['Birthday', metaA?.b ? db.formatBirthday(metaA.b) : '—', metaB?.b ? db.formatBirthday(metaB.b) : '—'],
                  ['Blood Type', metaA?.bt || '—', metaB?.bt || '—'],
                  ['Origin', [metaA?.o, metaA?.pl].filter(Boolean).join(' · ') || '—', [metaB?.o, metaB?.pl].filter(Boolean).join(' · ') || '—'],
                  ['Favorite Food', metaA?.food || '—', metaB?.food || '—'],
                ].map(([label, aVal, bVal]) => e('tr', { key: label },
                  e('td', null, aVal),
                  e('th', null, label),
                  e('td', null, bVal)
                ))
              )
            ),
            (abA.length > 0 || abB.length > 0 || eqA.length > 0 || eqB.length > 0) && e('div', { className: 'vc-lore-grid' },
              e('div', { className: 'vc-lore-box' },
                e('h4', null, `${charA.name} · Abilities & Gear`),
                abA.length || eqA.length
                  ? e('ul', { className: 'vc-lore-list' }, [...abA, ...eqA].slice(0, 6).map((t, i) => e('li', { key: i }, t)))
                  : e('p', { style: { margin: 0, opacity: 0.72 } }, 'No combat abilities recorded in catalog.')
              ),
              e('div', { className: 'vc-lore-box' },
                e('h4', null, `${charB.name} · Abilities & Gear`),
                abB.length || eqB.length
                  ? e('ul', { className: 'vc-lore-list' }, [...abB, ...eqB].slice(0, 6).map((t, i) => e('li', { key: i }, t)))
                  : e('p', { style: { margin: 0, opacity: 0.72 } }, 'No combat abilities recorded in catalog.')
              )
            )
          )
        )
      )
    );
  }

  global.CharacterDatabase = Object.freeze({
    CharacterDatabaseWorkspace,
    VivreCardPanel,
    CompareTrayAndModal,
    fetchCharacterCatalog,
    fetchCommunityStats,
  });
})(typeof window !== 'undefined' ? window : globalThis);
