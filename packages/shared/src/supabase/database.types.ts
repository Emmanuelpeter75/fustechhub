export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "17.1"
  }
  public: {
    Tables: {
      accommodation_listings: {
        Row: {
          annual_price_naira: number
          area: string
          cover_image_url: string | null
          created_at: string
          features: string[]
          id: string
          is_published: boolean
          property_type: string
          title: string
          travel_note: string | null
        }
        ComputedFields: never
        Insert: {
          annual_price_naira: number
          area: string
          cover_image_url?: string | null
          created_at?: string
          features?: string[]
          id?: string
          is_published?: boolean
          property_type: string
          title: string
          travel_note?: string | null
        }
        Update: {
          annual_price_naira?: number
          area?: string
          cover_image_url?: string | null
          created_at?: string
          features?: string[]
          id?: string
          is_published?: boolean
          property_type?: string
          title?: string
          travel_note?: string | null
        }
        Relationships: []
      }
      profile_contacts: {
        Row: {
          profile_id: string
          updated_at: string
          whatsapp_number: string
        }
        ComputedFields: never
        Insert: {
          profile_id: string
          updated_at?: string
          whatsapp_number: string
        }
        Update: {
          profile_id?: string
          updated_at?: string
          whatsapp_number?: string
        }
        Relationships: [
          {
            foreignKeyName: "profile_contacts_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "profile_contacts_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: true
            referencedRelation: "student_directory"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          anonymous_mode: boolean
          avatar_url: string | null
          bio: string | null
          created_at: string
          department: string | null
          faculty: string | null
          full_name: string
          gender: string | null
          campus: string | null
          hobbies: string[]
          id: string
          level: string | null
          profile_completed_at: string | null
          theme_preference: string
          updated_at: string
          username: string | null
          whatsapp_visible: boolean
        }
        ComputedFields: never
        Insert: {
          anonymous_mode?: boolean
          avatar_url?: string | null
          bio?: string | null
          created_at?: string
          department?: string | null
          faculty?: string | null
          full_name: string
          gender?: string | null
          campus?: string | null
          hobbies?: string[]
          id: string
          level?: string | null
          profile_completed_at?: string | null
          theme_preference?: string
          updated_at?: string
          username?: string | null
          whatsapp_visible?: boolean
        }
        Update: {
          anonymous_mode?: boolean
          avatar_url?: string | null
          bio?: string | null
          created_at?: string
          department?: string | null
          faculty?: string | null
          full_name?: string
          gender?: string | null
          campus?: string | null
          hobbies?: string[]
          id?: string
          level?: string | null
          profile_completed_at?: string | null
          theme_preference?: string
          updated_at?: string
          username?: string | null
          whatsapp_visible?: boolean
        }
        Relationships: []
      }
      user_blocks: {
        Row: {
          blocked_id: string
          blocker_id: string
          created_at: string
        }
        ComputedFields: never
        Insert: {
          blocked_id: string
          blocker_id: string
          created_at?: string
        }
        Update: {
          blocked_id?: string
          blocker_id?: string
          created_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_blocks_blocked_id_fkey"
            columns: ["blocked_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "user_blocks_blocked_id_fkey"
            columns: ["blocked_id"]
            isOneToOne: false
            referencedRelation: "student_directory"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "user_blocks_blocker_id_fkey"
            columns: ["blocker_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "user_blocks_blocker_id_fkey"
            columns: ["blocker_id"]
            isOneToOne: false
            referencedRelation: "student_directory"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      student_directory: {
        Row: {
          anonymous_mode: boolean | null
          avatar_url: string | null
          bio: string | null
          created_at: string | null
          department: string | null
          faculty: string | null
          full_name: string | null
          gender: string | null
          campus: string | null
          hobbies: string[] | null
          id: string | null
          level: string | null
          username: string | null
          whatsapp_available: boolean | null
        }
        ComputedFields: never
        Insert: {
          anonymous_mode?: boolean | null
          avatar_url?: never
          bio?: never
          created_at?: string | null
          department?: string | null
          faculty?: string | null
          full_name?: never
          gender?: never
          campus?: never
          hobbies?: never
          id?: string | null
          level?: string | null
          username?: never
          whatsapp_available?: never
        }
        Update: {
          anonymous_mode?: boolean | null
          avatar_url?: never
          bio?: never
          created_at?: string | null
          department?: string | null
          faculty?: string | null
          full_name?: never
          gender?: never
          campus?: never
          hobbies?: never
          id?: string | null
          level?: string | null
          username?: never
          whatsapp_available?: never
        }
        Relationships: []
      }
    }
    Functions: {
      block_student: { Args: { target_id: string }; Returns: undefined }
      get_student_hobby_options: {
        Args: Record<PropertyKey, never>
        Returns: string[]
      }
      get_whatsapp_contact: { Args: { target_id: string }; Returns: string }
      is_blocked_between: { Args: { a: string; b: string }; Returns: boolean }
      is_username_available: { Args: { candidate: string }; Returns: boolean }
      list_blocked_students: {
        Args: Record<PropertyKey, never>
        Returns: {
          avatar_url: string
          blocked_at: string
          full_name: string
          id: string
          username: string
        }[]
      }
      search_student_directory: {
        Args: {
          p_campus?: string
          p_department?: string
          p_faculty?: string
          p_gender?: string
          p_hobbies?: string[]
          p_level?: string
          p_limit?: number
          p_offset?: number
          p_search?: string
          p_sort?: string
        }
        Returns: {
          anonymous_mode: boolean
          avatar_url: string
          bio: string
          created_at: string
          department: string
          faculty: string
          full_name: string
          gender: string
          campus: string
          hobbies: string[]
          id: string
          level: string
          total_count: number
          username: string
          whatsapp_available: boolean
        }[]
      }
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {},
  },
} as const
