import React, {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";

const CartContext = createContext(null);
const cartStorageKey = "camshop.cart";

function readCart() {
  const storedCart = localStorage.getItem(cartStorageKey);
  if (!storedCart) return [];

  try {
    const cart = JSON.parse(storedCart);
    if (
      Array.isArray(cart) &&
      cart.every(
        (item) =>
          Number.isInteger(item.id) &&
          Number.isInteger(item.quantity) &&
          item.quantity > 0 &&
          Number.isInteger(item.prix) &&
          item.prix >= 0 &&
          Number.isInteger(item.stock) &&
          item.stock >= item.quantity &&
          typeof item.nom === "string" &&
          (Number.isInteger(item.vendeur_id) ||
            typeof item.vendeur === "string") &&
          (Number.isInteger(item.categorie_id) ||
            typeof item.categorie === "string") &&
          (item.photo === undefined ||
            item.photo === null ||
            typeof item.photo === "string"),
      )
    ) {
      return cart;
    }
  } catch (error) {
    console.error("Le panier CamShop enregistré est illisible.", error);
  }

  localStorage.removeItem(cartStorageKey);
  return [];
}

export function CartProvider({ children }) {
  const [items, setItems] = useState(readCart);
  const itemsRef = useRef(items);

  useEffect(() => {
    localStorage.setItem(cartStorageKey, JSON.stringify(items));
  }, [items]);

  function addItem(product) {
    if (product.stock < 1) return false;
    const currentItems = itemsRef.current;
    const existing = currentItems.find((item) => item.id === product.id);
    if (existing && existing.quantity >= product.stock) return false;

    const nextItems = existing
      ? currentItems.map((item) =>
          item.id === product.id
            ? { ...product, quantity: item.quantity + 1 }
            : item,
        )
      : [...currentItems, { ...product, quantity: 1 }];

    itemsRef.current = nextItems;
    setItems(nextItems);
    return true;
  }

  function updateQuantity(productId, quantity) {
    const currentItems = itemsRef.current;
    const item = currentItems.find(
      (currentItem) => currentItem.id === productId,
    );
    if (
      !item ||
      !Number.isInteger(quantity) ||
      quantity < 1 ||
      quantity > item.stock
    ) {
      return false;
    }

    const nextItems = currentItems.map((currentItem) =>
      currentItem.id === productId
        ? { ...currentItem, quantity }
        : currentItem,
    );
    itemsRef.current = nextItems;
    setItems(nextItems);
    return true;
  }

  function removeItem(productId) {
    const nextItems = itemsRef.current.filter((item) => item.id !== productId);
    itemsRef.current = nextItems;
    setItems(nextItems);
  }

  function clearCart() {
    itemsRef.current = [];
    setItems([]);
  }

  const itemCount = items.reduce((total, item) => total + item.quantity, 0);

  return (
    <CartContext.Provider
      value={{
        items,
        itemCount,
        addItem,
        updateQuantity,
        removeItem,
        clearCart,
      }}
    >
      {children}
    </CartContext.Provider>
  );
}

export function useCart() {
  const context = useContext(CartContext);
  if (!context) {
    throw new Error("useCart doit être utilisé dans un CartProvider.");
  }
  return context;
}
