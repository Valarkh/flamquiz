import { renderCatalogueHierarchy, attachCatalogueHierarchyEvents } from "./catalogue-hierarchy-view.js";
import { normalizeCatalogueSearch } from "./catalogue-roadmap-primitives.js";

function clone(value) {
  return JSON.parse(JSON.stringify(value));
}

function allLevels(model) {
  return Array.isArray(model?.tree) ? model.tree : [];
}

function flatten(tree) {
  const lessons = [];
  for (const level of tree) {
    for (const subject of level.subjects || []) {
      for (const chapter of subject.chapters || []) {
        for (const lesson of chapter.lessons || []) lessons.push(lesson);
      }
    }
  }
  return lessons;
}

function filterTree(tree, state) {
  const query = normalizeCatalogueSearch(state.query);
  return tree.flatMap(level => {
    if (state.levelId && level.id !== state.levelId) return [];
    const subjects = (level.subjects || []).flatMap(subject => {
      if (state.subjectId && subject.id !== state.subjectId) return [];
      const chapters = (subject.chapters || []).flatMap(chapter => {
        if (state.chapterId && chapter.id !== state.chapterId) return [];
        const lessons = (chapter.lessons || []).filter(lesson =>
          !query || normalizeCatalogueSearch(`${lesson.title} ${lesson.id}`).includes(query));
        return lessons.length ? [{ ...chapter, lessons }] : [];
      });
      return chapters.length ? [{ ...subject, chapters }] : [];
    });
    return subjects.length ? [{ ...level, subjects }] : [];
  });
}

function findUnique(items, id) {
  const matches = items.filter(item => item.id === id);
  return matches.length === 1 ? matches[0] : null;
}

export function createCatalogueNavigationController(model, { onChange = () => {} } = {}) {
  if (!model || !Array.isArray(model.tree) || typeof onChange !== "function") {
    throw new TypeError("A catalogue model and a valid onChange callback are required");
  }
  const source = clone(model);
  const state = {
    levelId: null,
    subjectId: null,
    chapterId: null,
    query: "",
    selectedLessonId: null
  };
  const snapshot = () => ({ ...state });
  const derive = () => {
    const tree = filterTree(allLevels(source), state);
    const visibleLessons = flatten(tree);
    const selectedLesson = state.selectedLessonId
      ? findUnique(visibleLessons, state.selectedLessonId) || null
      : null;
    return clone({
      ...snapshot(),
      tree,
      visibleLessons,
      selectedLesson,
      counts: {
        visible: visibleLessons.length,
        total: flatten(allLevels(source)).length
      }
    });
  };
  const notify = () => {
    const view = derive();
    onChange(view);
    return view;
  };
  return Object.freeze({
    getState: snapshot,
    getView: derive,
    setLevel(levelId) {
      if (levelId !== null && !findUnique(allLevels(source), levelId)) return false;
      state.levelId = levelId;
      state.subjectId = null;
      state.chapterId = null;
      state.selectedLessonId = null;
      notify();
      return true;
    },
    setSubject(subjectId, levelId = state.levelId) {
      const level = levelId === null ? null : findUnique(allLevels(source), levelId);
      if (levelId !== null && !level) return false;
      if (subjectId !== null && (!level || !findUnique(level.subjects || [], subjectId))) return false;
      state.levelId = level?.id ?? null;
      state.subjectId = subjectId;
      state.chapterId = null;
      state.selectedLessonId = null;
      notify();
      return true;
    },
    setChapter(chapterId, subjectId = state.subjectId, levelId = state.levelId) {
      const level = levelId === null ? null : findUnique(allLevels(source), levelId);
      if (levelId !== null && !level) return false;
      let subject = null;
      if (subjectId !== null) {
        if (!level) return false;
        subject = findUnique(level.subjects || [], subjectId);
        if (!subject) return false;
      }
      if (chapterId !== null && (!level || !subject || !findUnique(subject.chapters || [], chapterId))) return false;
      state.levelId = level?.id ?? null;
      state.subjectId = subject?.id ?? null;
      state.chapterId = chapterId;
      state.selectedLessonId = null;
      notify();
      return true;
    },
    setQuery(query) {
      state.query = String(query ?? "").slice(0, 160);
      if (state.selectedLessonId && !derive().visibleLessons.some(lesson => lesson.id === state.selectedLessonId)) {
        state.selectedLessonId = null;
      }
      notify();
      return true;
    },
    selectLesson(lessonId) {
      if (typeof lessonId !== "string" || !findUnique(derive().visibleLessons, lessonId)) return false;
      state.selectedLessonId = lessonId;
      notify();
      return true;
    },
    clear() {
      state.levelId = null;
      state.subjectId = null;
      state.chapterId = null;
      state.query = "";
      state.selectedLessonId = null;
      notify();
      return true;
    }
  });
}

export function mountNativeCatalogueNavigation(root, model, { onLessonSelect = () => {} } = {}) {
  if (!root || typeof root.addEventListener !== "function" || typeof onLessonSelect !== "function") {
    throw new TypeError("A DOM root and a valid lesson callback are required");
  }
  if (!model || !Array.isArray(model.tree)) throw new TypeError("A catalogue model is required");
  const modelSnapshot = clone(model);
  const render = view => {
    const previousSearch = root.querySelector?.("[data-catalogue-search]");
    const preserveSearchFocus = previousSearch && root.ownerDocument?.activeElement === previousSearch;
    const selectionStart = preserveSearchFocus ? previousSearch.selectionStart : null;
    const selectionEnd = preserveSearchFocus ? previousSearch.selectionEnd : null;
    root.innerHTML = renderCatalogueHierarchy(modelSnapshot, {
      levelId: view.levelId,
      subjectId: view.subjectId,
      chapterId: view.chapterId,
      query: view.query
    });
    if (preserveSearchFocus) {
      const nextSearch = root.querySelector?.("[data-catalogue-search]");
      nextSearch?.focus?.();
      if (Number.isInteger(selectionStart) && Number.isInteger(selectionEnd)) {
        nextSearch?.setSelectionRange?.(selectionStart, selectionEnd);
      }
    }
  };
  const controller = createCatalogueNavigationController(modelSnapshot, { onChange: render });
  render(controller.getView());
  const detach = attachCatalogueHierarchyEvents(root, {
    onLevelSelect: id => controller.setLevel(controller.getState().levelId === id ? null : id),
    onSubjectSelect: (id, levelId) => {
      const current = controller.getState();
      controller.setSubject(current.subjectId === id && current.levelId === levelId ? null : id, levelId);
    },
    onChapterSelect: (id, subjectId, levelId) => {
      const current = controller.getState();
      controller.setChapter(current.chapterId === id && current.subjectId === subjectId && current.levelId === levelId ? null : id, subjectId, levelId);
    },
    onClear: () => controller.clear(),
    onSearch: value => controller.setQuery(value),
    onLessonSelect: id => {
      if (controller.selectLesson(id)) onLessonSelect(controller.getView().selectedLesson);
    }
  });
  return Object.freeze({ controller, destroy: detach });
}
