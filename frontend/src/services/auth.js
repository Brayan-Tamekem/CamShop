import api from "./api.js";

export async function login(credentials) {
  const response = await api.post("/api/auth/connexion/", credentials);
  return response.data;
}

export async function registerClient(userData) {
  const response = await api.post("/api/auth/inscription/", userData);
  return response.data;
}

export function getApiErrorMessage(error) {
  const data = error.response?.data;
  if (typeof data?.detail === "string") {
    return data.detail;
  }

  if (data && typeof data === "object") {
    for (const value of Object.values(data)) {
      if (Array.isArray(value) && typeof value[0] === "string") {
        return value[0];
      }
      if (typeof value === "string") {
        return value;
      }
    }
  }

  if (!error.response) {
    if (error.isAxiosError) {
      return "Le serveur est injoignable. Vérifiez votre connexion et réessayez.";
    }
    if (typeof error.message === "string" && error.message) {
      return error.message;
    }
    return "Le serveur est injoignable. Vérifiez votre connexion et réessayez.";
  }

  switch (error.response.status) {
    case 400:
      return "Les informations envoyées sont invalides. Vérifiez les champs.";
    case 401:
      return "Votre session a expiré. Veuillez vous reconnecter.";
    case 403:
      return "Vous n'êtes pas autorisé à effectuer cette action.";
    case 404:
      return "La ressource demandée est introuvable ou pas encore disponible.";
    case 409:
      return "Cette action entre en conflit avec des données existantes.";
    default:
      return "Une erreur est survenue. Veuillez réessayer.";
  }
}
