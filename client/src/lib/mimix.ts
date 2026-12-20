/// <reference types="vite/client" />
// Link the running build to the exact corresponding source, even after main changes.
const repository = "https://github.com/mimicatcn/MiMiX";
const revision = import.meta.env?.VITE_MIMIX_REVISION;
export const mimixSourceUrl = /^[a-f0-9]{40}$/.test(revision || "") ? repository + "/tree/" + revision : repository;
