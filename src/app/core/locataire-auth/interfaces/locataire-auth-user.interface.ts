// L'utilisateur du portail locataire : même compte que l'app mobile
// (front-mobile.md §2.1), connecté ici via le web plutôt que l'app — à
// confirmer avec le back quelle route ouvre cet accès (bulk-import-style
// négociation à venir, voir front-mobile.md §2.1 : /mobile/login refuse
// aujourd'hui tout client non-mobile).
export interface LocatairePortalUser {
  id: number;
  nom: string;
  prenom: string;
  email: string | null;
  telephone: string;
  avatar: string | null;
  structure_id: number;
  locataire: {
    id: number;
    nom: string;
    prenom: string;
    full_name: string;
    telephone: string;
    email: string | null;
    sexe: 'homme' | 'femme';
    image: string | null;
  };
}
