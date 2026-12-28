// Correspond exactement à la migration users (snake_case Laravel)
export interface AuthUser {
  id:           number;
  structure_id: number | null;

  // Identité
  prenom:    string;
  nom:       string;
  login:     string;
  email:     string;
  telephone: string;
  genre:     'Masculin' | 'Feminin';

  // Localisation
  pays:    string;
  ville:   string;
  adresse: string;

  // Profil
  avatar:      string;        // 'avatar.png' par défaut
  description: string | null;

  // Auth
  status:             string;
  email_verified_at:  string | null;

  // Champs calculés/ajoutés par l'API
  roles:         UserRole[];
  permissions:   string[];              // noms des permissions, rôles compris (front-changes.md 2.6)
  structure:     AuthUserStructure | null; // null pour un super admin, ou une agence supprimée
  hasStructure: boolean;      // structure_id !== null

  // Timestamps
  created_at: string;
  updated_at: string;
}

// front-changes.md 2.2/2.3 : agence renvoyée avec le user, pour choisir l'écran dès la
// connexion sans attendre un 403. `structure_id` non null + `structure` null = agence
// supprimée (identity.md : "$user->structure devient vide").
export interface AuthUserStructure {
  id:     number;
  name:   string;
  status: 'pending' | 'rejected' | 'blocked' | 'approved';
}

// ── Types ─────────────────────────────────────────────────────────
export interface RolePermission {
    id: number;
    name: string;
    guard_name?: string;
}

export interface UserRole {
    id: number;
    name: string;
    guard_name?: string;
    permissions?: RolePermission[];
}