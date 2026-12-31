export const CANDIDATE_VERSION = "2026-12-31-m177-draft-1";

export const Q05_SPEC = Object.freeze({
  unitEdgeCm: 1,
  A: Object.freeze({ rows: 1, columns: 3, layers: 2 }),
  B: Object.freeze({ rows: 1, columns: 6, layers: 1 })
});

export const Q06_SPEC = Object.freeze({
  rows: 2,
  columns: 2,
  heights: Object.freeze([
    Object.freeze([2, 1]),
    Object.freeze([1, 1])
  ]),
  frontHeights: Object.freeze([2, 1]),
  rightHeights: Object.freeze([2, 1])
});

export function layerCubes(rows, columns, layers) {
  const cubes = [];
  for (let z = 0; z < layers; z += 1) {
    for (let y = 0; y < rows; y += 1) {
      for (let x = 0; x < columns; x += 1) cubes.push({ x, y, z });
    }
  }
  return cubes;
}

export function assemblyCubes(heights) {
  const cubes = [];
  heights.forEach((row, y) => row.forEach((height, x) => {
    for (let z = 0; z < height; z += 1) cubes.push({ x, y, z });
  }));
  return cubes;
}

export function projections(heights) {
  const rows = heights.length;
  const columns = heights[0].length;
  return {
    top: heights.map(row => row.map(height => height > 0 ? 1 : 0)),
    front: Array.from({ length: columns }, (_, x) => Math.max(...heights.map(row => row[x]))),
    right: Array.from({ length: rows }, (_, y) => Math.max(...heights[y]))
  };
}

export function enumerateQ06Assemblies() {
  const matches = [];
  for (let a = 1; a <= 2; a += 1) {
    for (let b = 1; b <= 2; b += 1) {
      for (let c = 1; c <= 2; c += 1) {
        for (let d = 1; d <= 2; d += 1) {
          const heights = [[a, b], [c, d]];
          const views = projections(heights);
          if (views.front.join(",") === Q06_SPEC.frontHeights.join(",")
            && views.right.join(",") === Q06_SPEC.rightHeights.join(",")
            && views.top.every(row => row.every(cell => cell === 1))) {
            matches.push({ heights, cubes: assemblyCubes(heights) });
          }
        }
      }
    }
  }
  return matches;
}

export function geometryVerification() {
  const q06Matches = enumerateQ06Assemblies();
  return {
    q02: { cubes: layerCubes(2, 2, 2).length, expected: 8 },
    q03: { cubes: layerCubes(3, 3, 3).length, expected: 27 },
    q04: { cubes: layerCubes(4, 3, 2).length, expected: 24 },
    q05: {
      A: layerCubes(Q05_SPEC.A.rows, Q05_SPEC.A.columns, Q05_SPEC.A.layers).length,
      B: layerCubes(Q05_SPEC.B.rows, Q05_SPEC.B.columns, Q05_SPEC.B.layers).length,
      expectedEach: 6
    },
    q06: {
      specifiedCubes: assemblyCubes(Q06_SPEC.heights).length,
      views: projections(Q06_SPEC.heights),
      matchCount: q06Matches.length,
      matches: q06Matches.map(match => ({ heights: match.heights, totalCubes: match.cubes.length })),
      expectedCubes: 5
    }
  };
}

function escapeXml(value) {
  return String(value).replace(/[&<>"']/g, character => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&apos;"
  })[character]);
}

function text(x, y, value, size = 24, anchor = "start") {
  return `<text x="${x}" y="${y}" font-family="sans-serif" font-size="${size}" font-weight="600" text-anchor="${anchor}" fill="#14214f">${escapeXml(value)}</text>`;
}

function cubeRect(x, y, size, coordinate, fill = "#dae9fd") {
  return `<rect x="${x}" y="${y}" width="${size}" height="${size}" rx="4" fill="${fill}" stroke="#14214f" stroke-width="3" data-cube="${escapeXml(coordinate)}"/>`;
}

function svgDocument(label, description, body, width = 960, height = 540) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img" aria-label="${escapeXml(label)}"><title>${escapeXml(label)}</title><desc>${escapeXml(description)}</desc>${body}</svg>`;
}

export function layerSchema(rows, columns, layers, label) {
  const panelWidth = 880 / layers;
  const cell = Math.min(52, (panelWidth - 48) / columns, 280 / rows);
  let body = text(480, 48, label, 28, "middle");
  for (let z = 0; z < layers; z += 1) {
    const centerX = 40 + panelWidth * z + panelWidth / 2;
    body += text(centerX, 92, `Couche z = ${z}`, 23, "middle");
    const startX = 40 + panelWidth * z + (panelWidth - columns * cell) / 2;
    const startY = 130;
    for (let y = 0; y < rows; y += 1) {
      for (let x = 0; x < columns; x += 1) {
        body += cubeRect(startX + x * cell, startY + y * cell, cell, `${x},${y},${z}`);
      }
    }
  }
  body += text(480, 500, "Chaque carré représente un cube de 1 cm de côté.", 23, "middle");
  return svgDocument(label, `${layers} couches de ${rows} rangées de ${columns} cubes, coordonnées x, y, z explicites.`, body);
}

