import api from "./api.js";

export async function createSellerRequest(requestData) {
  const payload = new FormData();
  Object.entries(requestData).forEach(([key, value]) => payload.append(key, value));
  const response = await api.post("/api/vendeurs/demande/", payload);
  return response.data;
}

export async function getMySellerRequest() {
  const response = await api.get("/api/vendeurs/demande/");
  return response.data;
}

export async function getSellerProducts() {
  const response = await api.get("/api/vendeurs/produits/");
  return response.data;
}

export async function createSellerProduct(productData) {
  const response = await api.post("/api/vendeurs/produits/", productData);
  return response.data;
}

export async function updateSellerProduct(id, productData) {
  const response = await api.patch(
    `/api/vendeurs/produits/${encodeURIComponent(id)}/`,
    productData,
  );
  return response.data;
}

export async function deleteSellerProduct(id) {
  await api.delete(`/api/vendeurs/produits/${encodeURIComponent(id)}/`);
}

export async function getSellerOrders() {
  const response = await api.get("/api/commandes/");
  return response.data;
}

export async function getOrder(id) {
  const response = await api.get(
    `/api/commandes/${encodeURIComponent(id)}/`,
  );
  return response.data;
}

export async function updateOrderStatus(id, statut) {
  const response = await api.patch(
    `/api/commandes/${encodeURIComponent(id)}/statut/`,
    { statut },
  );
  return response.data;
}

export async function getPayments() {
  const response = await api.get("/api/paiements/");
  return response.data;
}

export async function getPayment(id) {
  const response = await api.get(
    `/api/commandes/${encodeURIComponent(id)}/paiement/`,
  );
  return response.data;
}
