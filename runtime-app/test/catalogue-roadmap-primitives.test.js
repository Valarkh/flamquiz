import test from "node:test";
import { LESSON_CATALOGUE } from "../../backend/src/lesson-catalogue.js";
import assert from "node:assert/strict";
import { buildCatalogueTree, buildCatalogueNavigationModel, searchCatalogueNavigation, renderNativeCatalogueView, resolveCatalogueLessonQuizzes, createCatalogueGenerationContext, attachCatalogueGenerationContext, attachNativeCatalogueEvents } from "../src/catalogue-roadmap-primitives.js";

const catalogue=[{levelId:"6e",subjectId:"maths",chapterId:"fractions",lessonId:"l1",lessonTitle:"Les fractions"},{levelId:"6e",subjectId:"maths",chapterId:"fractions",lessonId:"l2",lessonTitle:"Comparer"}];

test("builds a stable hierarchy and filters duplicate lessons",()=>{const r=buildCatalogueTree([...catalogue,catalogue[0],{}]);assert.equal(r.lessonCount,2);assert.equal(r.invalidCount,2);assert.equal(r.tree[0].subjects[0].chapters[0].lessons.length,2);});
test("uses only certified progression and keeps unavailable distinct",()=>{const m=buildCatalogueNavigationModel(catalogue,{lessons:[{lessonId:"l1",mastered:false,explored:true,attempts:2}]});assert.equal(m.lessons.find(x=>x.id==="l1").status,"explored");assert.equal(m.lessons.find(x=>x.id==="l2").status,"notStarted");const n=buildCatalogueNavigationModel(catalogue,null);assert.ok(n.lessons.every(x=>x.status==="unavailable"));});
test("search is accent insensitive and view escapes dynamic HTML",()=>{const m=buildCatalogueNavigationModel(catalogue,{lessons:[]});assert.equal(searchCatalogueNavigation(m,"les fractions").length,1);const html=renderNativeCatalogueView({...m,lessons:[{id:"x",title:"A < B",status:"unavailable"}]});assert.match(html,/A &lt; B/);});
test("resolves quizzes only by exact lesson and profile",()=>{const r=resolveCatalogueLessonQuizzes({catalogue:[{id:"l1",lessonId:"l1"}],lessonId:"l1",profileId:"p1",validateQuiz:q=>q.ok,quizzes:[{id:"q1",lessonId:"l1",profileId:"p1",ok:true},{id:"q2",lessonId:"l1",profileId:"p2",ok:true},{id:"q3",title:"Les fractions",profileId:"p1",ok:true}]});assert.equal(r.status,"ready");assert.deepEqual(r.quizzes.map(x=>x.id),["q1"]);});
test("generation context rejects ambiguity and cross-profile association",()=>{const c=createCatalogueGenerationContext({catalogue,lessonId:"l1",profileLevel:"6e"});assert.equal(c.chapterId,"fractions");assert.throws(()=>createCatalogueGenerationContext({catalogue:[...catalogue,...catalogue],lessonId:"l1",profileLevel:"6e"}),/exactly one/);const q=attachCatalogueGenerationContext({title:"Quiz"},c,{profileId:"p1"});assert.equal(q.lessonId,"l1");assert.throws(()=>attachCatalogueGenerationContext({profileId:"p2"},c,{profileId:"p1"}),/conflicts|another profile/);});
test("catalogue event binding cleans up",()=>{const listeners=new Map(),root={addEventListener:(n,f)=>listeners.set(n,f),removeEventListener:n=>listeners.delete(n)};const got=[];const cleanup=attachNativeCatalogueEvents(root,{onSearch:x=>got.push(x)});listeners.get("input")({target:{matches:()=>true,value:"maths"}});assert.deepEqual(got,["maths"]);cleanup();assert.equal(listeners.size,0);});


test("matches every entry in the canonical backend catalogue and accepts its real metadata", () => {
  assert.equal(LESSON_CATALOGUE.length, 56);
  const tree = buildCatalogueTree(LESSON_CATALOGUE);
  assert.equal(tree.lessonCount, 56);
  assert.equal(tree.invalidCount, 0);
  for (const lesson of LESSON_CATALOGUE) {
    const context = createCatalogueGenerationContext({
      catalogue: LESSON_CATALOGUE,
      lessonId: lesson.lessonId,
      profileLevel: lesson.level
    });
    assert.equal(context.lessonId, lesson.lessonId);
    assert.equal(context.subjectId, lesson.subjectId);
    assert.equal(context.chapterId, lesson.chapterId);
    assert.equal(context.levelId, lesson.level);
    const attached = attachCatalogueGenerationContext({ title: "Quiz" }, context, { profileId: "profil-a" });
    assert.equal(attached.profileId, "profil-a");
  }
});

