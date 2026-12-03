import { openDatabaseAsync } from "expo-sqlite";

import { FormDraftStore } from "./draft-store";

export const formDrafts = new FormDraftStore(() => openDatabaseAsync("fitai-form-drafts-v1.db"));
