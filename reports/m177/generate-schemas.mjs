import assert from "node:assert/strict";
import { writeFile, readFile, mkdir } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { chromium } from "../../runtime-app/node_modules/playwright/index.mjs";
import { sha256Bytes, isValidPedagogicalContract } from "../../runtime/src/pedagogical-media.js";
import { isValidQuizForStart } from "../../runtime/src/session-protocol.js";
import {
  CANDIDATE_VERSION, Q05_SPEC, Q06_SPEC, geometryVerification,
  layerSchema, q05Schema, q06ViewsSchema, q06SolutionSchema
} from "./geometry.mjs";

const DIRECTORY = dirname(fileURLToPath(import.meta.url));
const SCHEMA_DIRECTORY = join(DIRECTORY, "schemas");
const BO_URL = "https://www.education.gouv.fr/sites/default/files/Bulletin_officiel_MENJS_2025_04_17_BO16-1744875208.pdf";
const EDUSCOL_URL = "https://eduscol.education.gouv.fr/sites/default/files/document/exemplesmiseenoeuvre6e-mathpdf-111549.pdf";
const SECONDARY_VOLUME_URL = "https://www.mathematiques-college-lycee.fr/sixieme/grandeurs-et-mesures/volumes/cours/";
const SECONDARY_SOLID_URL = "https://www.maths-college.fr/cours-maths-6eme/solides-vocabulaire-patrons-cube-pave-6e.html";

await mkdir(SCHEMA_DIRECTORY, { recursive: true });

const schemaSources = {
  "q02-couches": layerSchema(2, 2, 2, "Q02 — deux couches de 2 × 2 cubes"),
  "q03-couches": layerSchema(3, 3, 3, "Q03 — trois couches de 3 × 3 cubes"),
  "q04-couches": layerSchema(4, 3, 2, "Q04 — deux couches de 4 rangées de 3 cubes"),
  "q05-comparaison": q05Schema(),
  "q06-vues": q06ViewsSchema(),
  "q06-assemblage-solution": q06SolutionSchema()
};

for (const [name, source] of Object.entries(schemaSources)) {
  await writeFile(join(SCHEMA_DIRECTORY, `${name}.svg`), source, "utf8");
}

function sourceRefs(...pages) {
  return pages.map(page => page === "bo381" ? `${BO_URL}#page=381`
    : page === "bo382" ? `${BO_URL}#page=382`
    : page === "bo385" ? `${BO_URL}#page=385`
    : page === "bo386" ? `${BO_URL}#page=386`
    : page === "eduscol11" ? `${EDUSCOL_URL}#page=11`
    : page === "eduscol17" ? `${EDUSCOL_URL}#page=17`
    : page === "secondary-volume" ? SECONDARY_VOLUME_URL
    : SECONDARY_SOLID_URL);
}

async function mediaFor(questionId, schemaName, alt) {
  const source = await readFile(join(SCHEMA_DIRECTORY, `${schemaName}.svg`), "utf8");
  const bytes = new TextEncoder().encode(source);
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return {
    mediaId: `media-${questionId}-${schemaName}`,
    questionId,
    questionVersion: CANDIDATE_VERSION,
    mimeType: "image/svg+xml",
    width: 960,
    height: 540,
    bytes: bytes.length,
    sha256: sha256Bytes(bytes),
    dataBase64: btoa(binary),
    alt
  };
}

