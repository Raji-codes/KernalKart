export type ProductCategory =
  | 'All'
  | 'Networking'
  | 'Storage'
  | 'Peripherals'
  | 'Audio'
  | 'Power'
  | 'Compute';

export interface Product {
  id: string;
  sku: string;
  name: string;
  category: Exclude<ProductCategory, 'All'>;
  price: number;
  stock: number;
  tagline: string;
  summary: string;
  specs: string[];
  warranty: string;
  imageUrl?: string;
  schematicType?: 'ups' | 'compute';
}

export interface CartItem {
  product: Product;
  quantity: number;
}

export type OrderStatus =
  | 'Order Placed'
  | 'Confirmed'
  | 'Preparing Dispatch'
  | 'Shipped'
  | 'Delivered';

export type PaymentMethod = 'COD';

export interface OrderItem {
  productId: string;
  sku: string;
  name: string;
  unitPrice: number;
  quantity: number;
  imageUrl?: string;
  schematicType?: 'ups' | 'compute';
}

export interface CustomerOrder {
  id: string;
  createdAt: string;
  status: OrderStatus;
  customerName: string;
  customerEmail: string;
  phone: string;
  address: string;
  city: string;
  pinCode: string;
  gstin?: string;
  paymentMethod: PaymentMethod;
  items: OrderItem[];
  subtotal: number;
  shippingFee: number;
  totalAmount: number;
  dispatchHub: string;
  estimatedDelivery: string;
}

export type ActivePage = 'home' | 'shop' | 'categories' | 'orders' | 'account' | 'admin';

export type SortOption = 'featured' | 'price-asc' | 'price-desc' | 'name-asc' | 'stock-desc';

export interface CustomerProfile {
  fullName: string;
  email: string;
  phone: string;
  defaultCity: string;
  defaultPinCode: string;
  defaultAddress: string;
  defaultPayment: PaymentMethod;
  gstin: string;
}
