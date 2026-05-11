// Hidden Node Finder + KW Style Replacer 통합 플러그인

figma.showUI(__html__, { width: 380, height: 580, title: 'Hidden Node Finder' });

// ─── KW Design System 스타일 데이터 ───────────────────────────────────────────

var KW_STYLES = [
  { key: 'fdd214e185fb83e76e17efb060c75a4c0706d4e8', hex: '#121212', name: 'Dark/BG01_121212' },
  { key: '3a4297480319abc59600d0ce5a70eeef8601bff2', hex: '#121212', name: 'Dark/BG02_121212' },
  { key: '572fc8ef79920cc47d3a8a4a4a25396153dab381', hex: '#1C1C1C', name: 'Dark/grey01_1C1C1C' },
  { key: 'a53ac6386b8bbb66ed38c4fe524a3292a44f910f', hex: '#2C2C2C', name: 'Dark/grey03_2C2C2C' },
  { key: 'e1c62701deba38d32cd224ca8cf03fd5ba5ceb88', hex: '#444444', name: 'Dark/grey05_444444' },
  { key: '4f788dad22a6b843fba5e9cfe77e63fcba4ab62e', hex: '#5F5F5F', name: 'Dark/grey06_5F5F5F' },
  { key: 'be0cb0009f7c2c7742c5a265e6c70e62c076f871', hex: '#777777', name: 'Dark/grey08_777777' },
  { key: '17f93c9d230c5642f64dc7263707255b8e007464', hex: '#999999', name: 'Dark/grey10_999999' },
  { key: '59a0bb85290a304007da03c824c4e5d4bd84d7a0', hex: '#DDDDDD', name: 'Dark/grey13_DDDDDD' },
  { key: '5f8875f1ee1aa9c2d3ed7c54d342db84c1242f57', hex: '#FFFFFF', name: 'Light/BG01_FFFFFF' },
  { key: 'cb3643bf1e5fc88387f5f66c7ec4ce3c92462931', hex: '#F2F2F2', name: 'Light/BG02_F2F2F2' },
  { key: '4feac229dee1987fdbb4e245f38728f70227039b', hex: '#2C2C2C', name: 'Light/grey13_2C2C2C' },
  { key: 'ea186a6757ee2849a33b25fed9f47a66b3c8a16d', hex: '#777777', name: 'Light/grey08_777777' },
  { key: 'e36f62422c52955cd328829c90a1e666f28aef6d', hex: '#999999', name: 'Light/grey06_999999' },
  { key: '0755c14daad37118fd1a46512a5f38153cae1b9e', hex: '#DDDDDD', name: 'Light/grey03_DDDDDD' },
  { key: '3fa8a6dac6911ffdd45eb5ebb6df3effeb293078', hex: '#6B55F1', name: 'Light/purple_6B55F1' },
  { key: 'd6808c5b1c0c509ab2dceff59af2965f73c99564', hex: '#FFFFFF', name: 'Static/white_FFFFFF' },
  { key: '6fdb9240c89e883fde01034e02e919079a9a9ae1', hex: '#000000', name: 'Static/black_000000' },
  { key: '7f774f58b1cec58ad2736187ea93111f1d0f0b69', hex: '#FFFFFF', name: '01Any/white' },
  { key: '022cd18ebf0f240fc828005106040160de41500c', hex: '#000000', name: '01Any/black' },
];

var KW_KEY_SET = new Set(KW_STYLES.map(function(s) { return s.key; }));

var HEX_TO_KW = {};
KW_STYLES.forEach(function(s) {
  if (!HEX_TO_KW[s.hex]) HEX_TO_KW[s.hex] = [];
  HEX_TO_KW[s.hex].push(s);
});

// ─── 라이브러리 판별 ─────────────────────────────────────────────────────────