const definitions = [
  {
    id: "m177-solides-q01",
    prompt: "Quel est le volume d’un cube dont chaque arête mesure 1 cm ?",
    labels: ["1 cm", "1 cm²", "1 cm³"],
    correct: 2,
    answer: "1 cm³",
    explanation: "Un cube d’arête 1 cm a un volume de 1 cm³. Dans un assemblage, chaque cube identique de 1 cm de côté compte donc pour 1 cm³.",
    objectives: ["cm3-unit"],
    competency: "Reconnaître le centimètre cube comme unité de volume et l’associer au cube unité.",
    difficulty: "très_facile",
    prerequisites: ["Lire une longueur en centimètres", "Distinguer longueur, aire et volume"],
    refs: ["BO-381", "BO-382", "EDUSCOL-11"],
    submissionRefs: sourceRefs("bo381", "bo382", "eduscol11"),
    math: "1 cm × 1 cm × 1 cm = 1 cm³ ; réponse exacte et unité cohérente.",
    fit: "Objectif 6e direct « Connaître l’unité centimètre cube ».",
    ambiguity: "Énoncé autonome ; aucune conversion d’échelle introduite.",
    distractors: "1 cm confond longueur et volume ; 1 cm² confond aire et volume.",
    explanationReview: "L’explication relie l’unité au cube unité puis au comptage dans un assemblage.",
    feedback: {
      "0": "1 cm est une longueur. Ici, on demande un volume, pas la mesure d’une arête.",
      "1": "1 cm² est une aire. Le volume du cube unité s’exprime en cm³."
    },
    origins: [],
    kind: "original_draft"
  },
  {
    id: "m177-solides-q02",
    prompt: "Un assemblage est formé de deux couches horizontales identiques, superposées sans décalage. Chaque couche contient 2 rangées de 2 cubes de 1 cm de côté. Quel est son volume ?",
    labels: ["4 cm³", "6 cm³", "8 cm³", "12 cm³"],
    correct: 2,
    answer: "8 cm³",
    explanation: "Chaque couche contient 2 × 2 = 4 cubes. Deux couches contiennent 4 + 4 = 8 cubes de 1 cm³ : le volume est donc 8 cm³.",
    objectives: ["determine-volume", "cm3-unit"],
    competency: "Déterminer un volume en dénombrant les cubes unité couche par couche.",
    difficulty: "facile_à_moyen",
    prerequisites: ["Connaître le cube unité de 1 cm³", "Compter des rangées et des couches sans oubli"],
    refs: ["BO-381", "BO-382", "EDUSCOL-11"],
    submissionRefs: sourceRefs("bo381", "bo382", "eduscol11"),
    math: "2 × 2 × 2 = 8 cubes unité ; 8 × 1 cm³ = 8 cm³.",
    fit: "Objectif 6e direct « Déterminer un volume » par dénombrement d’assemblages.",
    ambiguity: "Deux couches identiques et sans décalage ; le schéma utilise les mêmes coordonnées x,y pour z = 0 et z = 1.",
    distractors: "4 = une seule couche ; 6 = addition incorrecte des dimensions ; 12 = trois couches comptées.",
    explanationReview: "Le calcul 2 × 2 puis 4 + 4 rend le comptage par couches explicite.",
    feedback: {
      "0": "4 cubes correspondent à une seule couche ; il y en a deux.",
      "1": "6 ne correspond pas au comptage : chaque couche contient 4 cubes.",
      "3": "12 correspondrait à trois couches de 4 cubes, pas à deux."
    },
    origins: ["C1"],
    kind: "adapted_application_item",
    schema: "q02-couches",
    alt: "Deux grilles 2 par 2 identiques représentent les couches z = 0 et z = 1, soit huit cubes au total."
  },
  {
    id: "m177-solides-q03",
    prompt: "Un assemblage comporte trois couches horizontales identiques, superposées sans décalage. Chaque couche est un carré de 3 rangées de 3 cubes de 1 cm de côté. Quel est son volume ?",
    labels: ["9 cm³", "18 cm³", "27 cm³", "54 cm³"],
    correct: 2,
    answer: "27 cm³",
    explanation: "Une couche contient 3 × 3 = 9 cubes. Les trois couches en contiennent 9 + 9 + 9 = 27, soit un volume de 27 cm³.",
    objectives: ["determine-volume", "cm3-unit"],
    competency: "Déterminer un volume par multiplication du nombre de cubes par couche et du nombre de couches.",
    difficulty: "moyen",
    prerequisites: ["Connaître le cube unité", "Dénombrer une grille carrée et plusieurs couches"],
    refs: ["BO-381", "BO-382", "EDUSCOL-11"],
    submissionRefs: sourceRefs("bo381", "bo382", "eduscol11"),
    math: "3 × 3 × 3 = 27 cubes unité ; volume = 27 cm³.",
    fit: "Objectif 6e direct « Déterminer un volume » ; difficulté supérieure à Q02 par le nombre de cubes.",
    ambiguity: "Carré de 3 rangées de 3 et trois couches sans décalage ; aucune formule générale n’est supposée.",
    distractors: "9 = une couche ; 18 = deux couches ; 54 = double du total.",
    explanationReview: "Le produit 3 × 3 puis la somme de trois termes 9 sont adaptés à un élève de 6e.",
    feedback: {
      "0": "9 cubes correspondent à une couche ; l’assemblage en contient trois.",
      "1": "18 cubes correspondent à deux couches ; il en manque une.",
      "3": "54 est le double de 27 ; les trois couches ne doivent être comptées qu’une fois."
    },
    origins: ["C2"],
    kind: "adapted_application_item",
    schema: "q03-couches",
    alt: "Trois grilles carrées de 3 par 3 représentent les couches z = 0, z = 1 et z = 2, soit 27 cubes."
  },
  {
    id: "m177-solides-q04",
    prompt: "Un assemblage est formé de deux couches identiques. Chaque couche contient 4 rangées de 3 cubes de 1 cm de côté, alignés sans décalage entre les couches. Quel est son volume ?",
    labels: ["9 cm³", "12 cm³", "24 cm³", "48 cm³"],
    correct: 2,
    answer: "24 cm³",
    explanation: "Chaque couche contient 4 × 3 = 12 cubes. Deux couches en contiennent 12 + 12 = 24 : le volume est 24 cm³.",
    objectives: ["determine-volume", "cm3-unit"],
    competency: "Déterminer le volume d’un assemblage rectangulaire en cubes unité sans utiliser une formule hors objectif explicite.",
    difficulty: "moyen",
    prerequisites: ["Connaître le cube unité", "Dénombrer des rangées, des colonnes et deux couches"],
    refs: ["BO-381", "BO-382", "EDUSCOL-11"],
    submissionRefs: sourceRefs("bo381", "bo382", "eduscol11"),
    math: "4 × 3 × 2 = 24 cubes unité ; volume = 24 cm³.",
    fit: "Objectif 6e direct « Déterminer un volume » par dénombrement d’assemblage.",
    ambiguity: "Quatre rangées de trois dans chaque couche et alignement sans décalage sont explicites.",
    distractors: "9 = 4 + 3 + 2 ; 12 = une couche ; 48 = double du total.",
    explanationReview: "Le calcul par couche évite de présenter la formule générale du pavé comme un objectif explicite du BO.",
    feedback: {
      "0": "9 vient de 4 + 3 + 2, mais les cubes se comptent par couches multiplicatives.",
      "1": "12 cubes correspondent à une couche ; il y en a deux.",
      "3": "48 est le double de 24 ; les deux couches sont déjà comptées dans 24."
    },
    origins: ["C3"],
    kind: "adapted_application_item",
    schema: "q04-couches",
    alt: "Deux grilles de 4 rangées de 3 cubes représentent les couches z = 0 et z = 1, soit 24 cubes."
  },
  {
    id: "m177-solides-q05",
    prompt: "Le solide A a deux couches horizontales d’une rangée de 3 cubes de 1 cm de côté. Le solide B a une seule couche d’une rangée de 6 cubes identiques. Il n’y a aucun autre cube. Comment comparer leurs volumes ?",
    labels: ["A a un volume plus grand", "B a un volume plus grand", "Les deux volumes sont égaux : 6 cm³ chacun", "On ne peut pas comparer sans connaître leur forme"],
    correct: 2,
    answer: "Les deux volumes sont égaux : 6 cm³ chacun",
    explanation: "A contient 3 + 3 = 6 cubes et B en contient 6. Ils ont donc le même volume, 6 cm³, même si leurs formes sont différentes.",
    objectives: ["compare-volumes", "determine-volume"],
    competency: "Comparer des volumes par le nombre de cubes unité identiques malgré des formes différentes.",
    difficulty: "moyen",
    prerequisites: ["Connaître le cube unité", "Compter deux couches", "Comprendre que la forme ne change pas le nombre de cubes"],
    refs: ["BO-382", "EDUSCOL-11", "S3"],
    submissionRefs: sourceRefs("bo382", "eduscol11", "secondary-volume"),
    math: "A = 1 × 3 × 2 = 6 cubes ; B = 1 × 6 × 1 = 6 cubes ; volumes égaux à 6 cm³.",
    fit: "Objectif 6e direct « Comparer des volumes » avec assemblages de cubes identiques.",
    ambiguity: "Profondeur d’une rangée et absence d’autres cubes explicites ; coordonnées A et B fournies dans geometry.mjs.",
    distractors: "A privilege la hauteur ; B privilege la longueur ; le dernier choix confond forme et impossibilité de comparer.",
    explanationReview: "L’égalité est justifiée par 3 + 3 = 6 et 6 = 6, pas par l’apparence des solides.",
    feedback: {
      "0": "A est plus haut, mais il contient 6 cubes comme B ; la hauteur seule ne suffit pas.",
      "1": "B est plus long, mais il contient 6 cubes comme A ; la longueur seule ne suffit pas.",
      "3": "La forme change, mais le nombre de cubes unité permet bien la comparaison."
    },
    origins: ["C4"],
    kind: "original_draft_and_schema_replacing_litre_item",
    schema: "q05-comparaison",
    alt: "Le solide A montre deux couches de trois carrés ; le solide B montre une rangée de six carrés. Chaque carré vaut 1 cm³."
  },
  {
    id: "m177-solides-q06",
    prompt: "Un assemblage remplit les quatre cases d’une grille 2 × 2, comme le montre la vue de dessus. Sur la vue de face, les colonnes A et B ont des hauteurs maximales de 2 cubes puis de 1 cube. Sur la vue de droite, les rangées 1 et 2 ont des hauteurs maximales de 2 cubes puis de 1 cube. Chaque case contient au moins un cube, empilé verticalement. Combien de cubes l’assemblage contient-il au total ?",
    labels: ["4 cubes", "5 cubes", "6 cubes", "8 cubes"],
    correct: 1,
    answer: "5 cubes",
    explanation: "La pile de hauteur 2 doit être à l’intersection de la colonne A et de la rangée 1. Les trois autres piles ont 1 cube : 2 + 1 + 1 + 1 = 5 cubes.",
    objectives: ["vision-space", "determine-volume"],
    competency: "Passer de vues planes complémentaires à un assemblage 3D unique et dénombrer ses cubes, y compris le cube de soutien moins visible.",
    difficulty: "moyen_à_soutenu",
    prerequisites: ["Lire une vue de dessus", "Comprendre qu’une vue latérale donne une hauteur maximale", "Dénombrer des piles sur une grille"],
    refs: ["BO-385", "BO-386", "EDUSCOL-17"],
    submissionRefs: sourceRefs("bo385", "bo386", "eduscol17"),
    math: "Énumération des 16 grilles 2 × 2 à hauteurs 1 ou 2 : une seule satisfait dessus rempli, face [2,1] et droite [2,1] ; hauteurs [[2,1],[1,1]], total 5.",
    fit: "Objectif 6e direct « Voir dans l’espace des assemblages de cubes » et exemples Éduscol de passage entre vues et assemblage.",
    ambiguity: "Axes A/B et rangées 1/2, occupation des quatre cases, hauteurs maximales et empilements verticaux sont explicites ; unicité démontrée automatiquement.",
    distractors: "4 = un cube par case en ignorant la hauteur 2 ; 6 = deux piles de hauteur 2 incompatibles avec les vues ; 8 = bloc 2 × 2 × 2.",
    explanationReview: "L’intersection A1 est déduite des deux maxima, puis les trois autres hauteurs valent 1 ; le schéma de solution est réservé à la revue.",
    feedback: {
      "0": "4 correspond à une hauteur 1 partout ; une vue impose pourtant une pile de hauteur 2.",
      "2": "6 demanderait une seconde pile de hauteur 2, ce qui contredirait une des vues.",
      "3": "8 correspondrait à un bloc 2 × 2 × 2, dont les vues ne sont pas celles données."
    },
    transfer: {
      id: "m177-solides-q06-transfer-v1",
      q: "Une autre grille 2 × 2 est entièrement occupée. Les vues de face et de droite indiquent partout une hauteur maximale de 1 cube. Combien de cubes contient cet assemblage ?",
      labels: ["3 cubes", "4 cubes", "5 cubes"],
      correct: 1,
      why: "Toutes les piles ont une hauteur de 1 : les 2 × 2 cases contiennent donc 4 cubes.",
      feedback: {
        "0": "Il y a quatre cases occupées, pas trois.",
        "2": "Aucune pile n’a de hauteur 2 ; le total est 4."
      }
    },
    origins: [],
    kind: "original_draft_and_schema_replace_simple_pile_count",
    schema: "q06-vues",
    alt: "Trois vues : dessus avec quatre cases occupées, face avec maxima 2 puis 1 sur A et B, droite avec maxima 2 puis 1 sur les rangées 1 et 2."
  },
  {
    id: "m177-solides-q08",
    prompt: "Que représente le volume d’un solide ?",
    labels: ["La longueur de son contour", "L’espace qu’il occupe", "La surface de son enveloppe", "Sa masse"],
    correct: 1,
    answer: "L’espace qu’il occupe",
    explanation: "Le volume correspond à l’espace occupé par le solide. Avec des cubes de 1 cm³, on le détermine en comptant ces cubes unité.",
    objectives: ["cm3-unit", "determine-volume"],
    competency: "Distinguer la grandeur volume du contour, de l’aire et de la masse avant le comptage de cubes unité.",
    difficulty: "facile",
    prerequisites: ["Vocabulaire contour, surface et masse", "Notion intuitive d’espace occupé"],
    refs: ["BO-381", "BO-382", "EDUSCOL-11", "S3"],
    submissionRefs: sourceRefs("bo381", "bo382", "eduscol11", "secondary-volume"),
    math: "Définition recoupée avec S3 ; les objectifs officiels de cm³ et de détermination d’un volume sont cités séparément.",
    fit: "Introduction conceptuelle utile et distincte de Q01, qui demande la valeur associée au cube unité ; fusion possible seulement si le relecteur juge la redondance trop forte.",
    ambiguity: "Les quatre propositions désignent des grandeurs différentes ; « espace occupé » est entendu au sens du volume, pas de la position.",
    distractors: "Contour = périmètre ; enveloppe = aire de surface ; masse = quantité de matière, pas volume.",
    explanationReview: "La définition est reliée au comptage de cubes unité sans prétendre que sa formulation exacte figure dans les pages du BO citées.",
    feedback: {
      "0": "La longueur du contour est un périmètre, pas un volume.",
      "2": "La surface de l’enveloppe est une aire, pas l’espace occupé par le solide.",
      "3": "La masse indique la quantité de matière ; elle ne mesure pas l’espace occupé."
    },
    origins: ["C8"],
    kind: "clarified_application_item"
  }
];