test("rejects malformed lesson ids and distinguishes unknown from ambiguous lessons", () => {
  const malformed = buildCatalogueTree([{ ...catalogue[0], lessonId: "leçon invalide" }]);
  assert.equal(malformed.lessonCount, 0);
  assert.equal(malformed.invalidCount, 1);
  assert.equal(resolveCatalogueLessonQuizzes({
    catalogue, quizzes: [], lessonId: "leçon invalide", profileId: "profil-a", validateQuiz: () => true
  }).status, "invalid_lesson_id");
  assert.equal(resolveCatalogueLessonQuizzes({
    catalogue, quizzes: [], lessonId: "l9", profileId: "profil-a", validateQuiz: () => true
  }).status, "unknown_lesson");
  assert.equal(resolveCatalogueLessonQuizzes({
    catalogue: [...catalogue, { ...catalogue[0] }], quizzes: [], lessonId: "l1",
    profileId: "profil-a", validateQuiz: () => true
  }).status, "ambiguous_lesson");
});

test("quiz resolution requires an exact profile id, including rejecting absent, null and empty ids", () => {
  const quizzes = [
    { id: "valid", lessonId: "l1", profileId: "profil-a", ok: true },
    { id: "absent", lessonId: "l1", ok: true },
    { id: "null", lessonId: "l1", profileId: null, ok: true },
    { id: "empty", lessonId: "l1", profileId: "", ok: true },
    { id: "other", lessonId: "l1", profileId: "profil-b", ok: true }
  ];
  const result = resolveCatalogueLessonQuizzes({
    catalogue, quizzes, lessonId: "l1", profileId: "profil-a", validateQuiz: () => true
  });
  assert.deepEqual(result.quizzes.map(quiz => quiz.id), ["valid"]);
});

test("generation context rejects profile-level and pre-existing metadata conflicts", () => {
  const context = createCatalogueGenerationContext({ catalogue, lessonId: "l1", profileLevel: "6e" });
  assert.throws(() => createCatalogueGenerationContext({
    catalogue, lessonId: "l1", profileLevel: "5e"
  }), /profileLevel conflicts/);
  for (const conflict of [
    { level: "4e" }, { levelId: "other" }, { subjectId: "other" },
    { chapterId: "other" }, { lessonId: "l2" }, { profileId: "profil-b" }
  ]) {
    assert.throws(() => attachCatalogueGenerationContext(
      { title: "Quiz", ...conflict }, context, { profileId: "profil-a" }
    ), /conflicts|another profile/);
  }
});


test("malformed certified progression is unavailable rather than trusted", () => {
  const malformed = buildCatalogueNavigationModel(catalogue, {
    lessons: [{ lessonId: "l1", mastered: "false", explored: false, attempts: -4 }]
  });
  assert.equal(malformed.progressionSource, "unavailable");
  assert.ok(malformed.lessons.every(lesson => lesson.status === "unavailable"));
});

test("simple renderer trims whitespace and delegated events ignore outside targets", () => {
  const model = buildCatalogueNavigationModel(catalogue, { lessons: [] });
  assert.match(renderNativeCatalogueView(model, { query: "   " }), /2 leçon\(s\)/);
  let listener;
  const root = {
    addEventListener: (_name, fn) => { listener = fn; },
    removeEventListener() {},
    contains: target => target.inside === true
  };
  const selected = [];
  const detach = attachNativeCatalogueEvents(root, { onLessonSelect: id => selected.push(id) });
  listener({ target: {
    inside: false,
    closest: () => ({ dataset: { catalogueLesson: "outside" } })
  } });
  assert.deepEqual(selected, []);
  detach();
});


test("rejects contradictory identity aliases instead of choosing the first value", () => {
  const contradictory = buildCatalogueTree([{
    levelId: "6e", level: "5e",
    subjectId: "maths", subject: "français",
    chapterId: "fractions", chapter: "orthographe",
    lessonId: "6e.maths.fractions.calcul", id: "5e.francais.orthographe.mots",
    title: "Calcul"
  }]);
  assert.equal(contradictory.lessonCount, 0);
  assert.equal(contradictory.invalidCount, 1);
  assert.throws(() => createCatalogueGenerationContext({
    catalogue: [{ lessonId: "6e.maths.fractions.calcul", id: "other", level: "6e", subjectId: "Maths", chapterId: "Fractions", title: "Calcul" }],
    lessonId: "6e.maths.fractions.calcul",
    profileLevel: "6e"
  }), /exactly one|not in the catalogue/);
});


test("duplicate or unknown lesson ids invalidate the certified progression snapshot", () => {
  const duplicate = buildCatalogueNavigationModel(catalogue, {
    lessons: [
      { lessonId: "l1", mastered: false, explored: true, attempts: 1 },
      { lessonId: "l1", mastered: true, explored: true, attempts: 2 }
    ]
  });
  const unknown = buildCatalogueNavigationModel(catalogue, {
    lessons: [{ lessonId: "not-canonical", mastered: false, explored: false, attempts: 0 }]
  });
  for (const result of [duplicate, unknown]) {
    assert.equal(result.progressionSource, "unavailable");
    assert.ok(result.lessons.every(lesson => lesson.status === "unavailable"));
  }
});
