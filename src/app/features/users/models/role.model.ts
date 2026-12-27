export interface IPermission {
  id:         number;
  name:       string;
  label:      string;
  guard_name: string;
  created_at: string;
  updated_at: string;
}

export interface IRole {
  id:                 number;
  name:               string;
  guard_name:         string;
  // null = rôle de base (proprietaire, gestionnaire, agent), partagé par
  // toutes les agences : ne se modifie ni ne se supprime (front-changes.md §3.4).
  structure_id?:      number | null;
  permissions?:       IPermission[];
  users_count?:       number;
  permissions_count?: number;
  created_at:         string;
  updated_at:         string;
}
