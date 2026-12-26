// Le mot de passe n'est plus saisi à la création : le back le génère et
// l'envoie par email (front-changes.md §3.1).
export interface CreateUserPayload {
  prenom:                string;
  nom:                   string;
  login:                 string;
  email:                 string;
  telephone:             string;
  genre:                 string;
  pays?:                 string;
  ville?:                string;
  adresse?:              string;
  description?:          string;
  avatar?:               File;
  roles?:                number[];
}

export interface UpdateUserPayload {
  id:                     number;
  prenom?:                string;
  nom?:                   string;
  login?:                 string;
  email?:                 string;
  telephone?:             string;
  genre?:                 string;
  pays?:                  string;
  ville?:                 string;
  adresse?:               string;
  description?:           string;
  password?:              string;
  password_confirmation?: string;
  avatar?:                File;
  roles?:                 number[];
}
