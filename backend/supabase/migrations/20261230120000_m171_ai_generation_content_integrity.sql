-- M171 — ancrer le contenu immuable du quiz au moment de la finalisation IA.
-- Le champ best est une progression mutable mise à jour après les tentatives ; tous les
-- autres champs du document restent liés à cette empreinte du registre de génération.
alter table flamquiz.ai_generations
  add column if not exists document_content_hash text;
