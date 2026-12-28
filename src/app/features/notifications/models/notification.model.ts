export interface NotificationModel {
  id:          string | number;
  type:        string;
  sujet:       string;   // Correspond au titre
  message:     string;   // Correspond à la description
  data:        any;      // Données brutes
  lu:          boolean;  // Est lu ou non
  lu_at:       string | null;
  created_at:  string;
}

// GET /notifications renvoie le total de non lues à part : la liste étant paginée
// (front-changes.md 2.7), compter `!n.lu` sur la page reçue sous-compterait.
export interface NotificationListResponse {
  success:  boolean;
  non_lues: number;
  data:     NotificationModel[];
}
