import type { Timestamp } from 'firebase/firestore';

export type PartCategory =
  | 'Alternators'
  | 'Starter Motors'
  | 'Headlamps'
  | 'Tail Lights'
  | 'Fog Lamps'
  | 'Horns & Relays'
  | 'Sensors'
  | 'Battery & Ignition';

export type VisualType =
  | 'photo'
  | 'fog_lamp'
  | 'sensor_abs'
  | 'sensor_o2'
  | 'battery_terminal'
  | 'ignition_coil'
  | 'wiper_motor'
  | 'fuse_box';

export interface Part {
  id: string;
  name: string;
  category: PartCategory;
  brand: string;
  model: string;
  partNumber: string;
  catalogRef: string;
  price: number;
  mrp: number;
  stockCount: number;
  voltage: string;
  warranty: string;
  description: string;
  imageUrl: string;
  visualType: VisualType;
  eligibleMakes: string[];
  eligibleYears: number[];
  eligibleVehicles: string[];
  avgRating: number;
  reviewCount: number;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export type DeviceType = 'Mobile' | 'Tablet' | 'Desktop' | 'Field Technician App';

export interface Review {
  id: string;
  partId: string;
  userId: string;
  authorName: string;
  vehicleUsed: string;
  deviceType: DeviceType;
  rating: number;
  comment: string;
  verifiedBuyer: boolean;
  createdAt?: Timestamp;
}

export interface OrderItem {
  partId: string;
  partNumber: string;
  name: string;
  price: number;
  qty: number;
}

export type OrderStatus = 'New' | 'Confirmed' | 'Dispatched' | 'Completed' | 'Cancelled';

export interface Order {
  id: string;
  orderNumber: string;
  userId: string;
  customerName: string;
  customerPhone: string;
  workshopName: string;
  deliveryAddress: string;
  fulfillmentType: 'Delivery' | 'Store Pickup';
  marketingOptIn: boolean;
  notes: string;
  items: OrderItem[];
  totalAmount: number;
  status: OrderStatus;
  whatsappNotified: boolean;
  emailNotified: boolean;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface CustomerFootfall {
  id: string;
  userId: string;
  name: string;
  phone: string;
  workshopName: string;
  marketingOptIn: boolean;
  lastOrderNumber: string;
  totalOrders: number;
  updatedAt?: Timestamp;
}

export interface StoreConfig {
  shopName: string;
  ownerPhone: string;
  ownerWhatsapp: string;
  ownerEmail: string;
  address: string;
  updatedAt?: Timestamp;
}

export interface AdminTeamMember {
  id: string;
  email: string;
  name: string;
  role: 'owner' | 'manager';
  addedBy: string;
  createdAt?: Timestamp;
}

export interface CartItem {
  part: Part;
  qty: number;
}

export interface NotificationResult {
  orderNumber: string;
  emailDispatched: boolean;
  whatsappWebhookDispatched: boolean;
  whatsappUrl: string;
  mailtoUrl: string;
}
