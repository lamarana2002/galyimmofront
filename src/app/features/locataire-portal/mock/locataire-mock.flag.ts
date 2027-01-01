// Interrupteur temporaire : tant que le back n'a pas ouvert /locataire/...,
// le portail locataire tourne sur des données statiques pour qu'on puisse
// lire/tester les pages sans backend. À repasser à `false` (ou supprimer
// tout le dossier mock/ et ses usages) dès que l'API réelle est branchée.
export const LOCATAIRE_MOCK_MODE = true;