export function q05Schema() {
  let body = text(480, 46, "Comparer des assemblages de cubes unité", 28, "middle");
  body += text(230, 92, "Solide A", 26, "middle");
  body += text(690, 92, "Solide B", 26, "middle");
  for (const cube of layerCubes(1, 3, 2)) {
    body += cubeRect(90 + cube.x * 62, 240 - cube.z * 62, 56, `A:${cube.x},${cube.y},${cube.z}`);
  }
  for (const cube of layerCubes(1, 6, 1)) {
    body += cubeRect(510 + cube.x * 62, 240, 56, `B:${cube.x},${cube.y},${cube.z}`, "#fff1c7");
  }
  body += text(230, 340, "2 couches de 3 cubes", 23, "middle");
  body += text(690, 340, "1 couche de 6 cubes", 23, "middle");
  body += text(480, 470, "Chaque carré représente un cube de 1 cm³.", 24, "middle");
  return svgDocument("Q05 — comparaison de volumes", "Le solide A a deux couches de trois cubes ; le solide B a une couche de six cubes.", body);
}

export function q06ViewsSchema() {
  let body = text(480, 42, "Q06 — trois vues du même assemblage", 28, "middle");
  body += `<g data-view="dessus">`;
  body += text(190, 88, "Vue de dessus", 25, "middle");
  for (let y = 0; y < 2; y += 1) {
    for (let x = 0; x < 2; x += 1) body += cubeRect(125 + x * 70, 120 + y * 70, 64, `top:${x},${y}`, "#e1f5db");
  }
  body += text(125, 310, "A", 22, "middle") + text(195, 310, "B", 22, "middle");
  body += text(90, 155, "1", 22, "middle") + text(90, 225, "2", 22, "middle");
  body += `</g><g data-view="face">`;
  body += text(480, 88, "Vue de face", 25, "middle");
  for (let x = 0; x < 2; x += 1) {
    const height = Q06_SPEC.frontHeights[x];
    for (let z = 0; z < height; z += 1) body += cubeRect(420 + x * 70, 254 - z * 70, 64, `front:${x},${z}`, "#fff1c7");
    body += text(452 + x * 70, 340, String.fromCharCode(65 + x), 22, "middle");
    body += text(452 + x * 70, 375, `max ${height}`, 20, "middle");
  }
  body += `</g><g data-view="droite">`;
  body += text(770, 88, "Vue de droite", 25, "middle");
  for (let y = 0; y < 2; y += 1) {
    const height = Q06_SPEC.rightHeights[y];
    for (let z = 0; z < height; z += 1) body += cubeRect(710 + y * 90, 254 - z * 70, 64, `right:${y},${z}`, "#f3e8ff");
    body += text(742 + y * 90, 340, `rangée ${y + 1}`, 20, "middle");
    body += text(742 + y * 90, 375, `max ${height}`, 20, "middle");
  }
  body += `</g>`;
  body += text(480, 470, "Les hauteurs sont des maxima ; les quatre cases du dessus sont occupées.", 22, "middle");
  return svgDocument("Q06 — vues de dessus, de face et de droite", "Grille 2 par 2 entièrement occupée. Face : maxima 2 puis 1. Droite : maxima 2 puis 1.", body);
}

export function q06SolutionSchema() {
  let body = text(480, 46, "Q06 — solution réservée à la revue", 28, "middle");
  body += text(250, 96, "Couche basse z = 0 : 4 cubes", 23, "middle");
  body += text(710, 96, "Couche haute z = 1 : 1 cube", 23, "middle");
  for (let y = 0; y < 2; y += 1) {
    for (let x = 0; x < 2; x += 1) body += cubeRect(180 + x * 70, 140 + y * 70, 64, `${x},${y},0`);
  }
  body += cubeRect(640, 140, 64, "0,0,1", "#fff1c7");
  body += text(250, 340, "Cases A1, B1, A2, B2", 22, "middle");
  body += text(710, 240, "Uniquement A1", 22, "middle");
  body += text(480, 470, "Total : 2 + 1 + 1 + 1 = 5 cubes.", 25, "middle");
  return svgDocument("Q06 — assemblage solution", "La pile de hauteur 2 est en A1 ; les trois autres piles ont une hauteur de 1.", body);
}