const proposedQuestions = [];
const payloadQuestions = [];

function transferContract(transfer) {
  return {
    id: transfer.id,
    q: transfer.q,
    choices: transfer.labels,
    answer: transfer.correct,
    why: transfer.why,
    feedbackByChoice: transfer.feedback
  };
}

for (const definition of definitions) {
  const questionId = definition.id;
  const choiceIds = definition.labels.map((_label, index) => `m177-${questionId.slice(-3)}-c${index + 1}`);
  const choices = definition.labels.map((label, index) => ({ choiceId: choiceIds[index], label }));
  const schema = definition.schema ? {
    required: true,
    role: "support_de_la_question_et_preuve_geometrique",
    svg: `reports/m177/schemas/${definition.schema}.svg`,
    png: `reports/m177/schemas/${definition.schema}.png`,
    generatedFrom: "reports/m177/geometry.mjs",
    inlineFormat: "image/svg+xml",
    pngRole: "revue_humaine_uniquement_non_transporté",
    humanVisualReview: null
  } : {
    required: false,
    reason: "Énoncé texte autonome ; aucun schéma nécessaire.",
    humanVisualReview: null
  };
  const provenance = {
    kind: definition.kind,
    originCandidateIds: definition.origins,
    externalTextCopied: false,
    previousCandidate: "reports/m175/solides-volumes.m175-1.candidate.json"
  };
  const proposed = {
    questionId,
    version: CANDIDATE_VERSION,
    status: "pending_human_review",
    prompt: definition.prompt,
    choices,
    correctChoiceId: choiceIds[definition.correct],
    answer: definition.answer,
    explanation: definition.explanation,
    objectiveIds: definition.objectives,
    competency: definition.competency,
    difficulty: definition.difficulty,
    prerequisites: definition.prerequisites,
    sourceRefs: definition.refs,
    controls: {
      mathematicalVerification: { status: "no_error_found_automated_or_documented", evidence: definition.math },
      pedagogicalRecommendation: {
        programmeFit: definition.fit,
        difficulty: definition.difficulty,
        ambiguity: definition.ambiguity,
        distractors: definition.distractors,
        explanation: definition.explanationReview,
        schema: definition.schema ? "SVG et PNG générés depuis les coordonnées ; relecture humaine visuelle encore requise." : "Non requis."
      }
    },
    schema,
    ...(definition.id === "m177-solides-q06" ? {
      solutionSchema: {
        role: "reserved_human_review_not_sent_to_child",
        svg: "reports/m177/schemas/q06-assemblage-solution.svg",
        png: "reports/m177/schemas/q06-assemblage-solution.png",
        includedInM174Payload: false,
        humanVisualReview: null
      }
    } : {}),
    feedbackByChoice: definition.feedback,
    ...(definition.transfer ? { transferCheck: transferContract(definition.transfer) } : {}),
    provenance,
    rights: {
      status: "pending_owner_confirmation",
      rightsConfirmed: false,
      required: "Confirmer les droits sur les items sources, l’adaptation, les schémas générés et le droit de publication."
    },
    humanReview: {
      correctness: null,
      levelFit: null,
      difficulty: null,
      ambiguity: null,
      distractors: null,
      explanation: null,
      schema: null,
      sources: null,
      decision: null,
      reviewer: null,
      reviewedAt: null
    }
  };
  proposedQuestions.push(proposed);
  payloadQuestions.push({
    questionId,
    questionVersion: CANDIDATE_VERSION,
    q: definition.prompt,
    choices: definition.labels,
    answer: definition.correct,
    why: definition.explanation,
    choiceIds,
    ...(definition.schema ? { mediaRequired: true, media: [await mediaFor(questionId, definition.schema, definition.alt)] } : {}),
    feedbackByChoice: definition.feedback,
    ...(definition.transfer ? { transferCheck: transferContract(definition.transfer) } : {}),
    sourceRefs: definition.submissionRefs,
    provenance: `${definition.kind} ; origins=${definition.origins.join(",") || "none"} ; adaptation M177 ; droits pending_owner_confirmation`
  });
}

