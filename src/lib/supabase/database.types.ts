// Automatisch erzeugt mit `npm run db:types` – nicht von Hand bearbeiten.

export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export type Database = {
  public: {
    Tables: {
      app_settings: {
        Row: {
          is_public: boolean;
          key: string;
          updated_at: string;
          updated_by: string | null;
          value: NonNullable<Json>;
        };
        ComputedFields: never;
        Insert: {
          is_public?: boolean;
          key: string;
          updated_at?: string;
          updated_by?: string | null;
          value: NonNullable<Json>;
        };
        Update: {
          is_public?: boolean;
          key?: string;
          updated_at?: string;
          updated_by?: string | null;
          value?: NonNullable<Json>;
        };
        Relationships: [
          {
            foreignKeyName: "app_settings_updated_by_fkey";
            columns: ["updated_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      audit_logs: {
        Row: {
          action: string;
          actor_id: string | null;
          created_at: string;
          id: number;
          metadata: NonNullable<Json>;
          school_id: string | null;
          target_id: string | null;
          target_table: string | null;
        };
        ComputedFields: never;
        Insert: {
          action: string;
          actor_id?: string | null;
          created_at?: string;
          id?: never;
          metadata?: NonNullable<Json>;
          school_id?: string | null;
          target_id?: string | null;
          target_table?: string | null;
        };
        Update: {
          action?: string;
          actor_id?: string | null;
          created_at?: string;
          id?: never;
          metadata?: NonNullable<Json>;
          school_id?: string | null;
          target_id?: string | null;
          target_table?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "audit_logs_actor_id_fkey";
            columns: ["actor_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      class_memberships: {
        Row: {
          class_id: string;
          decided_at: string | null;
          decided_by: string | null;
          id: string;
          requested_at: string;
          status: string;
          student_id: string;
        };
        ComputedFields: never;
        Insert: {
          class_id: string;
          decided_at?: string | null;
          decided_by?: string | null;
          id?: string;
          requested_at?: string;
          status?: string;
          student_id: string;
        };
        Update: {
          class_id?: string;
          decided_at?: string | null;
          decided_by?: string | null;
          id?: string;
          requested_at?: string;
          status?: string;
          student_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "class_memberships_class_id_fkey";
            columns: ["class_id"];
            isOneToOne: false;
            referencedRelation: "classes";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "class_memberships_decided_by_fkey";
            columns: ["decided_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "class_memberships_student_id_fkey";
            columns: ["student_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      class_teachers: {
        Row: {
          added_at: string;
          class_id: string;
          is_owner: boolean;
          teacher_id: string;
        };
        ComputedFields: never;
        Insert: {
          added_at?: string;
          class_id: string;
          is_owner?: boolean;
          teacher_id: string;
        };
        Update: {
          added_at?: string;
          class_id?: string;
          is_owner?: boolean;
          teacher_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "class_teachers_class_id_fkey";
            columns: ["class_id"];
            isOneToOne: false;
            referencedRelation: "classes";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "class_teachers_teacher_id_fkey";
            columns: ["teacher_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      classes: {
        Row: {
          archived_at: string | null;
          created_at: string;
          created_by: string | null;
          grade_label: string | null;
          id: string;
          name: string;
          school_id: string;
          school_year: string | null;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          archived_at?: string | null;
          created_at?: string;
          created_by?: string | null;
          grade_label?: string | null;
          id?: string;
          name: string;
          school_id: string;
          school_year?: string | null;
          updated_at?: string;
        };
        Update: {
          archived_at?: string | null;
          created_at?: string;
          created_by?: string | null;
          grade_label?: string | null;
          id?: string;
          name?: string;
          school_id?: string;
          school_year?: string | null;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "classes_created_by_fkey";
            columns: ["created_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "classes_school_id_fkey";
            columns: ["school_id"];
            isOneToOne: false;
            referencedRelation: "schools";
            referencedColumns: ["id"];
          },
        ];
      };
      consents: {
        Row: {
          consent_key: string;
          granted_at: string;
          id: string;
          user_id: string;
          version: string;
          withdrawn_at: string | null;
        };
        ComputedFields: never;
        Insert: {
          consent_key: string;
          granted_at?: string;
          id?: string;
          user_id: string;
          version: string;
          withdrawn_at?: string | null;
        };
        Update: {
          consent_key?: string;
          granted_at?: string;
          id?: string;
          user_id?: string;
          version?: string;
          withdrawn_at?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "consents_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      parent_student_links: {
        Row: {
          created_at: string;
          id: string;
          parent_id: string;
          revoked_at: string | null;
          revoked_by: string | null;
          status: string;
          student_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          id?: string;
          parent_id: string;
          revoked_at?: string | null;
          revoked_by?: string | null;
          status?: string;
          student_id: string;
        };
        Update: {
          created_at?: string;
          id?: string;
          parent_id?: string;
          revoked_at?: string | null;
          revoked_by?: string | null;
          status?: string;
          student_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "parent_student_links_parent_id_fkey";
            columns: ["parent_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "parent_student_links_revoked_by_fkey";
            columns: ["revoked_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "parent_student_links_student_id_fkey";
            columns: ["student_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      permissions: {
        Row: {
          description: string;
          key: string;
        };
        ComputedFields: never;
        Insert: {
          description: string;
          key: string;
        };
        Update: {
          description?: string;
          key?: string;
        };
        Relationships: [];
      };
      profiles: {
        Row: {
          account_kind: string;
          created_at: string;
          display_name: string | null;
          id: string;
          is_demo: boolean;
          locale: string;
          onboarding_completed_at: string | null;
          updated_at: string;
          username: string | null;
        };
        ComputedFields: never;
        Insert: {
          account_kind?: string;
          created_at?: string;
          display_name?: string | null;
          id: string;
          is_demo?: boolean;
          locale?: string;
          onboarding_completed_at?: string | null;
          updated_at?: string;
          username?: string | null;
        };
        Update: {
          account_kind?: string;
          created_at?: string;
          display_name?: string | null;
          id?: string;
          is_demo?: boolean;
          locale?: string;
          onboarding_completed_at?: string | null;
          updated_at?: string;
          username?: string | null;
        };
        Relationships: [];
      };
      role_permissions: {
        Row: {
          permission_key: string;
          role_key: string;
        };
        ComputedFields: never;
        Insert: {
          permission_key: string;
          role_key: string;
        };
        Update: {
          permission_key?: string;
          role_key?: string;
        };
        Relationships: [
          {
            foreignKeyName: "role_permissions_permission_key_fkey";
            columns: ["permission_key"];
            isOneToOne: false;
            referencedRelation: "permissions";
            referencedColumns: ["key"];
          },
          {
            foreignKeyName: "role_permissions_role_key_fkey";
            columns: ["role_key"];
            isOneToOne: false;
            referencedRelation: "roles";
            referencedColumns: ["key"];
          },
        ];
      };
      roles: {
        Row: {
          description: string;
          is_admin: boolean;
          key: string;
          school_scoped: boolean;
        };
        ComputedFields: never;
        Insert: {
          description: string;
          is_admin?: boolean;
          key: string;
          school_scoped?: boolean;
        };
        Update: {
          description?: string;
          is_admin?: boolean;
          key?: string;
          school_scoped?: boolean;
        };
        Relationships: [];
      };
      school_memberships: {
        Row: {
          created_at: string;
          id: string;
          member_role: string;
          school_id: string;
          status: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          id?: string;
          member_role: string;
          school_id: string;
          status?: string;
          user_id: string;
        };
        Update: {
          created_at?: string;
          id?: string;
          member_role?: string;
          school_id?: string;
          status?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "school_memberships_school_id_fkey";
            columns: ["school_id"];
            isOneToOne: false;
            referencedRelation: "schools";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "school_memberships_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      schools: {
        Row: {
          archived_at: string | null;
          country: string | null;
          created_at: string;
          created_by: string | null;
          id: string;
          is_demo: boolean;
          name: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          archived_at?: string | null;
          country?: string | null;
          created_at?: string;
          created_by?: string | null;
          id?: string;
          is_demo?: boolean;
          name: string;
          updated_at?: string;
        };
        Update: {
          archived_at?: string | null;
          country?: string | null;
          created_at?: string;
          created_by?: string | null;
          id?: string;
          is_demo?: boolean;
          name?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "schools_created_by_fkey";
            columns: ["created_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      user_goals: {
        Row: {
          created_at: string;
          goal_key: string;
          id: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          goal_key: string;
          id?: string;
          user_id: string;
        };
        Update: {
          created_at?: string;
          goal_key?: string;
          id?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "user_goals_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      user_preferences: {
        Row: {
          hand_font: boolean;
          notifications_enabled: boolean;
          reduce_motion: boolean;
          sharing_explained_at: string | null;
          sharing_mode: string;
          text_size: string;
          theme: string;
          updated_at: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          hand_font?: boolean;
          notifications_enabled?: boolean;
          reduce_motion?: boolean;
          sharing_explained_at?: string | null;
          sharing_mode?: string;
          text_size?: string;
          theme?: string;
          updated_at?: string;
          user_id: string;
        };
        Update: {
          hand_font?: boolean;
          notifications_enabled?: boolean;
          reduce_motion?: boolean;
          sharing_explained_at?: string | null;
          sharing_mode?: string;
          text_size?: string;
          theme?: string;
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "user_preferences_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: true;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      user_roles: {
        Row: {
          expires_at: string | null;
          granted_at: string;
          granted_by: string | null;
          id: string;
          revoked_at: string | null;
          role_key: string;
          school_id: string | null;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          expires_at?: string | null;
          granted_at?: string;
          granted_by?: string | null;
          id?: string;
          revoked_at?: string | null;
          role_key: string;
          school_id?: string | null;
          user_id: string;
        };
        Update: {
          expires_at?: string | null;
          granted_at?: string;
          granted_by?: string | null;
          id?: string;
          revoked_at?: string | null;
          role_key?: string;
          school_id?: string | null;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "user_roles_granted_by_fkey";
            columns: ["granted_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "user_roles_role_key_fkey";
            columns: ["role_key"];
            isOneToOne: false;
            referencedRelation: "roles";
            referencedColumns: ["key"];
          },
          {
            foreignKeyName: "user_roles_school_fk";
            columns: ["school_id"];
            isOneToOne: false;
            referencedRelation: "schools";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "user_roles_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      add_class_teacher: {
        Args: { p_class: string; p_teacher: string };
        Returns: undefined;
      };
      admin_create_school: {
        Args: { p_country?: string; p_is_demo?: boolean; p_name: string };
        Returns: string;
      };
      admin_grant_role: {
        Args: { p_role: string; p_school?: string; p_user: string };
        Returns: string;
      };
      admin_revoke_role: {
        Args: { p_user_role_id: string };
        Returns: undefined;
      };
      check_class_code: {
        Args: { p_client_key: string; p_code: string };
        Returns: Json;
      };
      consume_student_access_code: {
        Args: { p_client_key: string; p_code: string };
        Returns: Json;
      };
      create_class: {
        Args: {
          p_grade_label?: string;
          p_name: string;
          p_school: string;
          p_school_year?: string;
        };
        Returns: string;
      };
      create_class_join_code: {
        Args: { p_class: string; p_max_uses?: number; p_valid_hours?: number };
        Returns: {
          code: string;
          code_id: string;
          expires_at: string;
        }[];
      };
      create_invitation: {
        Args: {
          p_email?: string;
          p_max_uses?: number;
          p_role: string;
          p_school?: string;
          p_valid_days?: number;
        };
        Returns: {
          code: string;
          code_id: string;
          expires_at: string;
        }[];
      };
      create_parent_link_code: {
        Args: { p_student: string; p_valid_days?: number };
        Returns: {
          code: string;
          code_id: string;
          expires_at: string;
        }[];
      };
      create_student_access_code: {
        Args: { p_student: string; p_valid_hours?: number };
        Returns: {
          code: string;
          code_id: string;
          expires_at: string;
        }[];
      };
      decide_join_request: {
        Args: { p_approve: boolean; p_membership: string };
        Returns: string;
      };
      list_class_join_codes: {
        Args: { p_class: string };
        Returns: {
          code_id: string;
          created_at: string;
          expires_at: string;
          max_uses: number;
          revoked_at: string;
          use_count: number;
        }[];
      };
      my_permissions: { Args: { p_school?: string }; Returns: string[] };
      my_roles: {
        Args: Record<PropertyKey, never>;
        Returns: {
          role_key: string;
          school_id: string;
        }[];
      };
      rate_limit_hit: {
        Args: {
          p_bucket: string;
          p_max: number;
          p_subject: string;
          p_window_seconds: number;
        };
        Returns: boolean;
      };
      redeem_invitation: { Args: { p_code: string }; Returns: Json };
      redeem_parent_link_code: { Args: { p_code: string }; Returns: Json };
      register_student_join: {
        Args: { p_code_id: string; p_student: string };
        Returns: Json;
      };
      remove_student_from_class: {
        Args: { p_membership: string };
        Returns: undefined;
      };
      revoke_access_code: { Args: { p_code_id: string }; Returns: undefined };
      revoke_parent_link: { Args: { p_link: string }; Returns: undefined };
    };
    Enums: {
      [_ in never]: never;
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
};

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">;

type DefaultSchema = DatabaseWithoutInternals[Extract<
  keyof Database,
  "public"
>];

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R;
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R;
      }
      ? R
      : never
    : never;

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    keyof DefaultSchema["Tables"] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I;
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I;
      }
      ? I
      : never
    : never;

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    keyof DefaultSchema["Tables"] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U;
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U;
      }
      ? U
      : never
    : never;

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    keyof DefaultSchema["Enums"] | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never;

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never;

export const Constants = {
  public: {
    Enums: {},
  },
} as const;
