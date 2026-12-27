const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const filename = path.join(__dirname, '..', '..', 'FlamQuiz-vivante.html');
const source = fs.readFileSync(filename, 'utf8');

function blockEnd(start) {
  const open = source.indexOf('{', start);
  let depth = 0;
  let quote = null;
  let lineComment = false;
  let blockComment = false;
  for (let i = open; i < source.length; i++) {
    const c = source[i];
    const n = source[i + 1];
    if (lineComment) {
      if (c === '\n') lineComment = false;
      continue;
    }
    if (blockComment) {
      if (c === '*' && n === '/') {
        blockComment = false;
        i++;
      }
      continue;
    }
    if (quote) {
      if (c === '\\') {
        i++;
        continue;
      }
      if (c === quote) quote = null;
      continue;
    }
    if (c === '/' && n === '/') {
      lineComment = true;
      i++;
      continue;
    }
    if (c === '/' && n === '*') {
      blockComment = true;
      i++;
      continue;
    }
    if (c === '"' || c === "'" || c === '`') {
      quote = c;
      continue;
    }
    if (c === '{') depth++;
    if (c === '}' && --depth === 0) return i + 1;
  }
  throw new Error('Bloc JavaScript non terminé');
}

function functionSource(name) {
  const match = new RegExp('(?:async\\s+)?function\\s+' + name + '\\s*\\(').exec(source);
  if (!match) throw new Error('Fonction absente : ' + name);
  if (name === 'preparer') {
    const finish = source.indexOf('\n}\n\nlet creation=null', match.index);
    if (finish < 0) throw new Error('Fin de preparer() introuvable');
    return source.slice(match.index, finish + 2);
  }
  return source.slice(match.index, blockEnd(match.index));
}

function declaration(prefix) {
  const line = source.split('\n').find(candidate => candidate.startsWith(prefix));
  if (!line) throw new Error('Déclaration absente : ' + prefix);
  return line;
}

function loadFunctions(names, options = {}) {
  const context = vm.createContext({ console, ...(options.globals || {}) });
  context.__functions = {};
  for (const prefix of options.declarations || []) {
    vm.runInContext(declaration(prefix), context);
  }
  for (const name of names) {
    vm.runInContext(functionSource(name), context);
    vm.runInContext('this.__functions[' + JSON.stringify(name) + ']=' + name + ';', context);
  }
  return { context, fn: context.__functions };
}

function snapshot(...documents) {
  return {
    docs: documents.map(data => ({ data: () => data })),
    metadata: { fromCache: false }
  };
}

function between(startMarker, endMarker) {
  const start = source.indexOf(startMarker);
  const end = source.indexOf(endMarker, start);
  if (start < 0 || end < 0) throw new Error('Segment introuvable : ' + startMarker + ' / ' + endMarker);
  return source.slice(start, end);
}

function loadPedagogy(seed = 111) {
  const additional = between('const peekIm=new Image()', 'const r2=').split('\n').slice(1).join('\n');
  const segments = [
    declaration('const LEVELS='),
    between('const rnd=', 'const P='),
    between('const bank=', 'function levels(){'),
    between('const SEC=[],BANK=', 'const LESSON_TIPS='),
    declaration('const LESSON_TIPS='),
    additional,
    between('const r2=', 'function age(')
  ];
  const validators = [
    'texteQuiz',
    'texteChoixNormalise',
    'valeurNumeriqueChoix',
    'choixEquivalents',
    'questionValide',
    'questionsValides',
    'estQuizValide'
  ].map(functionSource);
  let state = seed >>> 0;
  const math = Object.create(Math);
  math.random = () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 4294967296;
  };
  const context = vm.createContext({ console, Math: math });
  vm.runInContext(segments.join('\n') + '\n' + validators.join('\n'), context);
  const api = vm.runInContext(`({
    THEMES,
    SEC,
    LESSON_TIPS,
    QCM_EXPLICATIONS,
    estQuizValide,
    questionValide,
    valeurNumeriqueChoix,
    choixEquivalents,
    moyenne,
    mediane,
    stat
  })`, context);
  return { context, api };
}

module.exports = { source, declaration, functionSource, loadFunctions, loadPedagogy, snapshot, between };