const m174Payload = {
  title: "Solides et volumes — candidat M177 en revue humaine",
  subject: "Maths",
  subjectId: "Maths",
  level: "6e",
  levelId: "6e",
  chapterId: "Géométrie et mesures",
  chapitre: "Géométrie et mesures",
  lessonId: "6e.maths.geometrie-et-mesures.solides-et-volumes",
  quizType: "training",
  train: true,
  pedagogicalContractVersion: 1,
  questions: payloadQuestions,
  best: null
};

assert.equal(isValidPedagogicalContract(m174Payload), true);
assert.equal(isValidQuizForStart(m174Payload), true);

const verification = geometryVerification();
assert.equal(verification.q02.cubes, verification.q02.expected);
assert.equal(verification.q03.cubes, verification.q03.expected);
assert.equal(verification.q04.cubes, verification.q04.expected);
assert.equal(verification.q05.A, verification.q05.expectedEach);
assert.equal(verification.q05.B, verification.q05.expectedEach);
assert.equal(verification.q06.specifiedCubes, verification.q06.expectedCubes);
assert.equal(verification.q06.matchCount, 1);
assert.equal(verification.q06.matches[0].totalCubes, 5);
assert.deepEqual(verification.q06.views.front, [2, 1]);
assert.deepEqual(verification.q06.views.right, [2, 1]);

