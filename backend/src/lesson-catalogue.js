// M165 — Catalogue figé des leçons du jeu historique, extrait de BANK (runtime-app/public/legacy/index.html)
// le 2026-12-28 par introspection Chromium réelle : 6e = 33 leçons, Seconde = 23 leçons (56 au total).
// Les lessonId sont des slugs déterministes (runtime/src/lesson-id.js) : stables tant que niveau,
// matière, chapitre et titre ne changent pas. Toute évolution du catalogue du jeu impose une revue
// de ce fichier (les seuils historiques em=10 maths, ef=7 français, ea/ex=33 correspondent au 6e).
// Source de vérité pour le moteur de progression : seules les tentatives dont le lessonId figure
// ici alimentent la progression des leçons. Les nouvelles leçons éditoriales sont ajoutées sans réécrire les identités historiques.

export const LESSON_CATALOGUE = Object.freeze([
  Object.freeze({"lessonId":"6e.maths.nombres-et-calculs.calcul", "level":"6e", "subjectId":"Maths", "chapterId":"Nombres et calculs", "title":"Calcul"}),
  Object.freeze({"lessonId":"6e.maths.nombres-et-calculs.nombres-entiers", "level":"6e", "subjectId":"Maths", "chapterId":"Nombres et calculs", "title":"Nombres entiers", "catalogueType":"editorial"}),
  Object.freeze({"lessonId":"5e.maths.nombres-et-calculs.comprendre-les-nombres-relatifs", "level":"5e", "subjectId":"Maths", "chapterId":"Nombres et calculs", "title":"Comprendre les nombres relatifs", "catalogueType":"editorial"}),
  Object.freeze({"lessonId":"5e.maths.nombres-et-calculs.lire-et-placer-un-nombre-relatif-sur-une-droite-graduee", "level":"5e", "subjectId":"Maths", "chapterId":"Nombres et calculs", "title":"Lire et placer un nombre relatif sur une droite graduée", "catalogueType":"editorial"}),
  Object.freeze({"lessonId":"5e.maths.nombres-et-calculs.comparer-et-ranger-des-nombres-relatifs-decimaux", "level":"5e", "subjectId":"Maths", "chapterId":"Nombres et calculs", "title":"Comparer et ranger des nombres relatifs décimaux", "catalogueType":"editorial"}),
  Object.freeze({"lessonId":"5e.maths.nombres-et-calculs.determiner-l-oppose-d-un-nombre-relatif", "level":"5e", "subjectId":"Maths", "chapterId":"Nombres et calculs", "title":"Déterminer l'opposé d'un nombre relatif", "catalogueType":"editorial"}),
  Object.freeze({"lessonId":"5e.maths.nombres-et-calculs.comprendre-la-distance-a-zero-et-la-valeur-absolue", "level":"5e", "subjectId":"Maths", "chapterId":"Nombres et calculs", "title":"Comprendre la distance à zéro et la valeur absolue", "catalogueType":"editorial"}),
  Object.freeze({"lessonId":"5e.maths.nombres-et-calculs.additionner-deux-nombres-relatifs-decimaux-de-meme-signe", "level":"5e", "subjectId":"Maths", "chapterId":"Nombres et calculs", "title":"Additionner deux nombres relatifs décimaux de même signe", "catalogueType":"editorial"}),
  Object.freeze({"lessonId":"5e.maths.nombres-et-calculs.additionner-deux-nombres-relatifs-decimaux-de-signes-differents", "level":"5e", "subjectId":"Maths", "chapterId":"Nombres et calculs", "title":"Additionner deux nombres relatifs décimaux de signes différents", "catalogueType":"editorial"}),
  Object.freeze({"lessonId":"5e.maths.nombres-et-calculs.soustraire-deux-nombres-relatifs", "level":"5e", "subjectId":"Maths", "chapterId":"Nombres et calculs", "title":"Soustraire deux nombres relatifs", "catalogueType":"editorial"}),
  Object.freeze({"lessonId":"5e.maths.nombres-et-calculs.simplifier-une-somme-de-nombres-relatifs-avec-des-parentheses", "level":"5e", "subjectId":"Maths", "chapterId":"Nombres et calculs", "title":"Simplifier une somme de nombres relatifs avec des parenthèses", "catalogueType":"editorial"}),
  Object.freeze({"lessonId":"5e.maths.nombres-et-calculs.enchainer-additions-et-soustractions-de-nombres-relatifs", "level":"5e", "subjectId":"Maths", "chapterId":"Nombres et calculs", "title":"Enchaîner additions et soustractions de nombres relatifs", "catalogueType":"editorial"}),
  Object.freeze({"lessonId":"5e.maths.nombres-et-calculs.resoudre-des-problemes-avec-des-nombres-relatifs", "level":"5e", "subjectId":"Maths", "chapterId":"Nombres et calculs", "title":"Résoudre des problèmes avec des nombres relatifs", "catalogueType":"editorial"}),
  Object.freeze({"lessonId":"6e.maths.nombres-et-calculs.nombres-decimaux", "level":"6e", "subjectId":"Maths", "chapterId":"Nombres et calculs", "title":"Nombres décimaux"}),
  Object.freeze({"lessonId":"6e.maths.nombres-et-calculs.fractions", "level":"6e", "subjectId":"Maths", "chapterId":"Nombres et calculs", "title":"Fractions"}),
  Object.freeze({"lessonId":"6e.maths.geometrie-et-mesures.angles-figures-perimetres-et-aires", "level":"6e", "subjectId":"Maths", "chapterId":"Géométrie et mesures", "title":"Angles, figures, périmètres et aires"}),
  Object.freeze({"lessonId":"6e.francais.orthographe.homophones", "level":"6e", "subjectId":"Français", "chapterId":"Orthographe", "title":"Homophones"}),
  Object.freeze({"lessonId":"6e.francais.orthographe.accords", "level":"6e", "subjectId":"Français", "chapterId":"Orthographe", "title":"Accords"}),
  Object.freeze({"lessonId":"6e.francais.conjugaison.present-imparfait-futur", "level":"6e", "subjectId":"Français", "chapterId":"Conjugaison", "title":"Présent, imparfait, futur"}),
  Object.freeze({"lessonId":"6e.maths.grandeurs-et-proportions.conversions", "level":"6e", "subjectId":"Maths", "chapterId":"Grandeurs et proportions", "title":"Conversions"}),
  Object.freeze({"lessonId":"6e.maths.grandeurs-et-proportions.proportionnalite", "level":"6e", "subjectId":"Maths", "chapterId":"Grandeurs et proportions", "title":"Proportionnalité"}),
  Object.freeze({"lessonId":"6e.francais.grammaire.classes-de-mots", "level":"6e", "subjectId":"Français", "chapterId":"Grammaire", "title":"Classes de mots"}),
  Object.freeze({"lessonId":"6e.anglais.les-bases.be-have-et-vocabulaire", "level":"6e", "subjectId":"Anglais", "chapterId":"Les bases", "title":"Be, have et vocabulaire"}),
  Object.freeze({"lessonId":"6e.histoire.l-antiquite.egypte-grece-et-rome", "level":"6e", "subjectId":"Histoire", "chapterId":"L’Antiquité", "title":"Égypte, Grèce et Rome"}),
  Object.freeze({"lessonId":"6e.maths.nombres-et-calculs.division-et-reste", "level":"6e", "subjectId":"Maths", "chapterId":"Nombres et calculs", "title":"Division et reste"}),
  Object.freeze({"lessonId":"6e.maths.geometrie-et-mesures.symetrie-axiale", "level":"6e", "subjectId":"Maths", "chapterId":"Géométrie et mesures", "title":"Symétrie axiale"}),
  Object.freeze({"lessonId":"6e.francais.grammaire.fonctions-dans-la-phrase", "level":"6e", "subjectId":"Français", "chapterId":"Grammaire", "title":"Fonctions dans la phrase"}),
  Object.freeze({"lessonId":"6e.francais.vocabulaire.synonymes-contraires-familles", "level":"6e", "subjectId":"Français", "chapterId":"Vocabulaire", "title":"Synonymes, contraires, familles"}),
  Object.freeze({"lessonId":"6e.sciences.matiere-vivant-et-terre.decouverte-des-sciences", "level":"6e", "subjectId":"Sciences", "chapterId":"Matière, vivant et Terre", "title":"Découverte des sciences"}),
  Object.freeze({"lessonId":"6e.geographie.reperes.continents-oceans-et-villes", "level":"6e", "subjectId":"Géographie", "chapterId":"Repères", "title":"Continents, océans et villes"}),
  Object.freeze({"lessonId":"6e.maths.donnees-et-hasard.probabilites-et-tableaux", "level":"6e", "subjectId":"Maths", "chapterId":"Données et hasard", "title":"Probabilités et tableaux"}),
  Object.freeze({"lessonId":"6e.maths.geometrie-et-mesures.solides-et-volumes", "level":"6e", "subjectId":"Maths", "chapterId":"Géométrie et mesures", "title":"Solides et volumes"}),
  Object.freeze({"lessonId":"6e.francais.conjugaison.passe-compose-et-passe-simple", "level":"6e", "subjectId":"Français", "chapterId":"Conjugaison", "title":"Passé composé et passé simple"}),
  Object.freeze({"lessonId":"6e.histoire.les-debuts.prehistoire-et-religions", "level":"6e", "subjectId":"Histoire", "chapterId":"Les débuts", "title":"Préhistoire et religions"}),
  Object.freeze({"lessonId":"6e.geographie.habiter.habiter-le-monde", "level":"6e", "subjectId":"Géographie", "chapterId":"Habiter", "title":"Habiter le monde"}),
  Object.freeze({"lessonId":"6e.sciences.energie-et-technologie.electricite-et-objets-techniques", "level":"6e", "subjectId":"Sciences", "chapterId":"Énergie et technologie", "title":"Électricité et objets techniques"}),
  Object.freeze({"lessonId":"6e.anglais.vie-quotidienne.nombres-heure-et-journee", "level":"6e", "subjectId":"Anglais", "chapterId":"Vie quotidienne", "title":"Nombres, heure et journée"}),
  Object.freeze({"lessonId":"6e.histoire.prehistoire-et-premiers-etats.premiers-humains-et-neolithique", "level":"6e", "subjectId":"Histoire", "chapterId":"Préhistoire et premiers États", "title":"Premiers humains et Néolithique"}),
  Object.freeze({"lessonId":"6e.histoire.prehistoire-et-premiers-etats.premiers-etats-et-ecritures", "level":"6e", "subjectId":"Histoire", "chapterId":"Préhistoire et premiers États", "title":"Premiers États et écritures"}),
  Object.freeze({"lessonId":"6e.histoire.l-antiquite-grecque.athenes-et-la-citoyennete", "level":"6e", "subjectId":"Histoire", "chapterId":"L’Antiquité grecque", "title":"Athènes et la citoyenneté"}),
  Object.freeze({"lessonId":"6e.histoire.l-antiquite-romaine.rome-de-la-republique-a-l-empire", "level":"6e", "subjectId":"Histoire", "chapterId":"L’Antiquité romaine", "title":"Rome, de la République à l’Empire"}),
  Object.freeze({"lessonId":"6e.sciences.matiere.etats-et-melanges-de-la-matiere", "level":"6e", "subjectId":"Sciences", "chapterId":"Matière", "title":"États et mélanges de la matière"}),
  Object.freeze({"lessonId":"6e.sciences.le-vivant.le-vivant-et-les-chaines-alimentaires", "level":"6e", "subjectId":"Sciences", "chapterId":"Le vivant", "title":"Le vivant et les chaînes alimentaires"}),
  Object.freeze({"lessonId":"6e.sciences.la-terre.la-terre-et-le-systeme-solaire", "level":"6e", "subjectId":"Sciences", "chapterId":"La Terre", "title":"La Terre et le système solaire"}),
  Object.freeze({"lessonId":"6e.sciences.materiaux-et-energie.materiaux-energie-et-programmation", "level":"6e", "subjectId":"Sciences", "chapterId":"Matériaux et énergie", "title":"Matériaux, énergie et programmation"}),
  Object.freeze({"lessonId":"seconde.maths.algebre.calcul-litteral", "level":"Seconde", "subjectId":"Maths", "chapterId":"Algèbre", "title":"Calcul littéral"}),
  Object.freeze({"lessonId":"seconde.maths.algebre.equations-et-inequations", "level":"Seconde", "subjectId":"Maths", "chapterId":"Algèbre", "title":"Équations et inéquations"}),
  Object.freeze({"lessonId":"seconde.maths.nombres.intervalles-et-valeur-absolue", "level":"Seconde", "subjectId":"Maths", "chapterId":"Nombres", "title":"Intervalles et valeur absolue"}),
  Object.freeze({"lessonId":"seconde.maths.nombres.puissances-et-racines", "level":"Seconde", "subjectId":"Maths", "chapterId":"Nombres", "title":"Puissances et racines"}),
  Object.freeze({"lessonId":"seconde.maths.fonctions.fonctions-affines", "level":"Seconde", "subjectId":"Maths", "chapterId":"Fonctions", "title":"Fonctions affines"}),
  Object.freeze({"lessonId":"seconde.maths.fonctions.fonctions-vocabulaire", "level":"Seconde", "subjectId":"Maths", "chapterId":"Fonctions", "title":"Fonctions : vocabulaire"}),
  Object.freeze({"lessonId":"seconde.maths.geometrie.reperage-et-vecteurs", "level":"Seconde", "subjectId":"Maths", "chapterId":"Géométrie", "title":"Repérage et vecteurs"}),
  Object.freeze({"lessonId":"seconde.maths.statistiques-et-probabilites.moyenne-et-mediane", "level":"Seconde", "subjectId":"Maths", "chapterId":"Statistiques et probabilités", "title":"Moyenne et médiane"}),
  Object.freeze({"lessonId":"seconde.maths.statistiques-et-probabilites.probabilites-et-statistiques", "level":"Seconde", "subjectId":"Maths", "chapterId":"Statistiques et probabilités", "title":"Probabilités et statistiques"}),
  Object.freeze({"lessonId":"seconde.francais.style.figures-de-style", "level":"Seconde", "subjectId":"Français", "chapterId":"Style", "title":"Figures de style"}),
  Object.freeze({"lessonId":"seconde.francais.litterature.registres-litteraires", "level":"Seconde", "subjectId":"Français", "chapterId":"Littérature", "title":"Registres littéraires"}),
  Object.freeze({"lessonId":"seconde.francais.grammaire.phrase-complexe", "level":"Seconde", "subjectId":"Français", "chapterId":"Grammaire", "title":"Phrase complexe"}),
  Object.freeze({"lessonId":"seconde.francais.litterature.mouvements-et-auteurs", "level":"Seconde", "subjectId":"Français", "chapterId":"Littérature", "title":"Mouvements et auteurs"}),
  Object.freeze({"lessonId":"seconde.francais.argumentation.argumenter-et-convaincre", "level":"Seconde", "subjectId":"Français", "chapterId":"Argumentation", "title":"Argumenter et convaincre"}),
  Object.freeze({"lessonId":"seconde.maths.nombres.pourcentages-et-evolutions", "level":"Seconde", "subjectId":"Maths", "chapterId":"Nombres", "title":"Pourcentages et évolutions"}),
  Object.freeze({"lessonId":"seconde.maths.fonctions.droites-et-equations-reduites", "level":"Seconde", "subjectId":"Maths", "chapterId":"Fonctions", "title":"Droites et équations réduites"}),
  Object.freeze({"lessonId":"seconde.francais.litterature.poesie-et-versification", "level":"Seconde", "subjectId":"Français", "chapterId":"Littérature", "title":"Poésie et versification"}),
  Object.freeze({"lessonId":"seconde.histoire.moyen-age-et-temps-modernes.moyen-age-et-renaissance", "level":"Seconde", "subjectId":"Histoire", "chapterId":"Moyen Âge et Temps modernes", "title":"Moyen Âge et Renaissance"}),
  Object.freeze({"lessonId":"seconde.histoire.moyen-age-et-temps-modernes.revolutions-et-xixe-siecle", "level":"Seconde", "subjectId":"Histoire", "chapterId":"Moyen Âge et Temps modernes", "title":"Révolutions et XIXe siècle"}),
  Object.freeze({"lessonId":"seconde.geographie.societes-et-territoires.risques-climat-et-territoires", "level":"Seconde", "subjectId":"Géographie", "chapterId":"Sociétés et territoires", "title":"Risques, climat et territoires"}),
  Object.freeze({"lessonId":"seconde.anglais.langue.grammaire-anglaise-de-seconde", "level":"Seconde", "subjectId":"Anglais", "chapterId":"Langue", "title":"Grammaire anglaise de seconde"}),
  Object.freeze({"lessonId":"seconde.sciences.physique-chimie.physique-chimie-de-seconde", "level":"Seconde", "subjectId":"Sciences", "chapterId":"Physique-chimie", "title":"Physique-chimie de seconde"}),
  Object.freeze({"lessonId":"seconde.sciences.svt.svt-de-seconde", "level":"Seconde", "subjectId":"Sciences", "chapterId":"SVT", "title":"SVT de seconde"})
].map(Object.freeze));

export const LESSON_CATALOGUE_BY_ID = new Map(LESSON_CATALOGUE.map(lesson => [lesson.lessonId, lesson]));

export function isKnownLessonId(lessonId) {
  return typeof lessonId === "string" && LESSON_CATALOGUE_BY_ID.has(lessonId);
}
