async function imageBlobToDataUrl(image) {
  if (typeof image === "string" && /^data:image\/(?:jpeg|png|webp);base64,/i.test(image)) return image;
  if (!image || typeof image.arrayBuffer !== "function" || typeof image.type !== "string") {
    throw new TypeError("lesson image must be a JPEG, PNG or WebP Blob");
  }
  if (!["image/jpeg", "image/png", "image/webp"].includes(image.type)) {
    throw new TypeError("lesson image format is not supported");
  }
  const bytes = new Uint8Array(await image.arrayBuffer());
  let binary = "";
  const chunkSize = 0x8000;
  for (let offset = 0; offset < bytes.length; offset += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(offset, offset + chunkSize));
  }
  return "data:" + image.type + ";base64," + btoa(binary);
}

function clone(value) {
  return JSON.parse(JSON.stringify(value));
}

export function createClaudeCompatibility({ runtime, familyId, profileId, pollIntervalMs = 5000 }) {
  if (!runtime || typeof runtime.generateQuiz !== "function") throw new TypeError("runtime is required");
  if (typeof familyId !== "string" || !familyId) throw new TypeError("familyId is required");
  if (typeof profileId !== "string" || !profileId) throw new TypeError("profileId is required");

  const revisions = new Map();
  let documentsLoaded = false;
  const subscriptions = new Set();

  async function loadDocuments() {
    const response = await runtime.getProfileDocuments(profileId);
    const documents = response.documents || [];
    for (const document of documents) {
      revisions.set(document.id, Math.max(revisions.get(document.id) || 0, document.revision));
    }
    documentsLoaded = true;
    return documents;
  }

  const user = Object.freeze({ id: async () => familyId });

  const sample = Object.freeze({
    async json(prompt, options = {}) {
      if (typeof prompt !== "string" || !prompt.trim()) throw new TypeError("quiz prompt is required");
      const sourceImages = Array.isArray(options.images) ? options.images : [];
      const images = await Promise.all(sourceImages.map(imageBlobToDataUrl));
      const quiz = await runtime.generateQuiz({
        profileId,
        prompt,
        images,
        signal: options.signal,
        onProgress: options.onText
      });
      return quiz;
    }
  });

  const db = Object.freeze({
    collection(path) {
      if (path !== "data/users/" + familyId) throw new Error("FAMILY_SCOPE_MISMATCH");
      return Object.freeze({
        doc(documentId) {
          if (typeof documentId !== "string" || !/^[A-Za-z0-9_-]{1,128}$/.test(documentId)) {
            throw new TypeError("document id is invalid");
          }
          return Object.freeze({
            async set(data) {
              if (!data || typeof data !== "object" || String(data.id) !== documentId) {
                throw new TypeError("document payload id mismatch");
              }
              if (!documentsLoaded) await loadDocuments();
              const baseRevision = revisions.get(documentId) || 0;
              try {
                const response = await runtime.putProfileDocument(profileId, documentId, clone(data), baseRevision);
                revisions.set(documentId, response.document.revision);
                return response;
              } catch (error) {
                if (error?.code === "DOCUMENT_REVISION_CONFLICT") {
                  const latest = (await loadDocuments()).find(item => item.id === documentId);
                  error.remoteDocument = latest ? clone(latest.payload) : null;
                }
                throw error;
              }
            },
            async get() {
              const latest = (await loadDocuments()).find(item => item.id === documentId);
              return latest ? clone(latest.payload) : null;
            }
          });
        },
        onSnapshot(callback, onError = () => {}) {
          if (typeof callback !== "function") throw new TypeError("snapshot callback is required");
          let active = true;
          let timer = null;
          const poll = async () => {
            if (!active) return;
            try {
              const documents = await loadDocuments();
              if (!active) return;
              callback({
                docs: documents.map(item => ({
                  id: item.id,
                  data: () => clone(item.payload)
                })),
                metadata: { fromCache: false, hasPendingWrites: false }
              });
            } catch (error) {
              if (active) onError(error);
            } finally {
              if (active) timer = setTimeout(poll, pollIntervalMs);
            }
          };
          const unsubscribe = () => {
            active = false;
            if (timer !== null) clearTimeout(timer);
            subscriptions.delete(unsubscribe);
          };
          subscriptions.add(unsubscribe);
          void poll();
          return unsubscribe;
        }
      });
    }
  });

  return Object.freeze({
    dispose() {
      for (const unsubscribe of [...subscriptions]) unsubscribe();
    },
    use(name) {
      if (name === "sample") return sample;
      if (name === "db") return db;
      if (name === "user") return user;
      throw new Error("Unsupported legacy runtime resource: " + String(name));
    }
  });
}
