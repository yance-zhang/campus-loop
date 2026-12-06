
export type UserRole = "user" | "admin";

export type ItemCondition = "new" | "like_new" | "good" | "fair";

export type ListingStatus = "available" | "sold";

export type Profile = {
  id: string;
  display_name: string;
  email: string;
  contact_info: string;
  role: UserRole;
  created_at: string;
  updated_at: string;
};

export type Category = {
  id: string;
  name: string;
  created_at: string;
};

export type Listing = {
  id: string;
  seller_id: string;
  category_id: string;
  title: string;
  description: string;
  price: number;
  condition: ItemCondition;
  status: ListingStatus;
  image_url: string | null;
  created_at: string;
  updated_at: string;
};

export type AdminListing = Listing & {
  seller_name: string;
  seller_email: string;
  category_name: string;
};

type ProfileInsert = {
  id: string;
  display_name: string;
  email: string;
  contact_info?: string;
  role?: UserRole;
  created_at?: string;
  updated_at?: string;
};

type CategoryInsert = {
  id?: string;
  name: string;
  created_at?: string;
};

type ListingInsert = {
  id?: string;
  seller_id: string;
  category_id: string;
  title: string;
  description: string;
  price: number;
  condition: ItemCondition;
  status?: ListingStatus;
  image_url?: string | null;
  created_at?: string;
  updated_at?: string;
};

export type Database = {
  public: {
    Tables: {
      profiles: {
        Row: Profile;
        Insert: ProfileInsert;
        Update: Partial<ProfileInsert>;
        Relationships: [];
      };
      categories: {
        Row: Category;
        Insert: CategoryInsert;
        Update: Partial<CategoryInsert>;
        Relationships: [];
      };
      listings: {
        Row: Listing;
        Insert: ListingInsert;
        Update: Partial<ListingInsert>;
        Relationships: [
          {
            foreignKeyName: "listings_seller_id_fkey";
            columns: ["seller_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "listings_category_id_fkey";
            columns: ["category_id"];
            isOneToOne: false;
            referencedRelation: "categories";
            referencedColumns: ["id"];
          },
        ];
      };
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      is_admin: {
        Args: Record<PropertyKey, never>;
        Returns: boolean;
      };
    };
    Enums: {
      user_role: UserRole;
      item_condition: ItemCondition;
      listing_status: ListingStatus;
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
};
