export interface Driver {
  id: number;
  first_name: string;
  last_name: string;
  profile_image_url: string;
  car_image_url: string;
  car_seats: number;
  rating: number;
  is_available?: boolean;
  current_latitude?: number | null;
  current_longitude?: number | null;
  vehicle_type?: string | null;
  vehicle_make?: string | null;
  vehicle_model?: string | null;
  vehicle_color?: string | null;
  vehicle_plate?: string | null;
}

export interface MarkerData extends Driver {
  latitude: number;
  longitude: number;
  title: string;
  time?: number;
  price?: string;
}

export interface Ride {
  ride_id: number;
  origin_address: string;
  destination_address: string;
  origin_latitude: number;
  origin_longitude: number;
  destination_latitude: number;
  destination_longitude: number;
  ride_time: number | string;
  fare_price: number;
  payment_status: string;
  driver_id: number | null;
  user_id: string;
  created_at: string;
  ride_status?: string | null;
  cancelled_at?: string | null;
  completed_at?: string | null;
  promo_code?: string | null;
  rating?: number | null;
  driver: {
    first_name: string;
    last_name: string;
    car_seats: number;
    profile_image_url?: string | null;
    rating?: number;
  } | null;
}

export interface Message {
  id: number;
  conversation_id: number;
  sender_type: "user" | "driver" | "support" | "safety" | "promo";
  sender_name: string;
  text: string;
  created_at: string;
}

export interface SavedPlaceRecord {
  id: number;
  user_id: number;
  label: string;
  address: string;
  latitude: number;
  longitude: number;
  icon: string | null;
  created_at: string;
}

export interface User {
  id: number;
  name: string;
  email: string;
  clerk_id: string;
  created_at: string;
}

export interface PaystackResponse {
  authorization_url: string;
  reference: string;
  access_code: string;
}

export interface PaystackVerification {
  verified: boolean;
  amount: number;
  reference: string;
  paid_at: string;
}
