/**
 * Détection lexicale déterministe de questions proches.
 *
 * Ce module est volontairement indépendant du contrat de quiz et n'est pas branché
 * sur la génération IA. Il sert à repérer des candidats à une revue/régénération ;
 * il ne prétend pas détecter les équivalences sémantiques ni décider seul d'un rejet.
 */

export function normalizeQuestionForComparison(value) {
  if (typeof value !== 'string') return '';
  return value
    .normalize('NFKC')
    .toLocaleLowerCase('fr-FR')
    .replace(/œ/g, 'oe')
    .replace(/æ/g, 'ae')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim()
    .replace(/\s+/g, ' ');
}

function tokensOf(value) {
  const normalized = normalizeQuestionForComparison(value);
  return new Set(normalized ? normalized.split(' ') : []);
}

const CONTRAST_MARKERS = new Set([
  'ne', 'n', 'pas', 'jamais', 'aucun', 'aucune', 'aucuns', 'aucunes',
  'sans', 'sauf', 'moins', 'seulement', 'uniquement',
  'toujours', 'parfois', 'tous', 'toutes', 'chaque', 'avant', 'apres'
]);

function contrastMarkersOf(value) {
  const normalized = normalizeQuestionForComparison(value);
  const wordMarkers = normalized ? normalized.split(' ').filter(token => CONTRAST_MARKERS.has(token)) : [];
  const numericText = typeof value === 'string' ? value.normalize('NFKC') : '';
  const numericMarkers = numericText.match(/(?<![\p{L}\p{N}])\d+(?:[.,]\d+)?(?![\p{L}\p{N}])/gu) || [];
  return [...new Set([
    ...wordMarkers,
    ...numericMarkers.map(token => token.replace('.', ','))
  ])].sort();
}

function contrastDifferences(left, right) {
  const leftMarkers = new Set(contrastMarkersOf(left));
  const rightMarkers = new Set(contrastMarkersOf(right));
  return [...new Set([
    ...[...leftMarkers].filter(token => !rightMarkers.has(token)),
    ...[...rightMarkers].filter(token => !leftMarkers.has(token))
  ])].sort();
}

/**
 * Retourne un score Dice lexical entre 0 et 1.
 * Les tokens uniques sont comparés sans tenir compte de l'ordre, de la casse,
 * des accents, de la ponctuation ou des répétitions. Les nombres restent significatifs.
 */
export function questionLexicalSimilarity(left, right) {
  const leftTokens = tokensOf(left);
  const rightTokens = tokensOf(right);
  if (leftTokens.size === 0 || rightTokens.size === 0) return 0;

  let intersection = 0;
  for (const token of leftTokens) {
    if (rightTokens.has(token)) intersection += 1;
  }
  return (2 * intersection) / (leftTokens.size + rightTokens.size);
}

function assertThreshold(threshold) {
  if (!Number.isFinite(threshold) || threshold < 0 || threshold > 1) {
    throw new RangeError('threshold must be a finite number between 0 and 1');
  }
}

/**
 * Indique seulement qu'une paire mérite un contrôle complémentaire.
 * Le seuil est fourni par l'appelant ; aucun seuil produit n'est imposé ici.
 */
export function areQuestionsLexicallySimilar(left, right, threshold) {
  assertThreshold(threshold);
  const score = questionLexicalSimilarity(left, right);
  return score > 0 && score >= threshold;
}


/**
 * Compare toutes les paires d'une liste de questions.
 * Retourne uniquement des candidates à revue, sans supprimer ni modifier d'élément.
 */
export function findSimilarQuestionPairs(questions, threshold) {
  if (!Array.isArray(questions) || questions.some(question => typeof question !== 'string')) {
    throw new TypeError('questions must be an array of strings');
  }
  assertThreshold(threshold);
  const pairs = [];
  for (let leftIndex = 0; leftIndex < questions.length; leftIndex += 1) {
    if (!questions[leftIndex].trim()) continue;
    for (let rightIndex = leftIndex + 1; rightIndex < questions.length; rightIndex += 1) {
      if (!questions[rightIndex].trim()) continue;
      const score = questionLexicalSimilarity(questions[leftIndex], questions[rightIndex]);
      if (score > 0 && score >= threshold) {
        const leftMarkers = contrastMarkersOf(questions[leftIndex]);
        const rightMarkers = contrastMarkersOf(questions[rightIndex]);
        pairs.push({
          leftIndex,
          rightIndex,
          score,
          contrastDifferences: contrastDifferences(questions[leftIndex], questions[rightIndex]),
          contrastBySide: { left: leftMarkers, right: rightMarkers }
        });
      }
    }
  }
  return pairs;
}