const candidate = {
  schemaVersion: 1,
  mission: "M177",
  candidateId: "m177-solides-volumes",
  editorialKey: "m177-solides-volumes-pending-human-review",
  version: CANDIDATE_VERSION,
  status: "pending_human_review",
  consultationDate: "2026-12-31",
  supersedes: {
    document: "reports/m175/solides-volumes.m175-1.candidate.json",
    version: "2026-12-30-m175-1-draft-2",
    preservedUnchanged: true
  },
  reviewModes: {
    mathematicalVerification: "Calculs, définitions et géométrie vérifiés automatiquement ou documentés ; ce n’est pas une validation humaine.",
    pedagogicalRecommendation: "Analyse de programme, difficulté, ambiguïté et distracteurs proposée à un relecteur ; ce n’est pas une validation enseignant.",
    humanValidation: "Décision effective d’un relecteur qualifié et indépendant ; tous les champs sont null.",
    rightsConfirmation: "Autorisation effective du titulaire des droits ; tous les indicateurs sont false."
  },
  lesson: {
    lessonId: "6e.maths.geometrie-et-mesures.solides-et-volumes",
    level: "6e",
    subjectId: "Maths",
    chapterId: "Géométrie et mesures",
    title: "Solides et volumes"
  },
  publication: {
    readyForSubmission: false,
    submittedToCurator: false,
    humanValidated: false,
    rightsConfirmed: false,
    officiallyPublished: false
  },
  rights: {
    status: "pending_owner_confirmation",
    rightsConfirmed: false,
    checklist: [
      "Droits d’adaptation et de publication de la banque historique C1 à C8",
      "Droits sur les items adaptés Q02, Q03, Q04, Q05 et Q08",
      "Originalité, contributeur et droit de publication de Q01 et Q06",
      "Revue de l’originalité des schémas générés et absence de toute image tierce",
      "Conditions de réutilisation des sources officielles et secondaires non présumées",
      "Attestation M174 sincère avec rights.confirmed=true uniquement après preuve juridique réelle"
    ]
  },
  sourceAudit: [
    {
      sourceId: "BO-2025",
      type: "primaire",
      url: BO_URL,
      consultedAt: "2026-12-31",
      sha256: "23cc266157182194314efbc9b2cb6762ae87b8ec886717530b4a834052142e4f",
      bytes: 6807083,
      access: "PDF téléchargé ; extraction OCR de 393 pages ; passages cités relus dans la transcription",
      locators: ["PDF p. 341 article 3", "PDF p. 381 unité cm³", "PDF p. 382 objectifs volumes", "PDF p. 385-386 vision dans l’espace"],
      limit: "Les 393 pages et leurs figures n’ont pas été inspectées visuellement une par une."
    },
    {
      sourceId: "EDUSCOL-6E",
      type: "primaire",
      url: EDUSCOL_URL,
      consultedAt: "2026-12-31",
      sha256: "d385a3014833688facea2c07b1371952b3bb6cba4cd9649113ecf54a9a4678dc",
      bytes: 1382806,
      access: "PDF téléchargé ; extraction OCR de 21 pages ; passages cités relus dans la transcription",
      locators: ["PDF p. 11 / page imprimée 10 : volumes", "PDF p. 17 / page imprimée 16 : vision dans l’espace"],
      limit: "Les figures incorporées n’ont pas été inspectées visuellement une par une."
    },
    {
      sourceId: "S3",
      type: "secondaire",
      url: SECONDARY_VOLUME_URL,
      consultedAt: "2026-12-30",
      access: "Page lue lors de M175.1",
      usedAsEvidence: "Contre-vérification mathématique de la définition du volume, du cube unité et de la conservation ; pas une autorité de programme ni une preuve de droits."
    },
    {
      sourceId: "S4",
      type: "secondaire",
      url: SECONDARY_SOLID_URL,
      consultedAt: "2026-12-30",
      access: "Page lue lors de M175.1",
      usedAsEvidence: "Contre-vérification mathématique de Q07 exclu : 6 faces, 12 arêtes, 8 sommets ; pas une autorité de programme."
    }
  ],
  missingSources: [
    "Licence ou autorisation de réutilisation de la banque historique et des adaptations",
    "Confirmation juridique du propriétaire pour les items et schémas",
    "Relecture visuelle humaine de chaque SVG/PNG et de son accessibilité",
    "Validation humaine nominative, indépendante du contributeur",
    "Deux sources de domaine indépendantes intégralement lues si une validation automatisée M174 est envisagée"
  ],
  programme: {
    reference: "BO n° 16 du 17 avril 2025, NOR MENE2504620A",
    dateNuance: "Article 3, PDF p. 341 : CM1 et 6e à la rentrée 2025-2026 ; CM2 à la rentrée 2026-2027. Ne pas attribuer à la 6e la date 2026-2027.",
    objectives: [
      { objectiveId: "cm3-unit", locator: "BO PDF p. 381-382 ; Éduscol PDF p. 11", text: "Connaître l’unité centimètre cube" },
      { objectiveId: "compare-volumes", locator: "BO PDF p. 382 ; Éduscol PDF p. 11", text: "Comparer des volumes" },
      { objectiveId: "determine-volume", locator: "BO PDF p. 381-382 ; Éduscol PDF p. 11", text: "Déterminer un volume" },
      { objectiveId: "vision-space", locator: "BO PDF p. 385-386 ; Éduscol PDF p. 17", text: "Voir dans l’espace des assemblages de cubes" }
    ],
    reservation: "Les formules générales du cube et du pavé ainsi que 1 L = 1 dm³ ne sont pas explicites dans les objectifs 6e lus. Elles ne sont ni utilisées ni déclarées interdites."
  },
  geometryVerification: verification,
  mediaDistribution: {
    inline: "Les SVG Q02 à Q06 sont transportés inline avec dimensions, octets et SHA-256 vérifiés.",
    reviewOnly: "Les PNG 960 × 540 et le SVG/PNG de solution Q06 sont réservés à la revue humaine et ne sont pas dans m174Payload.",
    reason: "Les PNG haute définition dépassent le budget inline de 16384 octets par média ; aucune URL externe ni requête réseau n’est nécessaire pour les SVG transportés."
  },
  proposedQuestions,
  excludedQuestions: [
    {
      questionId: "m177-solides-q07",
      version: CANDIDATE_VERSION,
      status: "excluded_from_candidate",
      prompt: "Pour un cube, quel triplet donne, dans l'ordre, le nombre de faces, d'arêtes et de sommets ?",
      answer: "(6 faces, 12 arêtes, 8 sommets)",
      mathematicalVerification: "Valeur exacte, recoupée avec S4 et Euler 6 − 12 + 8 = 2.",
      pedagogicalRecommendation: "Exclure du cœur de la leçon sur les volumes. BO p. 385-386 entretient la connaissance des solides et demande d’identifier leur nature, mais ne fait pas de ce triplet un objectif central des volumes. Une réactivation facultative exige une justification écrite et une validation humaine.",
      includedInM174Payload: false,
      provenance: { kind: "merged_application_items", originCandidateIds: ["C5", "C6", "C7"], externalTextCopied: false },
      rights: { status: "pending_owner_confirmation", rightsConfirmed: false },
      humanReview: { decision: null, reviewer: null, reviewedAt: null }
    }
  ],
  submissionReadiness: {
    ready: false,
    technicalPayloadStatus: "structure_valide_sans_soumission",
    blockingConditions: [
      "Revue humaine effective et nominative de chaque question : exactitude, niveau, difficulté, ambiguïté, distracteurs, explication, sources et schéma, avec décision, identité et date réelles",
      "Revue visuelle humaine de Q02 à Q06 et de la solution Q06 ; vérifier que les schémas, réponses et explications correspondent",
      "Arbitrage humain sur Q08 : conserver l’introduction conceptuelle ou fusionner avec Q01 si redondance constatée",
      "Confirmation écrite des droits du propriétaire pour chaque item, adaptation et schéma, puis attestation M174 sincère",
      "Preuves M174 réellement consultées par le validateur ; ne pas utiliser la validation automatisée sans deux sources de domaine indépendantes suffisantes",
      "Contributeur authentifié avec permission contribute, validateur humain indépendant et administrateur distinct pour toute publication ultérieure",
      "Utiliser m174Payload seulement après les arbitrages, recalculer les empreintes après toute modification et vérifier la limite HTTP de 65536 octets",
      "Soumission, revue, autorisation et publication restent des opérations distinctes ; aucune promotion automatique"
    ]
  },
  m174Payload
};

