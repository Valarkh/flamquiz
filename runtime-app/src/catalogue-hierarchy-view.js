import { normalizeCatalogueSearch } from "./catalogue-roadmap-primitives.js";

const escapeHtml = value => String(value ?? "").replace(/[&<>"']/g, char => ({
  "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
})[char]);

const normalize = normalizeCatalogueSearch;

function filterTree(tree, { levelId = null, subjectId = null, chapterId = null, query = "" } = {}) {
  const q = normalize(query);
  return (Array.isArray(tree) ? tree : []).flatMap(level => {
    if (levelId && level.id !== levelId) return [];
    const subjects = (level.subjects || []).flatMap(subject => {
      if (subjectId && subject.id !== subjectId) return [];
      const chapters = (subject.chapters || []).flatMap(chapter => {
        if (chapterId && chapter.id !== chapterId) return [];
        const lessons = (chapter.lessons || []).filter(lesson =>
          !q || normalize(lesson.title + " " + lesson.id).includes(q));
        return lessons.length ? [{ ...chapter, lessons }] : [];
      });
      return chapters.length ? [{ ...subject, chapters }] : [];
    });
    return subjects.length ? [{ ...level, subjects }] : [];
  });
}

function renderLesson(lesson) {
  const status = lesson.status || "unavailable";
  return `<li class="catalogue-lesson" data-status="${escapeHtml(status)}">
    <button type="button" data-catalogue-lesson="${escapeHtml(lesson.id)}"
      aria-label="${escapeHtml(lesson.title)} — ${escapeHtml(status)}">
      <span>${escapeHtml(lesson.title)}</span>
      <small>${escapeHtml(status)}</small>
    </button>
  </li>`;
}

export function renderCatalogueHierarchy(model, options = {}) {
  if (options.subjectId && !options.levelId) throw new TypeError("subjectId requires levelId");
  if (options.chapterId && (!options.levelId || !options.subjectId)) throw new TypeError("chapterId requires levelId and subjectId");
  const tree = filterTree(model?.tree, options);
  const selected = options.levelId || options.subjectId || options.chapterId;
  const levelButtons = (model?.tree || []).map(level =>
    `<button type="button" data-catalogue-level="${escapeHtml(level.id)}"${options.levelId === level.id ? ' aria-current="true"' : ""}>${escapeHtml(level.title)}</button>`
  ).join("");
  const sections = tree.map(level => `<section class="catalogue-level" data-level-id="${escapeHtml(level.id)}">
    <h2><button type="button" data-catalogue-level="${escapeHtml(level.id)}">${escapeHtml(level.title)}</button></h2>
    ${level.subjects.map(subject => `<section class="catalogue-subject" data-subject-id="${escapeHtml(subject.id)}">
      <h3><button type="button" data-catalogue-subject="${escapeHtml(subject.id)}">${escapeHtml(subject.title)}</button></h3>
      ${subject.chapters.map(chapter => `<section class="catalogue-chapter" data-chapter-id="${escapeHtml(chapter.id)}">
        <h4><button type="button" data-catalogue-chapter="${escapeHtml(chapter.id)}">${escapeHtml(chapter.title)}</button></h4>
        <ul>${chapter.lessons.map(renderLesson).join("")}</ul>
      </section>`).join("")}
    </section>`).join("")}
  </section>`).join("");
  const count = tree.reduce((sum, level) => sum + level.subjects.reduce((n, subject) =>
    n + subject.chapters.reduce((m, chapter) => m + chapter.lessons.length, 0), 0), 0);
  return `<section class="native-catalogue-hierarchy" aria-label="Catalogue des leçons">
    <label>Rechercher une leçon<input type="search" data-catalogue-search value="${escapeHtml(options.query || "")}"></label>
    <nav aria-label="Niveaux">${levelButtons}</nav>
    ${selected ? '<button type="button" data-catalogue-clear>Tout le catalogue</button>' : ""}
    <p data-catalogue-count aria-live="polite">${count} leçon(s)</p>
    ${sections || "<p>Aucune leçon trouvée.</p>"}
  </section>`;
}

export function attachCatalogueHierarchyEvents(root, handlers = {}) {
  if (!root || typeof root.addEventListener !== "function") {
    throw new TypeError("root must support events");
  }
  const click = event => {
    const target = event.target?.closest?.("[data-catalogue-lesson], [data-catalogue-level], [data-catalogue-subject], [data-catalogue-chapter], [data-catalogue-clear]");
    if (!target || !root.contains(target)) return;
    if (target.hasAttribute("data-catalogue-lesson")) return handlers.onLessonSelect?.(target.dataset.catalogueLesson);
    if (target.hasAttribute("data-catalogue-level")) return handlers.onLevelSelect?.(target.dataset.catalogueLevel);
    if (target.hasAttribute("data-catalogue-subject")) {
      const level = target.closest("[data-level-id]");
      return handlers.onSubjectSelect?.(target.dataset.catalogueSubject, level?.dataset.levelId);
    }
    if (target.hasAttribute("data-catalogue-chapter")) {
      const subject = target.closest("[data-subject-id]");
      const level = target.closest("[data-level-id]");
      return handlers.onChapterSelect?.(target.dataset.catalogueChapter, subject?.dataset.subjectId, level?.dataset.levelId);
    }
    if (target.hasAttribute("data-catalogue-clear")) return handlers.onClear?.();
  };
  const input = event => {
    if (!event.target || !root.contains(event.target) || !event.target.matches?.("[data-catalogue-search]")) return;
    handlers.onSearch?.(event.target.value);
  };
  root.addEventListener("click", click);
  root.addEventListener("input", input);
  return () => {
    root.removeEventListener("click", click);
    root.removeEventListener("input", input);
  };
}
