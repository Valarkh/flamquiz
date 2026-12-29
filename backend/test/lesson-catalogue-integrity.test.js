import test from "node:test";
import assert from "node:assert/strict";
import { LESSON_CATALOGUE, LESSON_CATALOGUE_BY_ID, isKnownLessonId } from "../src/lesson-catalogue.js";
test("historical catalogue retains its documented 56 lessons split by level",()=>{assert.equal(LESSON_CATALOGUE.length,56);assert.equal(LESSON_CATALOGUE.filter(x=>x.level==="6e").length,33);assert.equal(LESSON_CATALOGUE.filter(x=>x.level==="Seconde").length,23);});
test("lesson identifiers are unique and lookup map covers every entry",()=>{const ids=LESSON_CATALOGUE.map(x=>x.lessonId);assert.equal(new Set(ids).size,ids.length);assert.equal(LESSON_CATALOGUE_BY_ID.size,LESSON_CATALOGUE.length);for(const x of LESSON_CATALOGUE){assert.equal(LESSON_CATALOGUE_BY_ID.get(x.lessonId),x);assert.equal(isKnownLessonId(x.lessonId),true);}});
test("every catalogue entry has complete non-empty pedagogical metadata",()=>{for(const x of LESSON_CATALOGUE){for(const field of ["lessonId","level","subjectId","chapterId","title"]){assert.equal(typeof x[field],"string");assert.ok(x[field].trim().length>0,x.lessonId+": "+field);}assert.ok(x.lessonId.startsWith(x.level==="6e"?"6e.":"seconde."));}});
test("unknown, malformed and non-string identifiers are rejected",()=>{for(const x of ["","6e.maths.unknown","seconde.unknown","6e.maths.calcul",null,undefined,42,{},[]])assert.equal(isKnownLessonId(x),false);});
test("catalogue and entries are immutable",()=>{assert.equal(Object.isFrozen(LESSON_CATALOGUE),true);for(const x of LESSON_CATALOGUE)assert.equal(Object.isFrozen(x),true);});
