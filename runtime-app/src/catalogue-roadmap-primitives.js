const isRecord = value => value !== null && typeof value === "object" && !Array.isArray(value);
const validId = value => typeof value === "string" && /^[A-Za-z0-9._:-]{1,128}$/.test(value);
const normalize = value => String(value ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLocaleLowerCase("fr");
const esc = value => String(value ?? "").replace(/[&<>"']/g, c => ({ "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;" })[c]);

function first(source, keys) {
  for (const key of keys) if (typeof source?.[key] === "string" && source[key].trim()) return source[key].trim();
  return null;
}

function consistentIdentity(source, keys) {
  const values = keys
    .filter(key => typeof source?.[key] === "string" && source[key].trim())
    .map(key => source[key].trim());
  if (!values.length || new Set(values).size !== 1) return null;
  return values[0];
}

export function buildCatalogueTree(catalogue, { level = null } = {}) {
  if (!Array.isArray(catalogue)) throw new TypeError("catalogue must be an array");
  const levels = new Map(), seen = new Set();
  let invalidCount = 0;
  for (const entry of catalogue) {
    if (!isRecord(entry)) { invalidCount++; continue; }
    const levelId = consistentIdentity(entry, ["levelId", "level"]), subjectId = consistentIdentity(entry, ["subjectId", "subject"]);
    const chapterId = consistentIdentity(entry, ["chapterId", "chapter"]), lessonId = consistentIdentity(entry, ["lessonId", "id"]);
    const lessonTitle = first(entry, ["lessonTitle", "title", "name"]);
    if (!validId(levelId) || !validId(lessonId) || !validIdOrText(subjectId) || !validIdOrText(chapterId) || !validIdOrText(lessonTitle)) { invalidCount++; continue; }
    if (level && levelId !== level) continue;
    if (seen.has(lessonId)) { invalidCount++; continue; }
    seen.add(lessonId);
    if (!levels.has(levelId)) levels.set(levelId, { id:levelId, title:first(entry,["levelTitle","levelLabel"]) || levelId, subjects:new Map() });
    const l = levels.get(levelId);
    if (!l.subjects.has(subjectId)) l.subjects.set(subjectId, { id:subjectId, title:first(entry,["subjectTitle","subjectLabel"]) || subjectId, chapters:new Map() });
    const s = l.subjects.get(subjectId);
    if (!s.chapters.has(chapterId)) s.chapters.set(chapterId, { id:chapterId, title:first(entry,["chapterTitle","chapterLabel"]) || chapterId, lessons:[] });
    s.chapters.get(chapterId).lessons.push({ id:lessonId, title:lessonTitle, levelId, subjectId, chapterId });
  }
  const sort = map => [...map.values()].sort((a,b) => a.title.localeCompare(b.title,"fr"));
  const tree = sort(levels).map(l => ({ id:l.id, title:l.title, subjects:sort(l.subjects).map(s => ({ id:s.id, title:s.title, chapters:sort(s.chapters).map(c => ({ id:c.id, title:c.title, lessons:c.lessons.sort((a,b)=>a.title.localeCompare(b.title,"fr")) })) })) }));
  return { tree, invalidCount, lessonCount:seen.size };
}
function validIdOrText(value) { return typeof value === "string" && value.trim().length > 0 && value.length <= 256; }

export function findCatalogueLesson(tree, lessonId) {
  if (!Array.isArray(tree) || typeof lessonId !== "string") return null;
  for (const level of tree) for (const subject of level.subjects || []) for (const chapter of subject.chapters || []) {
    const lesson = (chapter.lessons || []).find(item => item.id === lessonId);
    if (lesson) return { ...lesson, levelTitle:level.title, subjectTitle:subject.title, chapterTitle:chapter.title };
  }
  return null;
}

function flattenLessons(nodes) {
  const out=[]; const visit=node=>{ if(Array.isArray(node.lessons)) out.push(...node.lessons); if(Array.isArray(node.subjects)) node.subjects.forEach(visit); if(Array.isArray(node.chapters)) node.chapters.forEach(visit); };
  nodes.forEach(visit); return out;
}
function decorate(node, progress, available) {
  const result={...node};
  if(Array.isArray(node.lessons)) result.lessons=node.lessons.map(lesson=>{ const p=progress.get(lesson.id); return {...lesson,status:!available?"unavailable":p?.mastered?"mastered":p?.explored?"explored":"notStarted",attempts:Number.isSafeInteger(p?.attempts)?p.attempts:0}; });
  for(const key of ["subjects","chapters"]) if(Array.isArray(node[key])) result[key]=node[key].map(child=>decorate(child,progress,available));
  const lessons=flattenLessons([result]); result.counts={total:lessons.length,mastered:lessons.filter(x=>x.status==="mastered").length,explored:lessons.filter(x=>x.status==="explored").length,notStarted:lessons.filter(x=>x.status==="notStarted").length};
  return result;
}
export function buildCatalogueNavigationModel(catalogue, certifiedProgression, options={}) {
  const {tree,invalidCount,lessonCount}=buildCatalogueTree(catalogue,options);
  const progressionLessons=certifiedProgression?.lessons;
  const canonicalIds=new Set(flattenLessons(tree).map(lesson=>lesson.id));
  const progressionIds=Array.isArray(progressionLessons)?progressionLessons.map(item=>item?.lessonId):[];
  const available=Array.isArray(progressionLessons)
    && new Set(progressionIds).size===progressionIds.length
    && progressionLessons.every(item => isRecord(item) && validId(item.lessonId) && canonicalIds.has(item.lessonId)
      && typeof item.mastered==="boolean" && typeof item.explored==="boolean"
      && Number.isSafeInteger(item.attempts) && item.attempts>=0);
  const progress=new Map();
  if(available) for(const item of progressionLessons) progress.set(item.lessonId,item);
  const decorated=tree.map(node=>decorate(node,progress,available)), lessons=flattenLessons(decorated);
  return {tree:decorated,lessons,lessonCount,invalidCount,progressionSource:available?"certified":"unavailable",counts:{total:lessons.length,mastered:lessons.filter(x=>x.status==="mastered").length,explored:lessons.filter(x=>x.status==="explored").length,notStarted:lessons.filter(x=>x.status==="notStarted").length}};
}
export function searchCatalogueNavigation(model, query) { const q=normalize(query).trim(); return !q?[...(model?.lessons||[])]: (model?.lessons||[]).filter(x=>normalize(x.title+" "+x.id).includes(q)); }

export function renderNativeCatalogueView(model, {selectedLevel=null,selectedSubject=null,selectedChapter=null,query=""}={}) {
  const all=model?.lessons||[], q=normalize(query).trim(), visible=all.filter(x=>(!q||normalize(x.title+" "+x.id).includes(q))&&(!selectedLevel||x.levelId===selectedLevel)&&(!selectedSubject||x.subjectId===selectedSubject)&&(!selectedChapter||x.chapterId===selectedChapter));
  const levels=(model?.tree||[]).map(x=>`<button type="button" data-catalogue-level="${esc(x.id)}">${esc(x.title)}</button>`).join("");
  const rows=visible.map(x=>`<li><button type="button" data-catalogue-lesson="${esc(x.id)}">${esc(x.title)} <small>${esc(x.status||"unavailable")}</small></button></li>`).join("");
  return `<section class="native-catalogue"><label>Rechercher une leçon<input type="search" data-catalogue-search value="${esc(query)}"></label><nav>${levels}</nav><p data-catalogue-count>${visible.length} leçon(s)</p><ul>${rows||"<li>Aucune leçon trouvée.</li>"}</ul></section>`;
}
export function attachNativeCatalogueEvents(root, handlers={}) {
  if(!root||typeof root.addEventListener!=="function") throw new TypeError("root must support events");
  const click=event=>{ const lesson=event.target.closest?.("[data-catalogue-lesson]"); const level=event.target.closest?.("[data-catalogue-level]"); const target=lesson||level; if(!target || (typeof root.contains==="function" && !root.contains(target))) return; if(lesson){handlers.onLessonSelect?.(lesson.dataset.catalogueLesson);return;} if(level) handlers.onLevelSelect?.(level.dataset.catalogueLevel); };
  const input=event=>{if(event.target.matches?.("[data-catalogue-search]"))handlers.onSearch?.(event.target.value);};
  root.addEventListener("click",click);root.addEventListener("input",input);return()=>{root.removeEventListener("click",click);root.removeEventListener("input",input);};
}

export function resolveCatalogueLessonQuizzes({catalogue,quizzes,lessonId,profileId,validateQuiz}) {
  if(typeof profileId!=="string"||!profileId.trim()) return {status:"invalid_profile",quizzes:[],invalidCount:0};
  if(!validId(lessonId)) return {status:"invalid_lesson_id",quizzes:[],invalidCount:0};
  if(typeof validateQuiz!=="function") throw new TypeError("validateQuiz must be provided by the application");
  const entries=Array.isArray(catalogue)?catalogue:[], found=entries.filter(x=>x && (x.lessonId===lessonId || (!x.lessonId && x.id===lessonId)));
  if(found.length===0) return {status:"unknown_lesson",quizzes:[],invalidCount:0};
  if(found.length>1) return {status:"ambiguous_lesson",quizzes:[],invalidCount:0};
  const matches=[];let invalidCount=0;
  for(const quiz of Array.isArray(quizzes)?quizzes:[]){if(!isRecord(quiz)){invalidCount++;continue;}if(quiz.profileId!==profileId)continue;if(quiz.lessonId!==lessonId)continue;try{if(!validateQuiz(quiz)){invalidCount++;continue;}}catch{invalidCount++;continue;}matches.push(quiz);}
  matches.sort((a,b)=>String(a.quizId||a.id||"").localeCompare(String(b.quizId||b.id||"")));
  return {status:matches.length?"ready":"no_quiz",lesson:found[0],quizzes:matches,invalidCount};
}

export function createCatalogueGenerationContext({catalogue,lessonId,profileLevel}) {
  if(!validId(lessonId)) throw new TypeError("lessonId is invalid");
  if(typeof profileLevel!=="string"||!profileLevel.trim()) throw new TypeError("profileLevel is required");
  if(!Array.isArray(catalogue)) throw new TypeError("catalogue must be an array");
  const matches=catalogue.filter(x=>x && (typeof x.lessonId === "string" ? x.lessonId === lessonId : x.id === lessonId));
  if(matches.length!==1) throw new TypeError("lessonId must resolve to exactly one canonical catalogue lesson");
  const {tree}=buildCatalogueTree(catalogue), lesson=findCatalogueLesson(tree,lessonId);
  if(!lesson) throw new TypeError("lessonId is not in the catalogue");
  if(profileLevel.trim()!==lesson.levelId) throw new TypeError("profileLevel conflicts with the canonical lesson level");
  return Object.freeze({level:lesson.levelId,chapterId:lesson.chapterId,lessonId:lesson.id,subjectId:lesson.subjectId,levelId:lesson.levelId});
}
export function attachCatalogueGenerationContext(quiz,context,{profileId}={}) {
  if(!isRecord(quiz)) throw new TypeError("quiz must be an object");
  if(!context || !validId(context.lessonId) || !validId(context.levelId) || !validIdOrText(context.chapterId) || !validIdOrText(context.subjectId) || context.level!==context.levelId) throw new TypeError("catalogue generation context is invalid");
  if(typeof profileId!=="string"||!profileId.trim()) throw new TypeError("profileId is required");
  for (const [key, expected] of Object.entries({profileId,level:context.level,chapterId:context.chapterId,lessonId:context.lessonId,subjectId:context.subjectId,levelId:context.levelId})) {
    if (quiz[key] !== undefined && quiz[key] !== expected) throw new TypeError(`generated quiz ${key} conflicts with the canonical context`);
  }
  return {...quiz,profileId,level:context.level,chapterId:context.chapterId,lessonId:context.lessonId,subjectId:context.subjectId,levelId:context.levelId};
}