await writeFile(join(DIRECTORY, "solides-volumes.m177.candidate.json"), JSON.stringify(candidate, null, 2) + "\n", "utf8");
await writeFile(join(DIRECTORY, "geometry-verification.json"), JSON.stringify(verification, null, 2) + "\n", "utf8");

const browser = await chromium.launch({ headless: true });
try {
  for (const name of Object.keys(schemaSources)) {
    const svg = await readFile(join(SCHEMA_DIRECTORY, `${name}.svg`), "utf8");
    const page = await browser.newPage({ viewport: { width: 960, height: 540 }, deviceScaleFactor: 1 });
    await page.setContent(`<style>html,body{margin:0;width:960px;height:540px;overflow:hidden}svg{display:block}</style>${svg}`);
    await page.screenshot({ path: join(SCHEMA_DIRECTORY, `${name}.png`), fullPage: false });
    await page.close();
  }
} finally {
  await browser.close();
}

const manifest = {};
for (const name of Object.keys(schemaSources)) {
  const svg = await readFile(join(SCHEMA_DIRECTORY, `${name}.svg`));
  const png = await readFile(join(SCHEMA_DIRECTORY, `${name}.png`));
  manifest[name] = {
    svg: { bytes: svg.length, sha256: sha256Bytes(svg), dataCubes: (svg.toString("utf8").match(/data-cube=/g) || []).length },
    png: { bytes: png.length, sha256: sha256Bytes(png), width: png.readUInt32BE(16), height: png.readUInt32BE(20) }
  };
}
await writeFile(join(DIRECTORY, "schema-manifest.json"), JSON.stringify(manifest, null, 2) + "\n", "utf8");

console.log(JSON.stringify({
  candidate: join(DIRECTORY, "solides-volumes.m177.candidate.json"),
  payloadBytes: Buffer.byteLength(JSON.stringify(m174Payload)),
  questions: proposedQuestions.length,
  q06Matches: verification.q06.matchCount,
  schemas: Object.keys(manifest).length
}, null, 2));
