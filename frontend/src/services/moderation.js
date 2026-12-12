import api from "./api.js";

const moderationRequestsUrl = "/api/moderation/demandes-vendeurs/";

export async function getSellerRequests() {
  const response = await api.get(moderationRequestsUrl);
  return response.data;
}

export async function getSellerRequest(id) {
  const response = await api.get(
    `${moderationRequestsUrl}${encodeURIComponent(id)}/`,
  );
  return response.data;
}

export async function getSellerIdentityDocument(id, type) {
  const response = await api.get(
    `${moderationRequestsUrl}${encodeURIComponent(id)}/documents/${type}/`,
    { responseType: "blob" },
  );
  return URL.createObjectURL(response.data);
}

export async function approveSellerRequest(id) {
  const response = await api.post(
    `${moderationRequestsUrl}${encodeURIComponent(id)}/valider/`,
  );
  return response.data;
}

export async function rejectSellerRequest(id, motif_refus) {
  const response = await api.post(
    `${moderationRequestsUrl}${encodeURIComponent(id)}/refuser/`,
    { motif_refus },
  );
  return response.data;
}