function detectLibrary(style) {
  if (!style) return 'unknown';
  if (KW_KEY_SET.has(style.key)) return 'kw';
  if (!style.remote) return 'local';
  if (/\s#[0-9A-Fa-f]{3,8}/.test(style.name) || /\s\d+%/.test(style.name)) return 'tapas';
  if (/_[0-9A-Fa-f]{6}/.test(style.name) || /^0[0-9]/.test(style.name)) return 'guide';
  return 'other';
}

// ─── 히든 여부 판별 ──────────────────────────────────────────────────────────

function checkHidden(node) {
  if (node.visible === false) return { hidden: true, selfHidden: true };
  var cur = node.parent;
  while (cur && cur.type !== 'PAGE') {
    if (cur.visible === false) return { hidden: true, selfHidden: false };
    cur = cur.parent;
  }
  return { hidden: false };
}

// ─── KW 스타일 교체 로직 ─────────────────────────────────────────────────────

var importCache = {};

async function importKwStyle(key) {
  if (importCache[key]) return importCache[key];
  try {
    var s = await figma.importStyleByKeyAsync(key);
    importCache[key] = s.id;
    return s.id;
  } catch (e) {
    return null;
  }
}

function rgbToHex(r, g, b) {
  function h(v) { return Math.round(v * 255).toString(16).padStart(2, '0').toUpperCase(); }
  return '#' + h(r) + h(g) + h(b);
}

function getSolidHex(paints) {
  if (!paints || paints === figma.mixed) return null;
  for (var i = 0; i < paints.length; i++) {
    if (paints[i].type === 'SOLID' && paints[i].visible !== false)
      return rgbToHex(paints[i].color.r, paints[i].color.g, paints[i].color.b);
  }
  return null;
}

function hexFromStyleName(name) {
  var m = (name || '').match(/([0-9A-Fa-f]{6})(?:[^0-9A-Fa-f]|$)/);
  return m ? '#' + m[1].toUpperCase() : null;
}

function pickBestKwStyle(candidates, sourceName) {
  if (candidates.length === 1) return candidates[0];
  var name = (sourceName || '').toLowerCase();
  var prefixes = [
    ['dark',   function(c) { return c.name.toLowerCase().startsWith('dark'); }],
    ['light',  function(c) { return c.name.toLowerCase().startsWith('light'); }],
    ['static', function(c) { return c.name.toLowerCase().startsWith('static'); }],
    ['any',    function(c) { return c.name.startsWith('01'); }],
  ];
  for (var i = 0; i < prefixes.length; i++) {
    if (name.indexOf(prefixes[i][0]) !== -1) {
      var matched = candidates.filter(prefixes[i][1]);
      if (matched.length > 0) return matched[0];
    }
  }
  return candidates[0];
}

async function resolveReplacement(styleId, nodePaints) {
  if (!styleId || styleId === figma.mixed) return null;
  var style = figma.getStyleById(styleId);
  if (style && KW_KEY_SET.has(style.key)) return null;

  var hex = (style && style.paints && style.paints.length > 0) ? getSolidHex(style.paints) : null;
  if (!hex && nodePaints && nodePaints !== figma.mixed) hex = getSolidHex(nodePaints);
  if (!hex && style) hex = hexFromStyleName(style.name);
  if (!hex) return null;

  var candidates = HEX_TO_KW[hex];
  if (!candidates || candidates.length === 0) return null;

  var best = pickBestKwStyle(candidates, style ? style.name : '');
  var sorted = [best];
  candidates.forEach(function(c) { if (c.key !== best.key) sorted.push(c); });
  for (var i = 0; i < sorted.length; i++) {
    var id = await importKwStyle(sorted[i].key);
    if (id) return id;
  }
  return null;
}

async function replaceStylesOnNode(rootNode) {
  var replaced = 0;
  var nodes = [rootNode];
  if ('findAll' in rootNode) nodes = nodes.concat(rootNode.findAll(function() { return true; }));

  for (var i = 0; i < nodes.length; i++) {
    var node = nodes[i];
    if ('fillStyleId' in node && node.fillStyleId && node.fillStyleId !== figma.mixed) {
      var newId = await resolveReplacement(node.fillStyleId, node.fills);
      if (newId) { try { node.fillStyleId = newId; replaced++; } catch (e) {} }
    }
    if ('strokeStyleId' in node && node.strokeStyleId && node.strokeStyleId !== figma.mixed) {
      var newId2 = await resolveReplacement(node.strokeStyleId, node.strokes);
      if (newId2) { try { node.strokeStyleId = newId2; replaced++; } catch (e) {} }
    }
  }
  return replaced;
}

// ─── 검색 로직 ───────────────────────────────────────────────────────────────

var styleCache = {};
function getStyle(styleId) {
  if (!styleId || styleId === figma.mixed) return null;
  if (styleCache[styleId] !== undefined) return styleCache[styleId];
  var s = figma.getStyleById(styleId);
  styleCache[styleId] = s || null;
  return styleCache[styleId];
}

function getMatchingStyle(node, lib, nameQuery) {
  var ids = [];
  if ('fillStyleId' in node && node.fillStyleId && node.fillStyleId !== figma.mixed) ids.push(node.fillStyleId);
  if ('strokeStyleId' in node && node.strokeStyleId && node.strokeStyleId !== figma.mixed) ids.push(node.strokeStyleId);
  for (var k = 0; k < ids.length; k++) {
    var style = getStyle(ids[k]);
    if (!style) continue;
    if (lib !== 'all') {
      var detected = detectLibrary(style);
      if (lib === 'external') {
        if (detected === 'kw' || detected === 'local') continue;
      } else {
        if (detected !== lib) continue;
      }
    }
    if (nameQuery) {
      var nqs = nameQuery.split(',').map(function(q) { return q.trim(); }).filter(function(q) { return q; });
      var nqMatch = false;
      for (var qi = 0; qi < nqs.length; qi++) {
        if (style.name.toLowerCase().indexOf(nqs[qi]) !== -1) { nqMatch = true; break; }
      }
      if (!nqMatch) continue;
    }
    return style;
  }
  return null;
}

// ─── 메시지 핸들러 ───────────────────────────────────────────────────────────

figma.ui.onmessage = async function(msg) {

  if (msg.type === 'search') {
    styleCache = {};
    var query = (msg.query || '').toLowerCase();
    var queries = query
      ? query.split(',').map(function(q) { return q.trim(); }).filter(function(q) { return q.length > 0; })
      : [];

    function matchesQuery(text) {
      if (!queries.length) return true;
      for (var qi = 0; qi < queries.length; qi++) {
        if (text.toLowerCase().indexOf(queries[qi]) !== -1) return true;
      }
      return false;
    }

    var mode = msg.mode;
    var lib = msg.lib || 'all';
    var results = [];

    if (mode === 'name') {
      var allNodes = figma.currentPage.findAll(function(node) {
        return matchesQuery(node.name);
      });
      allNodes.forEach(function(node) {
        var h = checkHidden(node);
        if (lib !== 'all' && !getMatchingStyle(node, lib, '')) return;
        results.push({ id: node.id, name: node.name, type: node.type, hidden: h.hidden, selfHidden: h.selfHidden });
      });
    }

    if (mode === 'style') {
      var allNodes = figma.currentPage.findAll(function(node) {
        return 'fillStyleId' in node || 'strokeStyleId' in node;
      });
      allNodes.forEach(function(node) {
        var h = checkHidden(node);
        var matched = getMatchingStyle(node, lib, query);
        if (!matched) return;
        results.push({
          id: node.id, name: node.name, type: node.type,
          hidden: h.hidden, selfHidden: h.selfHidden,
          styleName: matched.name,
          styleLib: detectLibrary(matched),
        });
      });
    }

    if (mode === 'font') {
      // 로컬 텍스트 스타일을 ID → style 맵으로 빌드 (getStyleById 실패 보완)
      var localTextStyleMap = {};
      try {
        figma.getLocalTextStyles().forEach(function(s) {
          localTextStyleMap[s.id] = s;
        });
      } catch(e) {}

      var allNodes = figma.currentPage.findAll(function(node) {
        return node.type === 'TEXT';
      });

      allNodes.forEach(function(node) {
        var h = checkHidden(node);

        var styleIds = [];
        if (node.textStyleId === figma.mixed) {
          try {
            var segs = node.getStyledTextSegments(['textStyleId']);
            var seen = {};
            for (var s = 0; s < segs.length; s++) {
              var sid = segs[s].textStyleId;
              if (sid && sid !== figma.mixed && !seen[sid]) {
                seen[sid] = true;
                styleIds.push(sid);
              }
            }
          } catch(e) {}
        } else if (node.textStyleId) {
          styleIds.push(node.textStyleId);
        }

        for (var k = 0; k < styleIds.length; k++) {
          var style = localTextStyleMap[styleIds[k]] || getStyle(styleIds[k]);
          if (!style) continue;
          var detected = detectLibrary(style);
          if (lib !== 'all') {
            if (lib === 'external') {
              if (detected === 'kw' || detected === 'local') continue;
            } else {
              if (detected !== lib) continue;
            }
          }
          if (!matchesQuery(style.name)) continue;
          results.push({
            id: node.id, name: node.name, type: node.type,
            hidden: h.hidden, selfHidden: h.selfHidden,
            styleName: style.name, styleLib: detected,
          });
          break;
        }
      });

    }

    figma.ui.postMessage({ type: 'results', results: results });
  }

  // 단일 노드 교체
  if (msg.type === 'replace') {
    var node = figma.getNodeById(msg.id);
    if (!node) return;
    var count = await replaceStylesOnNode(node);
    figma.notify(count + '개 스타일 교체됨');
    figma.ui.postMessage({ type: 'replaced', id: msg.id, count: count });
  }

  // 전체 노드 교체
  if (msg.type === 'replaceAll') {
    var ids = msg.ids || [];
    var total = 0;
    for (var i = 0; i < ids.length; i++) {
      var node = figma.getNodeById(ids[i]);
      if (node) total += await replaceStylesOnNode(node);
    }
    figma.notify('완료! ' + total + '개 스타일 교체됨', { timeout: 4000 });
    figma.ui.postMessage({ type: 'replacedAll', count: total });
  }

  // 선택 및 이동
  if (msg.type === 'select') {
    var node = figma.getNodeById(msg.id);
    if (node) {
      var cur = node;
      while (cur && cur.type !== 'PAGE') {
        if (cur.visible === false) cur.visible = true;
        cur = cur.parent;
      }
      figma.currentPage.selection = [node];
      figma.viewport.scrollAndZoomIntoView([node]);
    }
  }
};
