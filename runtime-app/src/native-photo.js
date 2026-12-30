import { sanitizeImage } from "../public/legacy/image-sanitizer.js";

export const MAX_NATIVE_PHOTOS = 3;
export const MAX_NATIVE_PHOTO_BYTES = 4 * 1024 * 1024;

const IMAGE_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);

function photoError(code) {
  const error = new Error(code);
  error.code = code;
  return error;
}

export function validateNativePhotoFiles(files) {
  if (!Array.isArray(files) || files.length < 1 || files.length > MAX_NATIVE_PHOTOS) {
    throw photoError("AI_IMAGES_INVALID");
  }
  for (const file of files) {
    if (!file || !IMAGE_TYPES.has(file.type) || !Number.isSafeInteger(file.size)
      || file.size <= 0 || file.size > MAX_NATIVE_PHOTO_BYTES) {
      throw photoError("AI_IMAGE_INVALID");
    }
  }
  return true;
}

export async function sanitizeNativePhotoFiles(files, sanitize = sanitizeImage) {
  validateNativePhotoFiles(files);
  const images = await Promise.all(files.map(file => sanitize(file)));
  for (const image of images) {
    if (!image || image.type !== "image/jpeg" || !Number.isSafeInteger(image.size)
      || image.size <= 0 || image.size > MAX_NATIVE_PHOTO_BYTES
      || typeof image.arrayBuffer !== "function") {
      throw photoError("AI_IMAGE_INVALID");
    }
  }
  return images;
}

export function nativePhotoPrompt(level) {
  return 'Les images montrent une leçon d’un élève de ' + level + '. Crée 8 questions à choix multiples simples, en français, fidèles uniquement à cette leçon. Explications courtes et bienveillantes. Si le texte est illisible ou n’est pas une leçon, renvoie une liste vide. Réponds seulement en JSON : {"title":"titre court","subject":"une valeur parmi Maths, Français, Histoire, Géographie, Sciences, Anglais, Autres","questions":[{"q":"","choices":["","",""],"answer":0,"why":"","tip":"astuce courte pour ne plus refaire cette erreur"}]} où answer est l’indice de la bonne réponse.';
}

export function nativePhotoErrorMessage(error) {
  const code = error?.code;
  if (code === "AI_SOURCE_UNUSABLE") return "Je n’ai pas pu lire la leçon. Reprends la photo bien à plat, avec de la lumière.";
  if (code === "AI_PROVIDER_RATE_LIMITED") return "Flam’Quiz a beaucoup travaillé ! Attends un peu, puis réessaie. Si ça continue, demande à un adulte.";
  if (code === "AI_QUOTA_EXCEEDED") return "Tu as utilisé tous les quiz photo disponibles pour le moment. Demande à un adulte.";
  if (code === "AI_PROVIDER_TIMEOUT" || code === "AI_PROVIDER_UNAVAILABLE" || code === "NETWORK_UNAVAILABLE") return "Le service de création ne répond pas. Attends un peu, puis réessaie, ou demande à un adulte.";
  if (code === "AI_RESPONSE_INVALID" || code === "AI_QUIZ_INVALID") return "Je n’ai pas réussi à faire un quiz avec ces photos. Essaie avec une autre photo bien nette.";
  if (code === "AI_IMAGE_INVALID" || code === "AI_IMAGE_TOO_LARGE" || code === "AI_IMAGES_INVALID" || code === "image_rejected") return "Une photo n’a pas pu être lue. Choisis 1 à 3 photos JPEG, PNG ou WebP de 4 Mio maximum, bien nettes.";
  if (code === "AI_PROVIDER_NOT_CONFIGURED") return "La création de quiz n’est pas disponible ici. Demande à un adulte de t’aider.";
  if (code === "AI_GENERATION_IN_PROGRESS") return "Une création est déjà en cours. Attends sa fin, puis actualise son état.";
  if (code === "AI_GENERATION_OUTCOME_UNKNOWN") return "Le résultat de la dernière création est incertain. Actualise son état ou demande à un adulte avant de relancer.";
  if (code === "AI_GENERATION_KEY_CONFLICT" || code === "AI_GENERATION_ID_INVALID") return "Un problème est survenu avec cette création. Demande à un adulte de t’aider.";
  return "La connexion ou le service a eu un souci. Vérifie internet, puis réessaie.";
}
