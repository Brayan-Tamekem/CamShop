import api from "./api.js";

const productsUrl = "/api/produits/";
const categoriesUrl = "/api/categories/";

export async function getPublicProducts() {
  const response = await api.get(productsUrl);
  return response.data;
}

export async function getPublicProduct(id) {
  const response = await api.get(`${productsUrl}${encodeURIComponent(id)}/`);
  return response.data;
}

export async function getCategories() {
  const response = await api.get(categoriesUrl);
  return response.data;
}
