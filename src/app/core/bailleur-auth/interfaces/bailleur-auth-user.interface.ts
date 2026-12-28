// L'utilisateur du portail bailleur : un compte séparé des comptes du
// personnel, jamais mélangé avec eux (bailleur-response.md §6.4).
export interface BailleurPortalUser {
  id: number;
  email: string;
  bailleur: {
    id: number;
    full_name: string;
    telephone: string;
    agency: { id: number; name: string };
  };
}
