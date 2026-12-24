export interface CartItem {
  productId: string;
  quantity: number;
}

export interface Cart {
  buyerId: string;
  items: CartItem[];
  createdAt: Date;
  updatedAt: Date;
}

export const CART_FIELD = "cartItems";