// ── Création d'un locataire ────────────────────────────────────

import { ILocataire } from "../models/locataire.model";

// Correspond à la validation Laravel : store()
// email facultatif (front-changes.md §6) : sans email, le locataire se
// connecte à l'app mobile avec son téléphone.
export interface CreateLocatairePayload {
  nom:         string;   // nom
  prenom:       string;
  sexe:         string;
  telephone:    string;
  email:        string | null;
  description:  string;
  image?:      File;     // optionnel — envoyé en FormData si présent
}

// ── Mise à jour d'un locataire ─────────────────────────────────
// Correspond à la validation Laravel : update()
// description non requise en update
export interface UpdateLocatairePayload {
  id:           number;
  nom:         string;
  prenom:       string;
  sexe:         string;
  telephone:    string;
  email:        string | null;
  description?: string;
  image?:      File;
}

// Identifiants envoyés uniquement à la création d'un locataire sans
// email : à afficher une seule fois, le mot de passe n'est plus jamais
// récupérable ensuite (front-changes.md §6).
export interface LocataireCredentials {
  login:    string;
  password: string;
}

// ── Valeur initiale du formulaire ──────────────────────────────
export function emptyLocataireForm(): CreateLocatairePayload {
  return {
    nom:        '',
    prenom:      '',
    sexe:        '',
    telephone:   '',
    email:       null,
    description: '',
    image:      undefined,
  };
}

export function locataireToUpdatePayload(l: ILocataire): UpdateLocatairePayload {
  return {
    id:          l.id,
    nom:        l.nom,
    prenom:      l.prenom,
    sexe:        l.sexe ?? '',
    telephone:   l.telephone,
    email:       l.email,
    description: l.description ?? '',
  };
}