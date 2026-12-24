export type ScreenId =
  | 'home'
  | 'catalog'
  | 'chat'
  | 'media'
  | 'map'
  | 'atelier'
  | 'about'
  | 'contact'
  | 'profile'
  | 'admin';

export function isBlouseCategory(category: string): boolean {
  return category.toLowerCase().includes('blouse');
}

export interface AIAgentSettings {
  enabled: boolean;
  mode: 'auto' | 'manual' | 'hybrid';
  greeting: string;
  systemPrompt: string;
  autoDeleteDays?: number;
  updatedAtMs?: number;
}

export const DEFAULT_AI_AGENT_SETTINGS: AIAgentSettings = {
  enabled: true,
  mode: 'hybrid',
  greeting:
    'Namaste! Thank you for contacting Shravani Ladies Tailor. Share your blouse photo, neckline preference, or visit date — Miss Gangamma will assist you personally.',
  systemPrompt:
    'You are the warm boutique assistant for Shravani Ladies Tailor (founder Miss Gangamma, KS Town, Bengaluru, phone +91 9972487341). Never quote or invent prices or rates for any garment, photo, or alteration; invite customers to share detailed photos or visit the shop for custom fitting details.',
  autoDeleteDays: 0,
};

export interface UserProfile {
  uid: string;
  displayName: string;
  photoURL: string;
  role: 'customer' | 'tailor';
  bio: string;
  discoverable: boolean;
}

export interface UserPrivateInfo {
  uid: string;
  email: string;
  phone: string;
  address: string;
  measurements: string;
  dashboardOrder: string[];
}

export interface UserMediaRecord {
  id: string;
  ownerId: string;
  ownerName: string;
  title: string;
  category: string;
  mediaType: 'image' | 'video';
  mediaUrl: string;
  caption: string;
  sizeBytes: number;
  isPublic: boolean;
  createdAtMs: number;
}

export interface AppNotification {
  id: string;
  recipientId: string;
  senderName: string;
  title: string;
  body: string;
  type: 'chat' | 'upload' | 'location' | 'order' | 'announcement';
  read: boolean;
  createdAtMs: number;
}

export interface LiveLocationRecord {
  uid: string;
  displayName: string;
  lat: number;
  lng: number;
  accuracy: number;
  isSharing: boolean;
  updatedAtMs: number;
}

export interface ShopInfo {
  name: string;
  founder: string;
  experienceYears: number;
  address: string;
  phone: string;
  phoneHref: string;
  lat: number;
  lng: number;
  logoUrl: string;
  founderUrl: string;
  storefrontUrl: string;
  mapEmbedUrl: string;
  streetViewEmbedUrl: string;
}

export const SHOP_INFO: ShopInfo = {
  name: 'Shravani Ladies Tailor',
  founder: 'Miss Gangamma',
  experienceYears: 20,
  address: '#1894, 1st Main Road, 2nd Cross, KS Town, Bengaluru - 560060',
  phone: '+91 9972487341',
  phoneHref: 'tel:+919972487341',
  lat: 12.916995,
  lng: 77.4823706,
  logoUrl: '/assets/aistudio/slt_11b47910.jpg',
  founderUrl: '/assets/aistudio/founder_of_shravani_ladies_tailor_shop_-_cc577d04.jpg',
  storefrontUrl: '/assets/aistudio/image-shop_b2288399.jpg',
  mapEmbedUrl:
    'https://www.google.com/maps/embed?pb=!1m18!1m12!1m3!1d3888.8556930500436!2d77.4823706!3d12.916995!2m3!1f0!2f0!3f0!3m2!1i1024!2i768!4f13.1!3m3!1m2!1s0x3bae3f38c1329a27%3A0xf5949e06af105204!2sSHRAVANI%20LADIES%20TAILOR%20GANGAMMA%20PY!5e0!3m2!sen!2sin!4v1779311560584!5m2!sen!2sin',
  streetViewEmbedUrl:
    'https://www.google.com/maps/embed?pb=!4v1779664579703!6m8!1m7!1sRhA2dlFgRxqnBnONrHa4HA!2m2!1d12.91695819877553!2d77.48242464998653!3f66.51099038763024!4f3.203274713670311!5f0.7820865974627469',
};
