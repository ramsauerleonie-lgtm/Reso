// Automatisch erzeugt mit `npm run db:types` – nicht von Hand bearbeiten.

export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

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
      badges: {
        Row: {
          key: string;
          metric: string;
          sort_order: number;
          threshold: number;
        };
        ComputedFields: never;
        Insert: {
          key: string;
          metric: string;
          sort_order?: number;
          threshold: number;
        };
        Update: {
          key?: string;
          metric?: string;
          sort_order?: number;
          threshold?: number;
        };
        Relationships: [];
      };
      bookmarks: {
        Row: {
          created_at: string;
          target_id: string;
          target_type: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          target_id: string;
          target_type: string;
          user_id: string;
        };
        Update: {
          created_at?: string;
          target_id?: string;
          target_type?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "bookmarks_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      checkins: {
        Row: {
          calm: number | null;
          confidence: number | null;
          connection: number | null;
          created_at: string;
          energy: number | null;
          id: string;
          note_enc: string | null;
          reflection_enc: string | null;
          topics: string[];
          updated_at: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          calm?: number | null;
          confidence?: number | null;
          connection?: number | null;
          created_at?: string;
          energy?: number | null;
          id?: string;
          note_enc?: string | null;
          reflection_enc?: string | null;
          topics?: string[];
          updated_at?: string;
          user_id?: string;
        };
        Update: {
          calm?: number | null;
          confidence?: number | null;
          connection?: number | null;
          created_at?: string;
          energy?: number | null;
          id?: string;
          note_enc?: string | null;
          reflection_enc?: string | null;
          topics?: string[];
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "checkins_user_id_fkey";
            columns: ["user_id"];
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
          ends_on: string | null;
          grade_label: string | null;
          id: string;
          name: string;
          school_id: string;
          school_year: string | null;
          starts_on: string | null;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          archived_at?: string | null;
          created_at?: string;
          created_by?: string | null;
          ends_on?: string | null;
          grade_label?: string | null;
          id?: string;
          name: string;
          school_id: string;
          school_year?: string | null;
          starts_on?: string | null;
          updated_at?: string;
        };
        Update: {
          archived_at?: string | null;
          created_at?: string;
          created_by?: string | null;
          ends_on?: string | null;
          grade_label?: string | null;
          id?: string;
          name?: string;
          school_id?: string;
          school_year?: string | null;
          starts_on?: string | null;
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
      content_translations: {
        Row: {
          body: string | null;
          content_id: string;
          learning_goals: string[];
          locale: string;
          title: string;
        };
        ComputedFields: never;
        Insert: {
          body?: string | null;
          content_id: string;
          learning_goals?: string[];
          locale: string;
          title: string;
        };
        Update: {
          body?: string | null;
          content_id?: string;
          learning_goals?: string[];
          locale?: string;
          title?: string;
        };
        Relationships: [
          {
            foreignKeyName: "content_translations_content_id_fkey";
            columns: ["content_id"];
            isOneToOne: false;
            referencedRelation: "module_contents";
            referencedColumns: ["id"];
          },
        ];
      };
      entry_access_log: {
        Row: {
          id: number;
          share_id: string;
          viewed_at: string;
          viewer_id: string | null;
        };
        ComputedFields: never;
        Insert: {
          id?: never;
          share_id: string;
          viewed_at?: string;
          viewer_id?: string | null;
        };
        Update: {
          id?: never;
          share_id?: string;
          viewed_at?: string;
          viewer_id?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "entry_access_log_share_id_fkey";
            columns: ["share_id"];
            isOneToOne: false;
            referencedRelation: "entry_shares";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "entry_access_log_viewer_id_fkey";
            columns: ["viewer_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      entry_shares: {
        Row: {
          checkin_id: string | null;
          class_id: string;
          created_at: string;
          id: string;
          journal_id: string | null;
          owner_id: string;
          revoked_at: string | null;
          teacher_id: string;
        };
        ComputedFields: never;
        Insert: {
          checkin_id?: string | null;
          class_id: string;
          created_at?: string;
          id?: string;
          journal_id?: string | null;
          owner_id: string;
          revoked_at?: string | null;
          teacher_id: string;
        };
        Update: {
          checkin_id?: string | null;
          class_id?: string;
          created_at?: string;
          id?: string;
          journal_id?: string | null;
          owner_id?: string;
          revoked_at?: string | null;
          teacher_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "entry_shares_checkin_id_fkey";
            columns: ["checkin_id"];
            isOneToOne: false;
            referencedRelation: "checkins";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "entry_shares_class_id_fkey";
            columns: ["class_id"];
            isOneToOne: false;
            referencedRelation: "classes";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "entry_shares_journal_id_fkey";
            columns: ["journal_id"];
            isOneToOne: false;
            referencedRelation: "journal_entries";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "entry_shares_owner_id_fkey";
            columns: ["owner_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "entry_shares_teacher_id_fkey";
            columns: ["teacher_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      exercise_responses: {
        Row: {
          answer: NonNullable<Json>;
          created_at: string;
          exercise_id: string;
          updated_at: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          answer: NonNullable<Json>;
          created_at?: string;
          exercise_id: string;
          updated_at?: string;
          user_id: string;
        };
        Update: {
          answer?: NonNullable<Json>;
          created_at?: string;
          exercise_id?: string;
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "exercise_responses_exercise_id_fkey";
            columns: ["exercise_id"];
            isOneToOne: false;
            referencedRelation: "exercises";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "exercise_responses_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      exercise_translations: {
        Row: {
          definition: NonNullable<Json>;
          exercise_id: string;
          locale: string;
        };
        ComputedFields: never;
        Insert: {
          definition: NonNullable<Json>;
          exercise_id: string;
          locale: string;
        };
        Update: {
          definition?: NonNullable<Json>;
          exercise_id?: string;
          locale?: string;
        };
        Relationships: [
          {
            foreignKeyName: "exercise_translations_exercise_id_fkey";
            columns: ["exercise_id"];
            isOneToOne: false;
            referencedRelation: "exercises";
            referencedColumns: ["id"];
          },
        ];
      };
      exercises: {
        Row: {
          content_id: string;
          created_at: string;
          id: string;
          position: number;
          type: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          content_id: string;
          created_at?: string;
          id?: string;
          position: number;
          type: string;
          updated_at?: string;
        };
        Update: {
          content_id?: string;
          created_at?: string;
          id?: string;
          position?: number;
          type?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "exercises_content_id_fkey";
            columns: ["content_id"];
            isOneToOne: false;
            referencedRelation: "module_contents";
            referencedColumns: ["id"];
          },
        ];
      };
      goal_events: {
        Row: {
          goal_id: string | null;
          id: number;
          occurred_at: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          goal_id?: string | null;
          id?: never;
          occurred_at?: string;
          user_id: string;
        };
        Update: {
          goal_id?: string | null;
          id?: never;
          occurred_at?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "goal_events_goal_id_fkey";
            columns: ["goal_id"];
            isOneToOne: false;
            referencedRelation: "personal_goals";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "goal_events_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      goal_steps: {
        Row: {
          created_at: string;
          done_at: string | null;
          goal_id: string;
          id: string;
          label: string;
          position: number;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          done_at?: string | null;
          goal_id: string;
          id?: string;
          label: string;
          position?: number;
          user_id?: string;
        };
        Update: {
          created_at?: string;
          done_at?: string | null;
          goal_id?: string;
          id?: string;
          label?: string;
          position?: number;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "goal_steps_goal_id_fkey";
            columns: ["goal_id"];
            isOneToOne: false;
            referencedRelation: "personal_goals";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "goal_steps_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      journal_entries: {
        Row: {
          body_enc: string;
          created_at: string;
          id: string;
          kind: string;
          title_enc: string | null;
          updated_at: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          body_enc: string;
          created_at?: string;
          id?: string;
          kind?: string;
          title_enc?: string | null;
          updated_at?: string;
          user_id?: string;
        };
        Update: {
          body_enc?: string;
          created_at?: string;
          id?: string;
          kind?: string;
          title_enc?: string | null;
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "journal_entries_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      learning_events: {
        Row: {
          content_id: string;
          id: number;
          kind: string;
          occurred_at: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          content_id: string;
          id?: never;
          kind: string;
          occurred_at?: string;
          user_id: string;
        };
        Update: {
          content_id?: string;
          id?: never;
          kind?: string;
          occurred_at?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "learning_events_content_id_fkey";
            columns: ["content_id"];
            isOneToOne: false;
            referencedRelation: "module_contents";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "learning_events_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      license_class_assignments: {
        Row: {
          class_id: string;
          disabled_at: string | null;
          disabled_by: string | null;
          enabled_at: string;
          enabled_by: string | null;
          first_enabled_at: string;
          id: string;
          license_id: string;
        };
        ComputedFields: never;
        Insert: {
          class_id: string;
          disabled_at?: string | null;
          disabled_by?: string | null;
          enabled_at?: string;
          enabled_by?: string | null;
          first_enabled_at?: string;
          id?: string;
          license_id: string;
        };
        Update: {
          class_id?: string;
          disabled_at?: string | null;
          disabled_by?: string | null;
          enabled_at?: string;
          enabled_by?: string | null;
          first_enabled_at?: string;
          id?: string;
          license_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "license_class_assignments_class_id_fkey";
            columns: ["class_id"];
            isOneToOne: false;
            referencedRelation: "classes";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "license_class_assignments_disabled_by_fkey";
            columns: ["disabled_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "license_class_assignments_enabled_by_fkey";
            columns: ["enabled_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "license_class_assignments_license_id_fkey";
            columns: ["license_id"];
            isOneToOne: false;
            referencedRelation: "license_overview";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "license_class_assignments_license_id_fkey";
            columns: ["license_id"];
            isOneToOne: false;
            referencedRelation: "licenses";
            referencedColumns: ["id"];
          },
        ];
      };
      licenses: {
        Row: {
          activated_at: string | null;
          activated_by: string | null;
          created_at: string;
          created_by: string | null;
          duration_months: number;
          ends_at: string;
          id: string;
          is_demo: boolean;
          last_renewed_at: string | null;
          max_seats: number | null;
          notes: string | null;
          product_id: string;
          purchase_reference: string | null;
          renewal_count: number;
          school_id: string | null;
          source: string;
          starts_at: string;
          status: string;
          updated_at: string;
          user_id: string | null;
        };
        ComputedFields: never;
        Insert: {
          activated_at?: string | null;
          activated_by?: string | null;
          created_at?: string;
          created_by?: string | null;
          duration_months?: number;
          ends_at: string;
          id?: string;
          is_demo?: boolean;
          last_renewed_at?: string | null;
          max_seats?: number | null;
          notes?: string | null;
          product_id: string;
          purchase_reference?: string | null;
          renewal_count?: number;
          school_id?: string | null;
          source?: string;
          starts_at?: string;
          status?: string;
          updated_at?: string;
          user_id?: string | null;
        };
        Update: {
          activated_at?: string | null;
          activated_by?: string | null;
          created_at?: string;
          created_by?: string | null;
          duration_months?: number;
          ends_at?: string;
          id?: string;
          is_demo?: boolean;
          last_renewed_at?: string | null;
          max_seats?: number | null;
          notes?: string | null;
          product_id?: string;
          purchase_reference?: string | null;
          renewal_count?: number;
          school_id?: string | null;
          source?: string;
          starts_at?: string;
          status?: string;
          updated_at?: string;
          user_id?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "licenses_activated_by_fkey";
            columns: ["activated_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "licenses_created_by_fkey";
            columns: ["created_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "licenses_product_id_fkey";
            columns: ["product_id"];
            isOneToOne: false;
            referencedRelation: "products";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "licenses_school_id_fkey";
            columns: ["school_id"];
            isOneToOne: false;
            referencedRelation: "schools";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "licenses_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      media_assets: {
        Row: {
          created_at: string;
          created_by: string | null;
          duration_seconds: number | null;
          id: string;
          kind: string;
          locale: string | null;
          mime_type: string;
          size_bytes: number | null;
          storage_path: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          created_by?: string | null;
          duration_seconds?: number | null;
          id?: string;
          kind: string;
          locale?: string | null;
          mime_type: string;
          size_bytes?: number | null;
          storage_path: string;
        };
        Update: {
          created_at?: string;
          created_by?: string | null;
          duration_seconds?: number | null;
          id?: string;
          kind?: string;
          locale?: string | null;
          mime_type?: string;
          size_bytes?: number | null;
          storage_path?: string;
        };
        Relationships: [
          {
            foreignKeyName: "media_assets_created_by_fkey";
            columns: ["created_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      module_contents: {
        Row: {
          audience: string;
          captions_asset_id: string | null;
          created_at: string;
          duration_seconds: number | null;
          id: string;
          is_required: boolean;
          kind: string;
          media_asset_id: string | null;
          module_id: string;
          position: number;
          status: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          audience?: string;
          captions_asset_id?: string | null;
          created_at?: string;
          duration_seconds?: number | null;
          id?: string;
          is_required?: boolean;
          kind: string;
          media_asset_id?: string | null;
          module_id: string;
          position: number;
          status?: string;
          updated_at?: string;
        };
        Update: {
          audience?: string;
          captions_asset_id?: string | null;
          created_at?: string;
          duration_seconds?: number | null;
          id?: string;
          is_required?: boolean;
          kind?: string;
          media_asset_id?: string | null;
          module_id?: string;
          position?: number;
          status?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "module_contents_captions_asset_id_fkey";
            columns: ["captions_asset_id"];
            isOneToOne: false;
            referencedRelation: "media_assets";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "module_contents_media_asset_id_fkey";
            columns: ["media_asset_id"];
            isOneToOne: false;
            referencedRelation: "media_assets";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "module_contents_module_id_fkey";
            columns: ["module_id"];
            isOneToOne: false;
            referencedRelation: "modules";
            referencedColumns: ["id"];
          },
        ];
      };
      module_notes: {
        Row: {
          body: string;
          module_id: string;
          updated_at: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          body: string;
          module_id: string;
          updated_at?: string;
          user_id: string;
        };
        Update: {
          body?: string;
          module_id?: string;
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "module_notes_module_id_fkey";
            columns: ["module_id"];
            isOneToOne: false;
            referencedRelation: "modules";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "module_notes_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      module_translations: {
        Row: {
          description: string | null;
          intro: string | null;
          learning_goals: string[];
          locale: string;
          module_id: string;
          reflection_questions: string[];
          title: string;
        };
        ComputedFields: never;
        Insert: {
          description?: string | null;
          intro?: string | null;
          learning_goals?: string[];
          locale: string;
          module_id: string;
          reflection_questions?: string[];
          title: string;
        };
        Update: {
          description?: string | null;
          intro?: string | null;
          learning_goals?: string[];
          locale?: string;
          module_id?: string;
          reflection_questions?: string[];
          title?: string;
        };
        Relationships: [
          {
            foreignKeyName: "module_translations_module_id_fkey";
            columns: ["module_id"];
            isOneToOne: false;
            referencedRelation: "modules";
            referencedColumns: ["id"];
          },
        ];
      };
      module_unlocks: {
        Row: {
          available_from: string;
          class_id: string | null;
          created_at: string;
          created_by: string | null;
          id: string;
          module_id: string;
          user_id: string | null;
        };
        ComputedFields: never;
        Insert: {
          available_from: string;
          class_id?: string | null;
          created_at?: string;
          created_by?: string | null;
          id?: string;
          module_id: string;
          user_id?: string | null;
        };
        Update: {
          available_from?: string;
          class_id?: string | null;
          created_at?: string;
          created_by?: string | null;
          id?: string;
          module_id?: string;
          user_id?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "module_unlocks_class_id_fkey";
            columns: ["class_id"];
            isOneToOne: false;
            referencedRelation: "classes";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "module_unlocks_created_by_fkey";
            columns: ["created_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "module_unlocks_module_id_fkey";
            columns: ["module_id"];
            isOneToOne: false;
            referencedRelation: "modules";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "module_unlocks_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      modules: {
        Row: {
          created_at: string;
          id: string;
          is_placeholder: boolean;
          position: number;
          program_id: string;
          status: string;
          unlock_after_days: number | null;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          id?: string;
          is_placeholder?: boolean;
          position: number;
          program_id: string;
          status?: string;
          unlock_after_days?: number | null;
          updated_at?: string;
        };
        Update: {
          created_at?: string;
          id?: string;
          is_placeholder?: boolean;
          position?: number;
          program_id?: string;
          status?: string;
          unlock_after_days?: number | null;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "modules_program_id_fkey";
            columns: ["program_id"];
            isOneToOne: false;
            referencedRelation: "programs";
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
      personal_goals: {
        Row: {
          achieved_at: string | null;
          created_at: string;
          id: string;
          note: string | null;
          status: string;
          target_date: string | null;
          title: string;
          updated_at: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          achieved_at?: string | null;
          created_at?: string;
          id?: string;
          note?: string | null;
          status?: string;
          target_date?: string | null;
          title: string;
          updated_at?: string;
          user_id?: string;
        };
        Update: {
          achieved_at?: string | null;
          created_at?: string;
          id?: string;
          note?: string | null;
          status?: string;
          target_date?: string | null;
          title?: string;
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "personal_goals_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      personal_traits: {
        Row: {
          created_at: string;
          id: string;
          kind: string;
          label: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          id?: string;
          kind: string;
          label: string;
          user_id?: string;
        };
        Update: {
          created_at?: string;
          id?: string;
          kind?: string;
          label?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "personal_traits_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      products: {
        Row: {
          ablefy_product_ref: string | null;
          audience: string;
          created_at: string;
          default_duration_months: number;
          description: NonNullable<Json>;
          id: string;
          is_published: boolean;
          key: string;
          sort_order: number;
          title: NonNullable<Json>;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          ablefy_product_ref?: string | null;
          audience?: string;
          created_at?: string;
          default_duration_months?: number;
          description?: NonNullable<Json>;
          id?: string;
          is_published?: boolean;
          key: string;
          sort_order?: number;
          title: NonNullable<Json>;
          updated_at?: string;
        };
        Update: {
          ablefy_product_ref?: string | null;
          audience?: string;
          created_at?: string;
          default_duration_months?: number;
          description?: NonNullable<Json>;
          id?: string;
          is_published?: boolean;
          key?: string;
          sort_order?: number;
          title?: NonNullable<Json>;
          updated_at?: string;
        };
        Relationships: [];
      };
      profiles: {
        Row: {
          access_disabled_at: string | null;
          account_kind: string;
          created_at: string;
          created_by: string | null;
          display_name: string | null;
          id: string;
          is_demo: boolean;
          locale: string;
          onboarding_completed_at: string | null;
          pin_set_at: string | null;
          updated_at: string;
          username: string | null;
        };
        ComputedFields: never;
        Insert: {
          access_disabled_at?: string | null;
          account_kind?: string;
          created_at?: string;
          created_by?: string | null;
          display_name?: string | null;
          id: string;
          is_demo?: boolean;
          locale?: string;
          onboarding_completed_at?: string | null;
          pin_set_at?: string | null;
          updated_at?: string;
          username?: string | null;
        };
        Update: {
          access_disabled_at?: string | null;
          account_kind?: string;
          created_at?: string;
          created_by?: string | null;
          display_name?: string | null;
          id?: string;
          is_demo?: boolean;
          locale?: string;
          onboarding_completed_at?: string | null;
          pin_set_at?: string | null;
          updated_at?: string;
          username?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "profiles_created_by_fkey";
            columns: ["created_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      program_translations: {
        Row: {
          audience_label: string | null;
          description: string | null;
          locale: string;
          program_id: string;
          title: string;
        };
        ComputedFields: never;
        Insert: {
          audience_label?: string | null;
          description?: string | null;
          locale: string;
          program_id: string;
          title: string;
        };
        Update: {
          audience_label?: string | null;
          description?: string | null;
          locale?: string;
          program_id?: string;
          title?: string;
        };
        Relationships: [
          {
            foreignKeyName: "program_translations_program_id_fkey";
            columns: ["program_id"];
            isOneToOne: false;
            referencedRelation: "programs";
            referencedColumns: ["id"];
          },
        ];
      };
      programs: {
        Row: {
          audience: string;
          content_locale: string;
          created_at: string;
          id: string;
          product_id: string;
          scene: string;
          slug: string;
          sort_order: number;
          status: string;
          unlock_mode: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          audience: string;
          content_locale?: string;
          created_at?: string;
          id?: string;
          product_id: string;
          scene: string;
          slug: string;
          sort_order?: number;
          status?: string;
          unlock_mode?: string;
          updated_at?: string;
        };
        Update: {
          audience?: string;
          content_locale?: string;
          created_at?: string;
          id?: string;
          product_id?: string;
          scene?: string;
          slug?: string;
          sort_order?: number;
          status?: string;
          unlock_mode?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "programs_product_id_fkey";
            columns: ["product_id"];
            isOneToOne: true;
            referencedRelation: "products";
            referencedColumns: ["id"];
          },
        ];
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
          city: string | null;
          contact_email: string | null;
          contact_name: string | null;
          country: string | null;
          created_at: string;
          created_by: string | null;
          id: string;
          is_demo: boolean;
          name: string;
          school_type: string | null;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          archived_at?: string | null;
          city?: string | null;
          contact_email?: string | null;
          contact_name?: string | null;
          country?: string | null;
          created_at?: string;
          created_by?: string | null;
          id?: string;
          is_demo?: boolean;
          name: string;
          school_type?: string | null;
          updated_at?: string;
        };
        Update: {
          archived_at?: string | null;
          city?: string | null;
          contact_email?: string | null;
          contact_name?: string | null;
          country?: string | null;
          created_at?: string;
          created_by?: string | null;
          id?: string;
          is_demo?: boolean;
          name?: string;
          school_type?: string | null;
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
      student_imports: {
        Row: {
          class_id: string;
          created_at: string;
          created_by: string | null;
          created_count: number;
          details: NonNullable<Json>;
          error_count: number;
          id: string;
          skipped_count: number;
          source: string;
          total_rows: number;
        };
        ComputedFields: never;
        Insert: {
          class_id: string;
          created_at?: string;
          created_by?: string | null;
          created_count: number;
          details?: NonNullable<Json>;
          error_count: number;
          id?: string;
          skipped_count: number;
          source: string;
          total_rows: number;
        };
        Update: {
          class_id?: string;
          created_at?: string;
          created_by?: string | null;
          created_count?: number;
          details?: NonNullable<Json>;
          error_count?: number;
          id?: string;
          skipped_count?: number;
          source?: string;
          total_rows?: number;
        };
        Relationships: [
          {
            foreignKeyName: "student_imports_class_id_fkey";
            columns: ["class_id"];
            isOneToOne: false;
            referencedRelation: "classes";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "student_imports_created_by_fkey";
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
      user_progress: {
        Row: {
          completed_at: string | null;
          content_id: string;
          position_seconds: number;
          started_at: string;
          status: string;
          updated_at: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          completed_at?: string | null;
          content_id: string;
          position_seconds?: number;
          started_at?: string;
          status: string;
          updated_at?: string;
          user_id: string;
        };
        Update: {
          completed_at?: string | null;
          content_id?: string;
          position_seconds?: number;
          started_at?: string;
          status?: string;
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "user_progress_content_id_fkey";
            columns: ["content_id"];
            isOneToOne: false;
            referencedRelation: "module_contents";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "user_progress_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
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
      license_overview: {
        Row: {
          activated_at: string | null;
          created_at: string;
          duration_months: number;
          ends_at: string;
          id: string;
          is_demo: boolean;
          last_renewed_at: string | null;
          max_seats: number | null;
          notes: string | null;
          product_id: string;
          product_key: string;
          product_title: NonNullable<Json>;
          purchase_reference: string | null;
          renewal_count: number;
          school_id: string | null;
          seats_used: number | null;
          source: string;
          starts_at: string;
          state: string | null;
          status: string;
          user_id: string | null;
        };
        ComputedFields: never;
        Relationships: [
          {
            foreignKeyName: "licenses_product_id_fkey";
            columns: ["product_id"];
            isOneToOne: false;
            referencedRelation: "products";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "licenses_school_id_fkey";
            columns: ["school_id"];
            isOneToOne: false;
            referencedRelation: "schools";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "licenses_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
    };
    Functions: {
      add_class_teacher: { Args: { p_class: string; p_teacher: string }; Returns: undefined };
      admin_create_license: {
        Args: {
          p_duration_months?: number;
          p_max_seats?: number;
          p_notes?: string;
          p_product: string;
          p_purchase_reference?: string;
          p_school?: string;
          p_starts_at?: string;
          p_user?: string;
        };
        Returns: string;
      };
      admin_create_license_codes: {
        Args: {
          p_count?: number;
          p_duration_months?: number;
          p_is_demo?: boolean;
          p_max_seats?: number;
          p_product: string;
          p_purchase_reference?: string;
          p_valid_days?: number;
        };
        Returns: {
          code: string;
          expires_at: string;
          license_id: string;
        }[];
      };
      admin_create_school: {
        Args: {
          p_city?: string;
          p_contact_email?: string;
          p_contact_name?: string;
          p_country?: string;
          p_is_demo?: boolean;
          p_name: string;
          p_school_type?: string;
        };
        Returns: string;
      };
      admin_find_user: {
        Args: { p_email: string };
        Returns: {
          account_kind: string;
          display_name: string;
          id: string;
          is_demo: boolean;
        }[];
      };
      admin_grant_role: { Args: { p_role: string; p_school?: string; p_user: string }; Returns: string };
      admin_renew_license: { Args: { p_license: string; p_months?: number }; Returns: string };
      admin_revoke_role: { Args: { p_user_role_id: string }; Returns: undefined };
      admin_set_module_unlock: {
        Args: { p_available_from: string; p_class: string; p_module: string; p_user: string };
        Returns: undefined;
      };
      admin_set_program_unlock_mode: { Args: { p_mode: string; p_program: string }; Returns: undefined };
      admin_update_license: {
        Args: { p_ends_at: string; p_license: string; p_max_seats: number; p_notes: string; p_status: string };
        Returns: undefined;
      };
      can_add_students: { Args: { p_class: string }; Returns: Json };
      check_class_code: { Args: { p_client_key: string; p_code: string }; Returns: Json };
      class_learning_overview: {
        Args: { p_class: string };
        Returns: {
          last_activity_on: string;
          modules_completed: number;
          modules_total: number;
          program_id: string;
          student_id: string;
        }[];
      };
      collect_license_reminders: {
        Args: Record<PropertyKey, never>;
        Returns: {
          ends_at: string;
          license_id: string;
          product_key: string;
          school_id: string;
          threshold_days: number;
          user_id: string;
        }[];
      };
      consume_student_access_code: { Args: { p_client_key: string; p_code: string }; Returns: Json };
      content_media: {
        Args: { p_content: string; p_variant?: string };
        Returns: {
          mime_type: string;
          storage_path: string;
        }[];
      };
      create_class: {
        Args: {
          p_ends_on?: string;
          p_grade_label?: string;
          p_name: string;
          p_school: string;
          p_school_year?: string;
          p_starts_on?: string;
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
        Args: { p_email?: string; p_max_uses?: number; p_role: string; p_school?: string; p_valid_days?: number };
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
      create_student_access_codes: {
        Args: { p_class: string; p_students: string[]; p_valid_hours?: number };
        Returns: {
          code: string;
          expires_at: string;
          student_id: string;
        }[];
      };
      decide_join_request: { Args: { p_approve: boolean; p_membership: string }; Returns: string };
      delete_class: { Args: { p_class: string; p_confirm_name: string }; Returns: undefined };
      enroll_created_student: { Args: { p_class: string; p_student: string }; Returns: string };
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
      list_class_products: {
        Args: { p_class: string };
        Returns: {
          enabled: boolean;
          enabled_at: string;
          ends_at: string;
          holder: string;
          license_id: string;
          max_seats: number;
          product_id: string;
          product_key: string;
          product_title: Json;
          seats_used: number;
          starts_at: string;
          state: string;
        }[];
      };
      list_students: {
        Args: { p_class?: string };
        Returns: {
          access_state: string;
          class_id: string;
          class_name: string;
          code_expires_at: string;
          display_name: string;
          joined_at: string;
          membership_id: string;
          student_id: string;
          username: string;
        }[];
      };
      log_student_import: {
        Args: {
          p_class: string;
          p_created: number;
          p_details?: Json;
          p_errors: number;
          p_skipped: number;
          p_source: string;
          p_total: number;
        };
        Returns: string;
      };
      move_student: { Args: { p_membership: string; p_target_class: string }; Returns: string };
      my_achievements: { Args: Record<PropertyKey, never>; Returns: Json };
      my_learning_stats: { Args: { p_tz?: string }; Returns: Json };
      my_permissions: { Args: { p_school?: string }; Returns: string[] };
      my_privacy_overview: { Args: Record<PropertyKey, never>; Returns: Json };
      my_programs: {
        Args: Record<PropertyKey, never>;
        Returns: {
          access_since: string;
          class_name: string;
          modules_completed: number;
          modules_total: number;
          program_id: string;
        }[];
      };
      my_roles: {
        Args: Record<PropertyKey, never>;
        Returns: {
          role_key: string;
          school_id: string;
        }[];
      };
      my_share_targets: {
        Args: Record<PropertyKey, never>;
        Returns: {
          class_id: string;
          class_name: string;
          teacher_id: string;
          teacher_name: string;
        }[];
      };
      open_shared_entry: {
        Args: { p_share: string };
        Returns: {
          body_enc: string;
          calm: number;
          class_name: string;
          confidence: number;
          connection: number;
          created_at: string;
          energy: number;
          entry_type: string;
          kind: string;
          note_enc: string;
          owner_id: string;
          owner_name: string;
          reflection_enc: string;
          share_id: string;
          shared_at: string;
          title_enc: string;
          topics: string[];
          updated_at: string;
        }[];
      };
      program_modules: {
        Args: { p_program: string };
        Returns: {
          available_from: string;
          has_audio: boolean;
          has_video: boolean;
          has_workbook: boolean;
          is_placeholder: boolean;
          module_id: string;
          position: number;
          required_done: number;
          required_total: number;
          state: string;
        }[];
      };
      rate_limit_hit: {
        Args: { p_bucket: string; p_max: number; p_subject: string; p_window_seconds: number };
        Returns: boolean;
      };
      record_progress: {
        Args: { p_completed?: boolean; p_content: string; p_position_seconds?: number };
        Returns: Json;
      };
      redeem_invitation: { Args: { p_code: string }; Returns: Json };
      redeem_license_code: { Args: { p_code: string }; Returns: Json };
      redeem_parent_link_code: { Args: { p_code: string }; Returns: Json };
      register_student_join: { Args: { p_code_id: string; p_student: string }; Returns: Json };
      remove_student_from_class: { Args: { p_membership: string }; Returns: undefined };
      reset_progress: { Args: { p_content: string }; Returns: undefined };
      revoke_access_code: { Args: { p_code_id: string }; Returns: undefined };
      revoke_parent_link: { Args: { p_link: string }; Returns: undefined };
      revoke_share: { Args: { p_share: string }; Returns: undefined };
      save_exercise_response: { Args: { p_answer: Json; p_exercise: string }; Returns: string };
      set_class_archived: { Args: { p_archived: boolean; p_class: string }; Returns: undefined };
      set_class_product: { Args: { p_class: string; p_enabled: boolean; p_license: string }; Returns: undefined };
      set_student_access: { Args: { p_enabled: boolean; p_student: string }; Returns: undefined };
      share_entry: { Args: { p_entry: string; p_teacher: string; p_type: string }; Returns: string };
      shared_with_me: {
        Args: Record<PropertyKey, never>;
        Returns: {
          class_name: string;
          entry_type: string;
          entry_updated_at: string;
          last_viewed_at: string;
          owner_name: string;
          share_id: string;
          shared_at: string;
        }[];
      };
      transfer_class: { Args: { p_class: string; p_name: string; p_school_year: string }; Returns: string };
      update_class: {
        Args: {
          p_class: string;
          p_ends_on: string;
          p_grade_label: string;
          p_name: string;
          p_school_year: string;
          p_starts_on: string;
        };
        Returns: undefined;
      };
      update_school: {
        Args: {
          p_archived: boolean;
          p_city: string;
          p_contact_email: string;
          p_contact_name: string;
          p_country: string;
          p_name: string;
          p_school: string;
          p_school_type: string;
        };
        Returns: undefined;
      };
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

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">];

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    keyof (DefaultSchema["Tables"] & DefaultSchema["Views"]) | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R;
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R;
      }
      ? R
      : never
    : never;

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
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
  DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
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
  DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"] | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never;

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    keyof DefaultSchema["CompositeTypes"] | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never;

export const Constants = {
  public: {
    Enums: {},
  },
} as const;
