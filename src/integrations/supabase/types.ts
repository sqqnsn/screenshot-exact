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
    PostgrestVersion: "17.2"
  }
  public: {
    Tables: {
      archive_collections: {
        Row: {
          attribution: string
          category: string
          created_at: string
          evidence: string
          house: string
          id: string
          looks: string[]
          notes: string
          rights: string
          season: string
          source_url: string
          title: string
          user_id: string
          year: number
        }
        ComputedFields: never
        Insert: {
          attribution?: string
          category?: string
          created_at?: string
          evidence?: string
          house?: string
          id?: string
          looks?: string[]
          notes?: string
          rights?: string
          season?: string
          source_url?: string
          title: string
          user_id?: string
          year: number
        }
        Update: {
          attribution?: string
          category?: string
          created_at?: string
          evidence?: string
          house?: string
          id?: string
          looks?: string[]
          notes?: string
          rights?: string
          season?: string
          source_url?: string
          title?: string
          user_id?: string
          year?: number
        }
        Relationships: []
      }
      collection_references: {
        Row: {
          collection_id: string
          created_at: string
          reference_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          collection_id: string
          created_at?: string
          reference_id: string
          user_id?: string
        }
        Update: {
          collection_id?: string
          created_at?: string
          reference_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "collection_references_collection_id_fkey"
            columns: ["collection_id"]
            isOneToOne: false
            referencedRelation: "archive_collections"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "collection_references_reference_id_fkey"
            columns: ["reference_id"]
            isOneToOne: false
            referencedRelation: "harvester_records"
            referencedColumns: ["id"]
          },
        ]
      }
      harvester_assets: {
        Row: {
          byte_size: number
          created_at: string
          id: string
          mime_type: string
          original_url: string
          sha256: string
          storage_path: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          byte_size: number
          created_at?: string
          id?: string
          mime_type: string
          original_url: string
          sha256: string
          storage_path: string
          user_id?: string
        }
        Update: {
          byte_size?: number
          created_at?: string
          id?: string
          mime_type?: string
          original_url?: string
          sha256?: string
          storage_path?: string
          user_id?: string
        }
        Relationships: []
      }
      harvester_jobs: {
        Row: {
          acquired: number
          candidates: Json | null
          created_at: string
          cursor: number
          duplicates: number
          error: string | null
          id: string
          lease_token: string | null
          lease_until: string | null
          skipped: number
          source_id: string
          status: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          acquired?: number
          candidates?: Json | null
          created_at?: string
          cursor?: number
          duplicates?: number
          error?: string | null
          id?: string
          lease_token?: string | null
          lease_until?: string | null
          skipped?: number
          source_id: string
          status?: string
          updated_at?: string
          user_id?: string
        }
        Update: {
          acquired?: number
          candidates?: Json | null
          created_at?: string
          cursor?: number
          duplicates?: number
          error?: string | null
          id?: string
          lease_token?: string | null
          lease_until?: string | null
          skipped?: number
          source_id?: string
          status?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "harvester_jobs_source_id_fkey"
            columns: ["source_id"]
            isOneToOne: false
            referencedRelation: "harvester_sources"
            referencedColumns: ["id"]
          },
        ]
      }
      harvester_records: {
        Row: {
          asset_id: string | null
          attribution: string
          collection: string | null
          created_at: string
          description: string
          designer: string | null
          external_id: string
          fashion_house: string | null
          id: string
          image_url: string | null
          license: string
          license_url: string
          look_number: number | null
          raw_metadata: NonNullable<Json>
          rights: string
          season: string | null
          sequence_kind: string
          source_id: string
          source_url: string
          title: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          asset_id?: string | null
          attribution: string
          collection?: string | null
          created_at?: string
          description?: string
          designer?: string | null
          external_id: string
          fashion_house?: string | null
          id?: string
          image_url?: string | null
          license: string
          license_url: string
          look_number?: number | null
          raw_metadata?: NonNullable<Json>
          rights: string
          season?: string | null
          sequence_kind?: string
          source_id: string
          source_url: string
          title: string
          user_id?: string
        }
        Update: {
          asset_id?: string | null
          attribution?: string
          collection?: string | null
          created_at?: string
          description?: string
          designer?: string | null
          external_id?: string
          fashion_house?: string | null
          id?: string
          image_url?: string | null
          license?: string
          license_url?: string
          look_number?: number | null
          raw_metadata?: NonNullable<Json>
          rights?: string
          season?: string | null
          sequence_kind?: string
          source_id?: string
          source_url?: string
          title?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "harvester_records_asset_id_fkey"
            columns: ["asset_id"]
            isOneToOne: false
            referencedRelation: "harvester_assets"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "harvester_records_source_id_fkey"
            columns: ["source_id"]
            isOneToOne: false
            referencedRelation: "harvester_sources"
            referencedColumns: ["id"]
          },
        ]
      }
      harvester_sources: {
        Row: {
          adapter: string
          created_at: string
          enabled: boolean
          id: string
          interval_seconds: number
          last_request_at: string | null
          lease_until: string | null
          name: string
          next_run_at: string | null
          query: string
          require_attribution: boolean
          retain_images: boolean
          rules: NonNullable<Json>
          schedule: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          adapter: string
          created_at?: string
          enabled?: boolean
          id?: string
          interval_seconds?: number
          last_request_at?: string | null
          lease_until?: string | null
          name: string
          next_run_at?: string | null
          query?: string
          require_attribution?: boolean
          retain_images?: boolean
          rules?: NonNullable<Json>
          schedule?: string
          user_id?: string
        }
        Update: {
          adapter?: string
          created_at?: string
          enabled?: boolean
          id?: string
          interval_seconds?: number
          last_request_at?: string | null
          lease_until?: string | null
          name?: string
          next_run_at?: string | null
          query?: string
          require_attribution?: boolean
          retain_images?: boolean
          rules?: NonNullable<Json>
          schedule?: string
          user_id?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      claim_harvester_job: {
        Args: { p_job_id: string; p_token: string }
        Returns: {
          acquired: number
          candidates: Json | null
          created_at: string
          cursor: number
          duplicates: number
          error: string | null
          id: string
          lease_token: string | null
          lease_until: string | null
          skipped: number
          source_id: string
          status: string
          updated_at: string
          user_id: string
        }[]
        SetofOptions: {
          from: "*"
          to: "harvester_jobs"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      claim_harvester_source: {
        Args: { p_source_id: string }
        Returns: boolean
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
