const isRecord = value => value !== null && typeof value === "object" && !Array.isArray(value);
const hasOwn = (source, key) => Object.prototype.hasOwnProperty.call(source, key);
const validId = value => typeof value === "string" && /^[A-Za-z0-9._:-]{1,128}$/.test(value);
const validText = value => typeof value === "string" && value.length > 0 && value.length <= 256 && value === value.trim() && value.trim().length > 0;
const esc = value => String(value ?? "").replace(/[&<>"']/g, character => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[character]);

export function normalizeCatalogueSearch(value) {
  return String(value ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLocaleLowerCase("fr").replace(/\s+/gu, " ").trim();
}

function readAlias(source, keys, optional = false) {
  const present = keys.filter(key => hasOwn(source, key));
  if (!present.length) return { ok: optional, value: null, candidateIds: [] };
  const values = present.map(key => source[key]);
  const candidateIds = values.filter(value => typeof value === "string");
  const ok = values.every(validText) && new Set(values).size === 1;
  return { ok, value: ok ? values[0] : null, candidateIds };
}

function normalizeCatalogueEntry(entry) {
  if (!isRecord(entry)) return { ok: false, candidateIds: [] };
  const level = readAlias(entry, ["levelId", "level"]);
  const subject = readAlias(entry, ["subjectId", "subject"]);
  const chapter = readAlias(entry, ["chapterId", "chapter"]);
  const lesson = readAlias(entry, ["lessonId", "id"]);
  const title = readAlias(entry, ["lessonTitle", "title", "name"]);
  const levelTitle = readAlias(entry, ["levelTitle", "levelLabel"], true);
  const subjectTitle = readAlias(entry, ["subjectTitle", "subjectLabel"], true);
  const chapterTitle = readAlias(entry, ["chapterTitle", "chapterLabel"], true);
  const ok = [level, subject, chapter, lesson, title, levelTitle, subjectTitle, chapterTitle].every(alias => alias.ok)
    && validId(level.value) && validId(lesson.value);
  if (!ok) return { ok: false, candidateIds: lesson.candidateIds };
  return {
    ok: true,
    candidateIds: [lesson.value],
    value: {
      lessonId: lesson.value,
      levelId: level.value,
      subjectId: subject.value,
      chapterId: chapter.value,
      title: title.value,
      levelTitle: levelTitle.value ?? level.value,
      subjectTitle: subjectTitle.value ?? subject.value,
      chapterTitle: chapterTitle.value ?? chapter.value
    }
  };
}

function analyseCatalogue(catalogue) {
  const candidates = [];
  const rejectedIndexes = new Set();
  const ambiguousIds = new Set();
  const invalidLessonIds = new Set();
  if (Array.isArray(catalogue)) {
    catalogue.forEach((entry, index) => {
      const normalized = normalizeCatalogueEntry(entry);
      if (!normalized.ok) {
        rejectedIndexes.add(index);
        for (const candidateId of normalized.candidateIds) if (validId(candidateId)) invalidLessonIds.add(candidateId);
        return;
      }
      candidates.push({ index, lesson: normalized.value });
    });
  }
  const candidateByIndex = new Map(candidates.map(candidate => [candidate.index, candidate]));
  const lessonById = new Map();
  for (const candidate of candidates) {
    const id = candidate.lesson.lessonId;
    if (lessonById.has(id)) {
      ambiguousIds.add(id);
      rejectedIndexes.add(candidate.index);
      rejectedIndexes.add(lessonById.get(id).index);
    } else {
      lessonById.set(id, candidate);
    }
  }
  const hierarchyNodes = new Map();
  for (const candidate of candidates) {
    const lesson = candidate.lesson;
    const nodes = [
      { key: [lesson.levelId], title: lesson.levelTitle },
      { key: [lesson.levelId, lesson.subjectId], title: lesson.subjectTitle },
      { key: [lesson.levelId, lesson.subjectId, lesson.chapterId], title: lesson.chapterTitle }
    ];
    for (const node of nodes) {
      const key = JSON.stringify(node.key);
      if (!hierarchyNodes.has(key)) hierarchyNodes.set(key, { title: node.title, indexes: [], conflict: false });
      const current = hierarchyNodes.get(key);
      current.indexes.push(candidate.index);
      if (current.title !== node.title) current.conflict = true;
    }
  }
  for (const node of hierarchyNodes.values()) {
    if (!node.conflict) continue;
    for (const index of node.indexes) {
      rejectedIndexes.add(index);
      invalidLessonIds.add(candidateByIndex.get(index).lesson.lessonId);
    }
  }
  const lessons = candidates.filter(candidate => !rejectedIndexes.has(candidate.index)).map(candidate => candidate.lesson);
  return { lessons, invalidCount: rejectedIndexes.size, ambiguousIds, invalidLessonIds };
}

function buildTree(lessons) {
  const levels = new Map();
  for (const lesson of lessons) {
    if (!levels.has(lesson.levelId)) levels.set(lesson.levelId, { id: lesson.levelId, title: lesson.levelTitle, subjects: new Map() });
    const level = levels.get(lesson.levelId);
    if (!level.subjects.has(lesson.subjectId)) level.subjects.set(lesson.subjectId, { id: lesson.subjectId, title: lesson.subjectTitle, chapters: new Map() });
    const subject = level.subjects.get(lesson.subjectId);
    if (!subject.chapters.has(lesson.chapterId)) subject.chapters.set(lesson.chapterId, { id: lesson.chapterId, title: lesson.chapterTitle, lessons: [] });
    subject.chapters.get(lesson.chapterId).lessons.push({
      id: lesson.lessonId,
      title: lesson.title,
      levelId: lesson.levelId,
      subjectId: lesson.subjectId,
      chapterId: lesson.chapterId
    });
  }
  const sort = map => [...map.values()].sort((left, right) => left.title.localeCompare(right.title, "fr"));
  return sort(levels).map(level => ({
    id: level.id,
    title: level.title,
    subjects: sort(level.subjects).map(subject => ({
      id: subject.id,
      title: subject.title,
      chapters: sort(subject.chapters).map(chapter => ({
        id: chapter.id,
        title: chapter.title,
        lessons: chapter.lessons.sort((left, right) => left.title.localeCompare(right.title, "fr"))
      }))
    }))
  }));
}

export function buildCatalogueTree(catalogue, { level = null } = {}) {
  if (!Array.isArray(catalogue)) throw new TypeError("catalogue must be an array");
  const analysis = analyseCatalogue(catalogue);
  const lessons = analysis.lessons.filter(lesson => !level || lesson.levelId === level);
  return { tree: buildTree(lessons), invalidCount: analysis.invalidCount, lessonCount: lessons.length };
}

export function findCatalogueLesson(tree, lessonId) {
  if (!Array.isArray(tree) || typeof lessonId !== "string") return null;
  for (const level of tree) for (const subject of level.subjects || []) for (const chapter of subject.chapters || []) {
    const lesson = (chapter.lessons || []).find(item => item.id === lessonId);
    if (lesson) return { ...lesson, levelTitle: level.title, subjectTitle: subject.title, chapterTitle: chapter.title };
  }
  return null;
}

function flattenLessons(nodes) {
  const out = [];
  const visit = node => {
    if (Array.isArray(node.lessons)) out.push(...node.lessons);
    if (Array.isArray(node.subjects)) node.subjects.forEach(visit);
    if (Array.isArray(node.chapters)) node.chapters.forEach(visit);
  };
  nodes.forEach(visit);
  return out;
}

function decorate(node, progress, available) {
  const result = { ...node };
  if (Array.isArray(node.lessons)) {
    result.lessons = node.lessons.map(lesson => {
      const certified = progress.get(lesson.id);
      return {
        ...lesson,
        status: !available ? "unavailable" : certified?.mastered ? "mastered" : certified?.explored ? "explored" : "notStarted",
        attempts: available ? certified.attempts : 0
      };
    });
  }
  for (const key of ["subjects", "chapters"]) if (Array.isArray(node[key])) result[key] = node[key].map(child => decorate(child, progress, available));
  const lessons = flattenLessons([result]);
  result.counts = {
    total: lessons.length,
    mastered: lessons.filter(lesson => lesson.status === "mastered").length,
    explored: lessons.filter(lesson => lesson.status === "explored").length,
    notStarted: lessons.filter(lesson => lesson.status === "notStarted").length
  };
  return result;
}

function validProgressionItem(item, canonicalById) {
  if (!isRecord(item) || !validId(item.lessonId)) return false;
  const lesson = canonicalById.get(item.lessonId);
  if (!lesson || typeof item.mastered !== "boolean" || typeof item.explored !== "boolean") return false;
  if (!Number.isSafeInteger(item.attempts) || item.attempts < 0) return false;
  if (item.mastered && !item.explored) return false;
  if (item.attempts === 0 && (item.mastered || item.explored)) return false;
  return [["id", lesson.lessonId], ["subjectId", lesson.subjectId], ["subject", lesson.subjectId], ["chapterId", lesson.chapterId], ["chapter", lesson.chapterId], ["title", lesson.title], ["levelId", lesson.levelId], ["level", lesson.levelId]]
    .every(([key, expected]) => !hasOwn(item, key) || item[key] === expected);
}

export function buildCatalogueNavigationModel(catalogue, certifiedProgression, options = {}) {
  if (!Array.isArray(catalogue)) throw new TypeError("catalogue must be an array");
  const analysis = analyseCatalogue(catalogue);
  const canonicalById = new Map(analysis.lessons.map(lesson => [lesson.lessonId, lesson]));
  const progressionLessons = certifiedProgression?.lessons;
  const progressionIds = Array.isArray(progressionLessons) ? progressionLessons.map(item => item?.lessonId) : [];
  const available = analysis.invalidCount === 0 && canonicalById.size > 0 && Array.isArray(progressionLessons)
    && progressionLessons.length === canonicalById.size
    && new Set(progressionIds).size === progressionIds.length
    && progressionLessons.every(item => validProgressionItem(item, canonicalById));
  const progress = new Map();
  if (available) for (const item of progressionLessons) progress.set(item.lessonId, item);
  const lessons = analysis.lessons.filter(lesson => !options.level || lesson.levelId === options.level);
  const decorated = buildTree(lessons).map(node => decorate(node, progress, available));
  const flattened = flattenLessons(decorated);
  return {
    tree: decorated,
    lessons: flattened,
    lessonCount: lessons.length,
    invalidCount: analysis.invalidCount,
    progressionSource: available ? "certified" : "unavailable",
    counts: {
      total: flattened.length,
      mastered: flattened.filter(lesson => lesson.status === "mastered").length,
      explored: flattened.filter(lesson => lesson.status === "explored").length,
      notStarted: flattened.filter(lesson => lesson.status === "notStarted").length
    }
  };
}

export function searchCatalogueNavigation(model, query) {
  const normalized = normalizeCatalogueSearch(query);
  return !normalized ? [...(model?.lessons || [])] : (model?.lessons || []).filter(lesson => normalizeCatalogueSearch(`${lesson.title} ${lesson.id}`).includes(normalized));
}

export function renderNativeCatalogueView(model, { selectedLevel = null, selectedSubject = null, selectedChapter = null, query = "" } = {}) {
  if (selectedSubject && !selectedLevel) throw new TypeError("selectedSubject requires selectedLevel");
  if (selectedChapter && (!selectedLevel || !selectedSubject)) throw new TypeError("selectedChapter requires selectedLevel and selectedSubject");
  const normalized = normalizeCatalogueSearch(query);
  const all = model?.lessons || [];
  const visible = all.filter(lesson => (!normalized || normalizeCatalogueSearch(`${lesson.title} ${lesson.id}`).includes(normalized))
    && (!selectedLevel || lesson.levelId === selectedLevel)
    && (!selectedSubject || lesson.subjectId === selectedSubject)
    && (!selectedChapter || lesson.chapterId === selectedChapter));
  const levels = (model?.tree || []).map(level => `<button type="button" data-catalogue-level="${esc(level.id)}">${esc(level.title)}</button>`).join("");
  const rows = visible.map(lesson => `<li><button type="button" data-catalogue-lesson="${esc(lesson.id)}">${esc(lesson.title)} <small>${esc(lesson.status || "unavailable")}</small></button></li>`).join("");
  return `<section class="native-catalogue"><label>Rechercher une leçon<input type="search" data-catalogue-search value="${esc(query)}"></label><nav>${levels}</nav><p data-catalogue-count>${visible.length} leçon(s)</p><ul>${rows || "<li>Aucune leçon trouvée.</li>"}</ul></section>`;
}

export function attachNativeCatalogueEvents(root, handlers = {}) {
  if (!root || typeof root.addEventListener !== "function") throw new TypeError("root must support events");
  const contains = target => typeof root.contains !== "function" || root.contains(target);
  const click = event => {
    const lesson = event.target.closest?.("[data-catalogue-lesson]");
    const level = event.target.closest?.("[data-catalogue-level]");
    const target = lesson || level;
    if (!target || !contains(target)) return;
    if (lesson) {
      handlers.onLessonSelect?.(lesson.dataset.catalogueLesson);
      return;
    }
    if (level) handlers.onLevelSelect?.(level.dataset.catalogueLevel);
  };
  const input = event => {
    if (event.target.matches?.("[data-catalogue-search]") && contains(event.target)) handlers.onSearch?.(event.target.value);
  };
  root.addEventListener("click", click);
  root.addEventListener("input", input);
  return () => {
    root.removeEventListener("click", click);
    root.removeEventListener("input", input);
  };
}

function resolveCanonicalLesson(catalogue, lessonId) {
  if (!validId(lessonId)) return { status: "invalid_lesson_id" };
  const analysis = analyseCatalogue(catalogue);
  if (analysis.ambiguousIds.has(lessonId)) return { status: "ambiguous_lesson" };
  const lesson = analysis.lessons.find(candidate => candidate.lessonId === lessonId);
  if (lesson) return { status: "ok", lesson };
  if (analysis.invalidLessonIds.has(lessonId)) return { status: "invalid_lesson" };
  return { status: "unknown_lesson" };
}

export function resolveCatalogueLessonQuizzes({ catalogue, quizzes, lessonId, profileId, validateQuiz }) {
  if (!validId(profileId)) return { status: "invalid_profile", quizzes: [], invalidCount: 0 };
  if (typeof validateQuiz !== "function") throw new TypeError("validateQuiz must be provided by the application");
  const resolution = resolveCanonicalLesson(catalogue, lessonId);
  if (resolution.status !== "ok") return { status: resolution.status, quizzes: [], invalidCount: 0 };
  const matches = [];
  let invalidCount = 0;
  for (const quiz of Array.isArray(quizzes) ? quizzes : []) {
    if (!isRecord(quiz)) {
      invalidCount++;
      continue;
    }
    if (quiz.profileId !== profileId || quiz.lessonId !== lessonId) continue;
    const lesson = resolution.lesson;
    const conflict = [["level", lesson.levelId], ["levelId", lesson.levelId], ["subject", lesson.subjectId],
      ["subjectId", lesson.subjectId], ["matiere", lesson.subjectId], ["chapter", lesson.chapterId],
      ["chapterId", lesson.chapterId], ["chapitre", lesson.chapterId]]
      .some(([key, expected]) => quiz[key] !== undefined && quiz[key] !== null && quiz[key] !== expected);
    if (conflict) {
      invalidCount++;
      continue;
    }
    try {
      if (!validateQuiz(quiz)) {
        invalidCount++;
        continue;
      }
    } catch {
      invalidCount++;
      continue;
    }
    matches.push(quiz);
  }
  matches.sort((left, right) => String(left.quizId || left.id || "").localeCompare(String(right.quizId || right.id || "")));
  return { status: matches.length ? "ready" : "no_quiz", lesson: resolution.lesson, quizzes: matches, invalidCount };
}

export function createCatalogueGenerationContext({ catalogue, lessonId, profileLevel }) {
  if (!Array.isArray(catalogue)) throw new TypeError("catalogue must be an array");
  if (!validId(profileLevel)) throw new TypeError("profileLevel is invalid");
  const resolution = resolveCanonicalLesson(catalogue, lessonId);
  if (resolution.status === "invalid_lesson_id") throw new TypeError("lessonId is invalid");
  if (resolution.status === "ambiguous_lesson") throw new TypeError("lessonId must resolve to exactly one canonical catalogue lesson");
  if (resolution.status === "invalid_lesson") throw new TypeError("lessonId is not canonical");
  if (resolution.status !== "ok") throw new TypeError("lessonId is not in the catalogue");
  const lesson = resolution.lesson;
  if (profileLevel !== lesson.levelId) throw new TypeError("profileLevel conflicts with the canonical lesson level");
  return Object.freeze({
    level: lesson.levelId,
    chapterId: lesson.chapterId,
    lessonId: lesson.lessonId,
    subjectId: lesson.subjectId,
    levelId: lesson.levelId
  });
}

export function attachCatalogueGenerationContext(quiz, context, { profileId } = {}) {
  if (!isRecord(quiz)) throw new TypeError("quiz must be an object");
  if (!context || !validId(context.lessonId) || !validId(context.levelId) || !validText(context.chapterId) || !validText(context.subjectId) || context.level !== context.levelId) {
    throw new TypeError("catalogue generation context is invalid");
  }
  if (!validId(profileId)) throw new TypeError("profileId is invalid");
  for (const [key, expected] of Object.entries({ profileId, level: context.level, chapterId: context.chapterId, lessonId: context.lessonId, subjectId: context.subjectId, levelId: context.levelId })) {
    if (quiz[key] !== undefined && quiz[key] !== expected) throw new TypeError(`generated quiz ${key} conflicts with the canonical context`);
  }
  return { ...quiz, profileId, level: context.level, chapterId: context.chapterId, lessonId: context.lessonId, subjectId: context.subjectId, levelId: context.levelId };
}
