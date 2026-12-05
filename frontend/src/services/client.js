import api from "./api.js";

const ordersUrl = "/api/commandes/";
const profileUrl = "/api/auth/moi/";

export async function createClientOrders(orderData) {
  const response = await api.post(ordersUrl, orderData);
  return response.data;
}

export async function getClientOrders() {
  const response = await api.get(ordersUrl);
  return response.data;
}

export async function getClientOrder(id) {
  const response = await api.get(`${ordersUrl}${encodeURIComponent(id)}/`);
  return response.data;
}

export async function getWhatsAppOrderLink(id) {
  const response = await api.get(
    `${ordersUrl}${encodeURIComponent(id)}/lien-whatsapp/`,
  );
  return response.data;
}

export async function confirmWhatsAppOrderReceipt(id) {
  const response = await api.post(
    `${ordersUrl}${encodeURIComponent(id)}/confirmer-reception/`,
  );
  return response.data;
}

export async function confirmMobilePaymentCode(id, code_confirmation) {
  const response = await api.post(
    `${ordersUrl}${encodeURIComponent(id)}/confirmer-code/`,
    { code_confirmation },
  );
  return response.data;
}

export async function getMyProfile() {
  const response = await api.get(profileUrl);
  return response.data;
}

export async function updateMyProfile(profileData) {
  const response = await api.patch(profileUrl, profileData);
  return response.data;
}
