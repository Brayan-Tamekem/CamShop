import api from "./api.js";

const adminUsersUrl = "/api/admin/utilisateurs/";
const moderatorsUrl = "/api/admin/moderateurs/";
const categoriesUrl = "/api/categories/";
const productsUrl = "/api/produits/";

export async function getAdminUsers() {
  const response = await api.get(adminUsersUrl);
  return response.data;
}

export async function setUserActive(id, actif) {
  const response = await api.patch(
    `${adminUsersUrl}${encodeURIComponent(id)}/`,
    { actif },
  );
  return response.data;
}

export async function getAdminStatistics() {
  const response = await api.get("/api/admin/statistiques/");
  return response.data;
}

export async function getModerators() {
  const response = await api.get(moderatorsUrl);
  return response.data;
}

export async function createModerator(moderatorData) {
  const response = await api.post(moderatorsUrl, moderatorData);
  return response.data;
}

export async function setModeratorActive(id, actif) {
  const response = await api.patch(
    `${moderatorsUrl}${encodeURIComponent(id)}/`,
    { actif },
  );
  return response.data;
}

export async function createCategory(categoryData) {
  const response = await api.post(categoriesUrl, categoryData);
  return response.data;
}

export async function updateCategory(id, categoryData) {
  const response = await api.patch(
    `${categoriesUrl}${encodeURIComponent(id)}/`,
    categoryData,
  );
  return response.data;
}

export async function deleteCategory(id) {
  await api.delete(`${categoriesUrl}${encodeURIComponent(id)}/`);
}

export async function retireProduct(id) {
  const response = await api.patch(
    `/api/admin/produits/${encodeURIComponent(id)}/`,
    { actif: false },
  );
  return response.data;
}

export async function getAdminOrdersAndPayments() {
  const [ordersResponse, paymentsResponse] = await Promise.all([
    api.get("/api/commandes/"),
    api.get("/api/paiements/"),
  ]);
  return { orders: ordersResponse.data, payments: paymentsResponse.data };
}
