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
      community_categories: {
        Row: {
          active: boolean;
          created_at: string;
          key: string;
          label_de: string;
          label_en: string;
          sort_order: number;
        };
        ComputedFields: never;
        Insert: {
          active?: boolean;
          created_at?: string;
          key: string;
          label_de: string;
          label_en: string;
          sort_order?: number;
        };
        Update: {
          active?: boolean;
          created_at?: string;
          key?: string;
          label_de?: string;
          label_en?: string;
          sort_order?: number;
        };
        Relationships: [];
      };
      community_comments: {
        Row: {
          author_id: string;
          body: string;
          created_at: string;
          edited_at: string | null;
          id: string;
          is_anonymous: boolean;
          moderated_at: string | null;
          moderated_by: string | null;
          post_id: string;
          status: string;
        };
        ComputedFields: never;
        Insert: {
          author_id: string;
          body: string;
          created_at?: string;
          edited_at?: string | null;
          id?: string;
          is_anonymous?: boolean;
          moderated_at?: string | null;
          moderated_by?: string | null;
          post_id: string;
          status?: string;
        };
        Update: {
          author_id?: string;
          body?: string;
          created_at?: string;
          edited_at?: string | null;
          id?: string;
          is_anonymous?: boolean;
          moderated_at?: string | null;
          moderated_by?: string | null;
          post_id?: string;
          status?: string;
        };
        Relationships: [
          {
            foreignKeyName: "community_comments_author_id_fkey";
            columns: ["author_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "community_comments_moderated_by_fkey";
            columns: ["moderated_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "community_comments_post_id_fkey";
            columns: ["post_id"];
            isOneToOne: false;
            referencedRelation: "community_posts";
            referencedColumns: ["id"];
          },
        ];
      };
      community_consents: {
        Row: {
          accepted_at: string;
          rules_version: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          accepted_at?: string;
          rules_version: string;
          user_id: string;
        };
        Update: {
          accepted_at?: string;
          rules_version?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "community_consents_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: true;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      community_group_members: {
        Row: {
          added_by: string | null;
          created_at: string;
          group_id: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          added_by?: string | null;
          created_at?: string;
          group_id: string;
          user_id: string;
        };
        Update: {
          added_by?: string | null;
          created_at?: string;
          group_id?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "community_group_members_added_by_fkey";
            columns: ["added_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "community_group_members_group_id_fkey";
            columns: ["group_id"];
            isOneToOne: false;
            referencedRelation: "community_groups";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "community_group_members_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      community_groups: {
        Row: {
          allow_anonymous: boolean;
          archived_at: string | null;
          class_id: string | null;
          created_at: string;
          created_by: string | null;
          description: string | null;
          id: string;
          is_demo: boolean;
          kind: string;
          moderation_mode: string;
          posting_enabled: boolean;
          program_id: string | null;
          school_id: string | null;
          title: string | null;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          allow_anonymous?: boolean;
          archived_at?: string | null;
          class_id?: string | null;
          created_at?: string;
          created_by?: string | null;
          description?: string | null;
          id?: string;
          is_demo?: boolean;
          kind: string;
          moderation_mode?: string;
          posting_enabled?: boolean;
          program_id?: string | null;
          school_id?: string | null;
          title?: string | null;
          updated_at?: string;
        };
        Update: {
          allow_anonymous?: boolean;
          archived_at?: string | null;
          class_id?: string | null;
          created_at?: string;
          created_by?: string | null;
          description?: string | null;
          id?: string;
          is_demo?: boolean;
          kind?: string;
          moderation_mode?: string;
          posting_enabled?: boolean;
          program_id?: string | null;
          school_id?: string | null;
          title?: string | null;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "community_groups_class_id_fkey";
            columns: ["class_id"];
            isOneToOne: true;
            referencedRelation: "classes";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "community_groups_created_by_fkey";
            columns: ["created_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "community_groups_program_id_fkey";
            columns: ["program_id"];
            isOneToOne: false;
            referencedRelation: "programs";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "community_groups_school_id_fkey";
            columns: ["school_id"];
            isOneToOne: false;
            referencedRelation: "schools";
            referencedColumns: ["id"];
          },
        ];
      };
      community_notices: {
        Row: {
          created_at: string;
          group_id: string | null;
          id: string;
          kind: string;
          post_id: string | null;
          read_at: string | null;
          target_type: string | null;
          until: string | null;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          group_id?: string | null;
          id?: string;
          kind: string;
          post_id?: string | null;
          read_at?: string | null;
          target_type?: string | null;
          until?: string | null;
          user_id: string;
        };
        Update: {
          created_at?: string;
          group_id?: string | null;
          id?: string;
          kind?: string;
          post_id?: string | null;
          read_at?: string | null;
          target_type?: string | null;
          until?: string | null;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "community_notices_group_id_fkey";
            columns: ["group_id"];
            isOneToOne: false;
            referencedRelation: "community_groups";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "community_notices_post_id_fkey";
            columns: ["post_id"];
            isOneToOne: false;
            referencedRelation: "community_posts";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "community_notices_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      community_poll_votes: {
        Row: {
          created_at: string;
          option_index: number;
          post_id: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          option_index: number;
          post_id: string;
          user_id: string;
        };
        Update: {
          created_at?: string;
          option_index?: number;
          post_id?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "community_poll_votes_post_id_fkey";
            columns: ["post_id"];
            isOneToOne: false;
            referencedRelation: "community_polls";
            referencedColumns: ["post_id"];
          },
          {
            foreignKeyName: "community_poll_votes_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      community_polls: {
        Row: {
          closes_at: string | null;
          created_at: string;
          options: string[];
          post_id: string;
          question: string;
        };
        ComputedFields: never;
        Insert: {
          closes_at?: string | null;
          created_at?: string;
          options: string[];
          post_id: string;
          question: string;
        };
        Update: {
          closes_at?: string | null;
          created_at?: string;
          options?: string[];
          post_id?: string;
          question?: string;
        };
        Relationships: [
          {
            foreignKeyName: "community_polls_post_id_fkey";
            columns: ["post_id"];
            isOneToOne: true;
            referencedRelation: "community_posts";
            referencedColumns: ["id"];
          },
        ];
      };
      community_post_hides: {
        Row: {
          created_at: string;
          post_id: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          post_id: string;
          user_id: string;
        };
        Update: {
          created_at?: string;
          post_id?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "community_post_hides_post_id_fkey";
            columns: ["post_id"];
            isOneToOne: false;
            referencedRelation: "community_posts";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "community_post_hides_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      community_posts: {
        Row: {
          author_id: string;
          body: string;
          category_key: string;
          created_at: string;
          edited_at: string | null;
          group_id: string;
          id: string;
          is_anonymous: boolean;
          moderated_at: string | null;
          moderated_by: string | null;
          pinned_at: string | null;
          pinned_by: string | null;
          published_at: string | null;
          status: string;
        };
        ComputedFields: never;
        Insert: {
          author_id: string;
          body: string;
          category_key: string;
          created_at?: string;
          edited_at?: string | null;
          group_id: string;
          id?: string;
          is_anonymous?: boolean;
          moderated_at?: string | null;
          moderated_by?: string | null;
          pinned_at?: string | null;
          pinned_by?: string | null;
          published_at?: string | null;
          status?: string;
        };
        Update: {
          author_id?: string;
          body?: string;
          category_key?: string;
          created_at?: string;
          edited_at?: string | null;
          group_id?: string;
          id?: string;
          is_anonymous?: boolean;
          moderated_at?: string | null;
          moderated_by?: string | null;
          pinned_at?: string | null;
          pinned_by?: string | null;
          published_at?: string | null;
          status?: string;
        };
        Relationships: [
          {
            foreignKeyName: "community_posts_author_id_fkey";
            columns: ["author_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "community_posts_category_key_fkey";
            columns: ["category_key"];
            isOneToOne: false;
            referencedRelation: "community_categories";
            referencedColumns: ["key"];
          },
          {
            foreignKeyName: "community_posts_group_id_fkey";
            columns: ["group_id"];
            isOneToOne: false;
            referencedRelation: "community_groups";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "community_posts_moderated_by_fkey";
            columns: ["moderated_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "community_posts_pinned_by_fkey";
            columns: ["pinned_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      community_reactions: {
        Row: {
          created_at: string;
          kind: string;
          post_id: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          kind: string;
          post_id: string;
          user_id: string;
        };
        Update: {
          created_at?: string;
          kind?: string;
          post_id?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "community_reactions_post_id_fkey";
            columns: ["post_id"];
            isOneToOne: false;
            referencedRelation: "community_posts";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "community_reactions_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      community_restrictions: {
        Row: {
          created_at: string;
          created_by: string | null;
          id: string;
          lifted_at: string | null;
          lifted_by: string | null;
          reason: string;
          until: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          created_by?: string | null;
          id?: string;
          lifted_at?: string | null;
          lifted_by?: string | null;
          reason: string;
          until: string;
          user_id: string;
        };
        Update: {
          created_at?: string;
          created_by?: string | null;
          id?: string;
          lifted_at?: string | null;
          lifted_by?: string | null;
          reason?: string;
          until?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "community_restrictions_created_by_fkey";
            columns: ["created_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "community_restrictions_lifted_by_fkey";
            columns: ["lifted_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "community_restrictions_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      community_saves: {
        Row: {
          created_at: string;
          post_id: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          post_id: string;
          user_id: string;
        };
        Update: {
          created_at?: string;
          post_id?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "community_saves_post_id_fkey";
            columns: ["post_id"];
            isOneToOne: false;
            referencedRelation: "community_posts";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "community_saves_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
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
      content_reports: {
        Row: {
          comment_id: string | null;
          conversation_id: string | null;
          created_at: string;
          group_id: string | null;
          handled_at: string | null;
          handled_by: string | null;
          id: string;
          message_id: string | null;
          note: string | null;
          post_id: string | null;
          reason: string;
          reporter_id: string;
          resolution_note: string | null;
          status: string;
          target_type: string;
        };
        ComputedFields: never;
        Insert: {
          comment_id?: string | null;
          conversation_id?: string | null;
          created_at?: string;
          group_id?: string | null;
          handled_at?: string | null;
          handled_by?: string | null;
          id?: string;
          message_id?: string | null;
          note?: string | null;
          post_id?: string | null;
          reason: string;
          reporter_id: string;
          resolution_note?: string | null;
          status?: string;
          target_type: string;
        };
        Update: {
          comment_id?: string | null;
          conversation_id?: string | null;
          created_at?: string;
          group_id?: string | null;
          handled_at?: string | null;
          handled_by?: string | null;
          id?: string;
          message_id?: string | null;
          note?: string | null;
          post_id?: string | null;
          reason?: string;
          reporter_id?: string;
          resolution_note?: string | null;
          status?: string;
          target_type?: string;
        };
        Relationships: [
          {
            foreignKeyName: "content_reports_comment_id_fkey";
            columns: ["comment_id"];
            isOneToOne: false;
            referencedRelation: "community_comments";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "content_reports_conversation_id_fkey";
            columns: ["conversation_id"];
            isOneToOne: false;
            referencedRelation: "conversations";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "content_reports_group_id_fkey";
            columns: ["group_id"];
            isOneToOne: false;
            referencedRelation: "community_groups";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "content_reports_handled_by_fkey";
            columns: ["handled_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "content_reports_message_id_fkey";
            columns: ["message_id"];
            isOneToOne: false;
            referencedRelation: "messages";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "content_reports_post_id_fkey";
            columns: ["post_id"];
            isOneToOne: false;
            referencedRelation: "community_posts";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "content_reports_reporter_id_fkey";
            columns: ["reporter_id"];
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
      content_versions: {
        Row: {
          action: string;
          created_at: string;
          created_by: string | null;
          entity_id: string;
          entity_type: string;
          id: string;
          snapshot: NonNullable<Json>;
        };
        ComputedFields: never;
        Insert: {
          action: string;
          created_at?: string;
          created_by?: string | null;
          entity_id: string;
          entity_type: string;
          id?: string;
          snapshot: NonNullable<Json>;
        };
        Update: {
          action?: string;
          created_at?: string;
          created_by?: string | null;
          entity_id?: string;
          entity_type?: string;
          id?: string;
          snapshot?: NonNullable<Json>;
        };
        Relationships: [
          {
            foreignKeyName: "content_versions_created_by_fkey";
            columns: ["created_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      conversation_members: {
        Row: {
          conversation_id: string;
          created_at: string;
          left_at: string | null;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          conversation_id: string;
          created_at?: string;
          left_at?: string | null;
          user_id: string;
        };
        Update: {
          conversation_id?: string;
          created_at?: string;
          left_at?: string | null;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "conversation_members_conversation_id_fkey";
            columns: ["conversation_id"];
            isOneToOne: false;
            referencedRelation: "conversations";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "conversation_members_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      conversation_reads: {
        Row: {
          conversation_id: string;
          last_read_at: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          conversation_id: string;
          last_read_at?: string;
          user_id: string;
        };
        Update: {
          conversation_id?: string;
          last_read_at?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "conversation_reads_conversation_id_fkey";
            columns: ["conversation_id"];
            isOneToOne: false;
            referencedRelation: "conversations";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "conversation_reads_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      conversations: {
        Row: {
          class_id: string | null;
          created_at: string;
          created_by: string | null;
          direct_key: string | null;
          id: string;
          is_demo: boolean;
          kind: string;
          last_message_at: string | null;
          school_id: string | null;
          title: string | null;
        };
        ComputedFields: never;
        Insert: {
          class_id?: string | null;
          created_at?: string;
          created_by?: string | null;
          direct_key?: string | null;
          id?: string;
          is_demo?: boolean;
          kind: string;
          last_message_at?: string | null;
          school_id?: string | null;
          title?: string | null;
        };
        Update: {
          class_id?: string | null;
          created_at?: string;
          created_by?: string | null;
          direct_key?: string | null;
          id?: string;
          is_demo?: boolean;
          kind?: string;
          last_message_at?: string | null;
          school_id?: string | null;
          title?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "conversations_class_id_fkey";
            columns: ["class_id"];
            isOneToOne: true;
            referencedRelation: "classes";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "conversations_created_by_fkey";
            columns: ["created_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "conversations_school_id_fkey";
            columns: ["school_id"];
            isOneToOne: false;
            referencedRelation: "schools";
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
      event_registrations: {
        Row: {
          created_at: string;
          event_id: string;
          remind_minutes: number | null;
          status: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          event_id: string;
          remind_minutes?: number | null;
          status?: string;
          user_id: string;
        };
        Update: {
          created_at?: string;
          event_id?: string;
          remind_minutes?: number | null;
          status?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "event_registrations_event_id_fkey";
            columns: ["event_id"];
            isOneToOne: false;
            referencedRelation: "events";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "event_registrations_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      events: {
        Row: {
          audience: string[];
          capacity: number | null;
          category: string;
          class_id: string | null;
          created_at: string;
          created_by: string | null;
          description: string | null;
          ends_at: string;
          id: string;
          is_demo: boolean;
          location: string | null;
          meeting_url: string | null;
          registration: string;
          registration_closes_at: string | null;
          school_id: string | null;
          scope: string;
          starts_at: string;
          status: string;
          title: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          audience: string[];
          capacity?: number | null;
          category: string;
          class_id?: string | null;
          created_at?: string;
          created_by?: string | null;
          description?: string | null;
          ends_at: string;
          id?: string;
          is_demo?: boolean;
          location?: string | null;
          meeting_url?: string | null;
          registration?: string;
          registration_closes_at?: string | null;
          school_id?: string | null;
          scope: string;
          starts_at: string;
          status?: string;
          title: string;
          updated_at?: string;
        };
        Update: {
          audience?: string[];
          capacity?: number | null;
          category?: string;
          class_id?: string | null;
          created_at?: string;
          created_by?: string | null;
          description?: string | null;
          ends_at?: string;
          id?: string;
          is_demo?: boolean;
          location?: string | null;
          meeting_url?: string | null;
          registration?: string;
          registration_closes_at?: string | null;
          school_id?: string | null;
          scope?: string;
          starts_at?: string;
          status?: string;
          title?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "events_class_id_fkey";
            columns: ["class_id"];
            isOneToOne: false;
            referencedRelation: "classes";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "events_created_by_fkey";
            columns: ["created_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "events_school_id_fkey";
            columns: ["school_id"];
            isOneToOne: false;
            referencedRelation: "schools";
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
      family_impulses: {
        Row: {
          active_from: string | null;
          active_until: string | null;
          body: string;
          created_at: string;
          created_by: string | null;
          id: string;
          locale: string;
          status: string;
          title: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          active_from?: string | null;
          active_until?: string | null;
          body: string;
          created_at?: string;
          created_by?: string | null;
          id?: string;
          locale: string;
          status?: string;
          title: string;
          updated_at?: string;
        };
        Update: {
          active_from?: string | null;
          active_until?: string | null;
          body?: string;
          created_at?: string;
          created_by?: string | null;
          id?: string;
          locale?: string;
          status?: string;
          title?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "family_impulses_created_by_fkey";
            columns: ["created_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      feedback: {
        Row: {
          author_role: string;
          body: string | null;
          created_on: string;
          id: string;
          is_demo: boolean;
          kind: string;
          rating: number | null;
          status: string;
          target_id: string | null;
          target_type: string;
        };
        ComputedFields: never;
        Insert: {
          author_role: string;
          body?: string | null;
          created_on?: string;
          id?: string;
          is_demo?: boolean;
          kind?: string;
          rating?: number | null;
          status?: string;
          target_id?: string | null;
          target_type: string;
        };
        Update: {
          author_role?: string;
          body?: string | null;
          created_on?: string;
          id?: string;
          is_demo?: boolean;
          kind?: string;
          rating?: number | null;
          status?: string;
          target_id?: string | null;
          target_type?: string;
        };
        Relationships: [];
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
          original_name: string | null;
          size_bytes: number | null;
          status: string;
          storage_path: string;
          title: string | null;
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
          original_name?: string | null;
          size_bytes?: number | null;
          status?: string;
          storage_path: string;
          title?: string | null;
        };
        Update: {
          created_at?: string;
          created_by?: string | null;
          duration_seconds?: number | null;
          id?: string;
          kind?: string;
          locale?: string | null;
          mime_type?: string;
          original_name?: string | null;
          size_bytes?: number | null;
          status?: string;
          storage_path?: string;
          title?: string | null;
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
      messages: {
        Row: {
          body: string;
          conversation_id: string;
          created_at: string;
          hidden_at: string | null;
          hidden_by: string | null;
          id: string;
          sender_id: string;
          status: string;
        };
        ComputedFields: never;
        Insert: {
          body: string;
          conversation_id: string;
          created_at?: string;
          hidden_at?: string | null;
          hidden_by?: string | null;
          id?: string;
          sender_id: string;
          status?: string;
        };
        Update: {
          body?: string;
          conversation_id?: string;
          created_at?: string;
          hidden_at?: string | null;
          hidden_by?: string | null;
          id?: string;
          sender_id?: string;
          status?: string;
        };
        Relationships: [
          {
            foreignKeyName: "messages_conversation_id_fkey";
            columns: ["conversation_id"];
            isOneToOne: false;
            referencedRelation: "conversations";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "messages_hidden_by_fkey";
            columns: ["hidden_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "messages_sender_id_fkey";
            columns: ["sender_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      moderation_actions: {
        Row: {
          action: string;
          actor_id: string | null;
          created_at: string;
          id: string;
          reason: string | null;
          report_id: string | null;
          target_id: string | null;
          target_type: string | null;
          target_user_id: string | null;
        };
        ComputedFields: never;
        Insert: {
          action: string;
          actor_id?: string | null;
          created_at?: string;
          id?: string;
          reason?: string | null;
          report_id?: string | null;
          target_id?: string | null;
          target_type?: string | null;
          target_user_id?: string | null;
        };
        Update: {
          action?: string;
          actor_id?: string | null;
          created_at?: string;
          id?: string;
          reason?: string | null;
          report_id?: string | null;
          target_id?: string | null;
          target_type?: string | null;
          target_user_id?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "moderation_actions_actor_id_fkey";
            columns: ["actor_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "moderation_actions_report_id_fkey";
            columns: ["report_id"];
            isOneToOne: false;
            referencedRelation: "content_reports";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "moderation_actions_target_user_id_fkey";
            columns: ["target_user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      moderation_ai_flags: {
        Row: {
          categories: string[];
          created_at: string;
          id: string;
          reviewed_at: string | null;
          reviewed_by: string | null;
          target_id: string;
          target_type: string;
        };
        ComputedFields: never;
        Insert: {
          categories: string[];
          created_at?: string;
          id?: string;
          reviewed_at?: string | null;
          reviewed_by?: string | null;
          target_id: string;
          target_type: string;
        };
        Update: {
          categories?: string[];
          created_at?: string;
          id?: string;
          reviewed_at?: string | null;
          reviewed_by?: string | null;
          target_id?: string;
          target_type?: string;
        };
        Relationships: [
          {
            foreignKeyName: "moderation_ai_flags_reviewed_by_fkey";
            columns: ["reviewed_by"];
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
      notification_preferences: {
        Row: {
          category: string;
          email: boolean;
          in_app: boolean;
          push: boolean;
          updated_at: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          category: string;
          email?: boolean;
          in_app?: boolean;
          push?: boolean;
          updated_at?: string;
          user_id: string;
        };
        Update: {
          category?: string;
          email?: boolean;
          in_app?: boolean;
          push?: boolean;
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "notification_preferences_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      notifications: {
        Row: {
          created_at: string;
          dedupe_key: string | null;
          id: string;
          kind: string;
          link: string | null;
          params: NonNullable<Json>;
          read_at: string | null;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          dedupe_key?: string | null;
          id?: string;
          kind: string;
          link?: string | null;
          params?: NonNullable<Json>;
          read_at?: string | null;
          user_id: string;
        };
        Update: {
          created_at?: string;
          dedupe_key?: string | null;
          id?: string;
          kind?: string;
          link?: string | null;
          params?: NonNullable<Json>;
          read_at?: string | null;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "notifications_user_id_fkey";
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
          cover_asset_id: string | null;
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
          cover_asset_id?: string | null;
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
          cover_asset_id?: string | null;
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
            foreignKeyName: "programs_cover_asset_id_fkey";
            columns: ["cover_asset_id"];
            isOneToOne: false;
            referencedRelation: "media_assets";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "programs_product_id_fkey";
            columns: ["product_id"];
            isOneToOne: true;
            referencedRelation: "products";
            referencedColumns: ["id"];
          },
        ];
      };
      project_comments: {
        Row: {
          author_id: string | null;
          body: string;
          created_at: string;
          id: string;
          is_update: boolean;
          moderated_at: string | null;
          moderated_by: string | null;
          project_id: string;
          status: string;
          task_id: string | null;
        };
        ComputedFields: never;
        Insert: {
          author_id?: string | null;
          body: string;
          created_at?: string;
          id?: string;
          is_update?: boolean;
          moderated_at?: string | null;
          moderated_by?: string | null;
          project_id: string;
          status?: string;
          task_id?: string | null;
        };
        Update: {
          author_id?: string | null;
          body?: string;
          created_at?: string;
          id?: string;
          is_update?: boolean;
          moderated_at?: string | null;
          moderated_by?: string | null;
          project_id?: string;
          status?: string;
          task_id?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "project_comments_author_id_fkey";
            columns: ["author_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "project_comments_moderated_by_fkey";
            columns: ["moderated_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "project_comments_project_id_fkey";
            columns: ["project_id"];
            isOneToOne: false;
            referencedRelation: "projects";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "project_comments_task_id_fkey";
            columns: ["task_id"];
            isOneToOne: false;
            referencedRelation: "project_tasks";
            referencedColumns: ["id"];
          },
        ];
      };
      project_events: {
        Row: {
          id: string;
          kind: string;
          occurred_at: string;
          ref_id: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          id?: string;
          kind: string;
          occurred_at?: string;
          ref_id: string;
          user_id: string;
        };
        Update: {
          id?: string;
          kind?: string;
          occurred_at?: string;
          ref_id?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "project_events_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      project_ideas: {
        Row: {
          author_id: string;
          class_id: string;
          created_at: string;
          decided_at: string | null;
          decided_by: string | null;
          description: string | null;
          id: string;
          note: string | null;
          project_id: string | null;
          school_id: string;
          status: string;
          title: string;
        };
        ComputedFields: never;
        Insert: {
          author_id: string;
          class_id: string;
          created_at?: string;
          decided_at?: string | null;
          decided_by?: string | null;
          description?: string | null;
          id?: string;
          note?: string | null;
          project_id?: string | null;
          school_id: string;
          status?: string;
          title: string;
        };
        Update: {
          author_id?: string;
          class_id?: string;
          created_at?: string;
          decided_at?: string | null;
          decided_by?: string | null;
          description?: string | null;
          id?: string;
          note?: string | null;
          project_id?: string | null;
          school_id?: string;
          status?: string;
          title?: string;
        };
        Relationships: [
          {
            foreignKeyName: "project_ideas_author_id_fkey";
            columns: ["author_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "project_ideas_class_id_fkey";
            columns: ["class_id"];
            isOneToOne: false;
            referencedRelation: "classes";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "project_ideas_decided_by_fkey";
            columns: ["decided_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "project_ideas_project_id_fkey";
            columns: ["project_id"];
            isOneToOne: false;
            referencedRelation: "projects";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "project_ideas_school_id_fkey";
            columns: ["school_id"];
            isOneToOne: false;
            referencedRelation: "schools";
            referencedColumns: ["id"];
          },
        ];
      };
      project_materials: {
        Row: {
          created_at: string;
          created_by: string | null;
          id: string;
          note: string | null;
          project_id: string;
          title: string;
          url: string | null;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          created_by?: string | null;
          id?: string;
          note?: string | null;
          project_id: string;
          title: string;
          url?: string | null;
        };
        Update: {
          created_at?: string;
          created_by?: string | null;
          id?: string;
          note?: string | null;
          project_id?: string;
          title?: string;
          url?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "project_materials_created_by_fkey";
            columns: ["created_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "project_materials_project_id_fkey";
            columns: ["project_id"];
            isOneToOne: false;
            referencedRelation: "projects";
            referencedColumns: ["id"];
          },
        ];
      };
      project_members: {
        Row: {
          added_at: string;
          added_by: string | null;
          project_id: string;
          role: string;
          school_id: string;
          team_id: string | null;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          added_at?: string;
          added_by?: string | null;
          project_id: string;
          role?: string;
          school_id: string;
          team_id?: string | null;
          user_id: string;
        };
        Update: {
          added_at?: string;
          added_by?: string | null;
          project_id?: string;
          role?: string;
          school_id?: string;
          team_id?: string | null;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "project_members_added_by_fkey";
            columns: ["added_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "project_members_project_id_fkey";
            columns: ["project_id"];
            isOneToOne: false;
            referencedRelation: "projects";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "project_members_school_id_fkey";
            columns: ["school_id"];
            isOneToOne: false;
            referencedRelation: "schools";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "project_members_team_id_fkey";
            columns: ["team_id"];
            isOneToOne: false;
            referencedRelation: "project_teams";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "project_members_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      project_milestones: {
        Row: {
          created_at: string;
          done_at: string | null;
          due_on: string | null;
          id: string;
          project_id: string;
          title: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          done_at?: string | null;
          due_on?: string | null;
          id?: string;
          project_id: string;
          title: string;
        };
        Update: {
          created_at?: string;
          done_at?: string | null;
          due_on?: string | null;
          id?: string;
          project_id?: string;
          title?: string;
        };
        Relationships: [
          {
            foreignKeyName: "project_milestones_project_id_fkey";
            columns: ["project_id"];
            isOneToOne: false;
            referencedRelation: "projects";
            referencedColumns: ["id"];
          },
        ];
      };
      project_results: {
        Row: {
          created_at: string;
          created_by: string | null;
          id: string;
          kind: string;
          project_id: string;
          sections: NonNullable<Json>;
          shared_at: string | null;
          shared_by: string | null;
          status: string;
          summary: string | null;
          team_id: string | null;
          title: string;
          updated_at: string;
          visibility: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          created_by?: string | null;
          id?: string;
          kind?: string;
          project_id: string;
          sections?: NonNullable<Json>;
          shared_at?: string | null;
          shared_by?: string | null;
          status?: string;
          summary?: string | null;
          team_id?: string | null;
          title: string;
          updated_at?: string;
          visibility?: string;
        };
        Update: {
          created_at?: string;
          created_by?: string | null;
          id?: string;
          kind?: string;
          project_id?: string;
          sections?: NonNullable<Json>;
          shared_at?: string | null;
          shared_by?: string | null;
          status?: string;
          summary?: string | null;
          team_id?: string | null;
          title?: string;
          updated_at?: string;
          visibility?: string;
        };
        Relationships: [
          {
            foreignKeyName: "project_results_created_by_fkey";
            columns: ["created_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "project_results_project_id_fkey";
            columns: ["project_id"];
            isOneToOne: false;
            referencedRelation: "projects";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "project_results_shared_by_fkey";
            columns: ["shared_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "project_results_team_id_fkey";
            columns: ["team_id"];
            isOneToOne: false;
            referencedRelation: "project_teams";
            referencedColumns: ["id"];
          },
        ];
      };
      project_schools: {
        Row: {
          created_at: string;
          decided_at: string | null;
          id: string;
          invited_by: string | null;
          owner_approved_at: string | null;
          owner_approved_by: string | null;
          partner_approved_at: string | null;
          partner_approved_by: string | null;
          partner_lead_id: string | null;
          project_id: string;
          school_id: string;
          status: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          decided_at?: string | null;
          id?: string;
          invited_by?: string | null;
          owner_approved_at?: string | null;
          owner_approved_by?: string | null;
          partner_approved_at?: string | null;
          partner_approved_by?: string | null;
          partner_lead_id?: string | null;
          project_id: string;
          school_id: string;
          status?: string;
        };
        Update: {
          created_at?: string;
          decided_at?: string | null;
          id?: string;
          invited_by?: string | null;
          owner_approved_at?: string | null;
          owner_approved_by?: string | null;
          partner_approved_at?: string | null;
          partner_approved_by?: string | null;
          partner_lead_id?: string | null;
          project_id?: string;
          school_id?: string;
          status?: string;
        };
        Relationships: [
          {
            foreignKeyName: "project_schools_invited_by_fkey";
            columns: ["invited_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "project_schools_owner_approved_by_fkey";
            columns: ["owner_approved_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "project_schools_partner_approved_by_fkey";
            columns: ["partner_approved_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "project_schools_partner_lead_id_fkey";
            columns: ["partner_lead_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "project_schools_project_id_fkey";
            columns: ["project_id"];
            isOneToOne: false;
            referencedRelation: "projects";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "project_schools_school_id_fkey";
            columns: ["school_id"];
            isOneToOne: false;
            referencedRelation: "schools";
            referencedColumns: ["id"];
          },
        ];
      };
      project_tasks: {
        Row: {
          assignee_id: string | null;
          created_at: string;
          created_by: string | null;
          description: string | null;
          done_at: string | null;
          done_by: string | null;
          due_on: string | null;
          id: string;
          milestone_id: string | null;
          project_id: string;
          status: string;
          team_id: string | null;
          title: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          assignee_id?: string | null;
          created_at?: string;
          created_by?: string | null;
          description?: string | null;
          done_at?: string | null;
          done_by?: string | null;
          due_on?: string | null;
          id?: string;
          milestone_id?: string | null;
          project_id: string;
          status?: string;
          team_id?: string | null;
          title: string;
          updated_at?: string;
        };
        Update: {
          assignee_id?: string | null;
          created_at?: string;
          created_by?: string | null;
          description?: string | null;
          done_at?: string | null;
          done_by?: string | null;
          due_on?: string | null;
          id?: string;
          milestone_id?: string | null;
          project_id?: string;
          status?: string;
          team_id?: string | null;
          title?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "project_tasks_assignee_id_fkey";
            columns: ["assignee_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "project_tasks_created_by_fkey";
            columns: ["created_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "project_tasks_done_by_fkey";
            columns: ["done_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "project_tasks_milestone_id_fkey";
            columns: ["milestone_id"];
            isOneToOne: false;
            referencedRelation: "project_milestones";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "project_tasks_project_id_fkey";
            columns: ["project_id"];
            isOneToOne: false;
            referencedRelation: "projects";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "project_tasks_team_id_fkey";
            columns: ["team_id"];
            isOneToOne: false;
            referencedRelation: "project_teams";
            referencedColumns: ["id"];
          },
        ];
      };
      project_teams: {
        Row: {
          created_at: string;
          id: string;
          name: string;
          project_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          id?: string;
          name: string;
          project_id: string;
        };
        Update: {
          created_at?: string;
          id?: string;
          name?: string;
          project_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "project_teams_project_id_fkey";
            columns: ["project_id"];
            isOneToOne: false;
            referencedRelation: "projects";
            referencedColumns: ["id"];
          },
        ];
      };
      projects: {
        Row: {
          class_id: string | null;
          completed_at: string | null;
          created_at: string;
          created_by: string | null;
          description: string | null;
          ends_on: string | null;
          goals: string | null;
          id: string;
          is_demo: boolean;
          school_id: string;
          starts_on: string | null;
          status: string;
          theme: string;
          title: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          class_id?: string | null;
          completed_at?: string | null;
          created_at?: string;
          created_by?: string | null;
          description?: string | null;
          ends_on?: string | null;
          goals?: string | null;
          id?: string;
          is_demo?: boolean;
          school_id: string;
          starts_on?: string | null;
          status?: string;
          theme?: string;
          title: string;
          updated_at?: string;
        };
        Update: {
          class_id?: string | null;
          completed_at?: string | null;
          created_at?: string;
          created_by?: string | null;
          description?: string | null;
          ends_on?: string | null;
          goals?: string | null;
          id?: string;
          is_demo?: boolean;
          school_id?: string;
          starts_on?: string | null;
          status?: string;
          theme?: string;
          title?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "projects_class_id_fkey";
            columns: ["class_id"];
            isOneToOne: false;
            referencedRelation: "classes";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "projects_created_by_fkey";
            columns: ["created_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "projects_school_id_fkey";
            columns: ["school_id"];
            isOneToOne: false;
            referencedRelation: "schools";
            referencedColumns: ["id"];
          },
        ];
      };
      purchase_events: {
        Row: {
          attempts: number;
          buyer_email: string | null;
          error: string | null;
          event_type: string;
          external_id: string;
          id: string;
          license_id: string | null;
          months: number | null;
          occurred_at: string | null;
          processed_at: string | null;
          product_ref: string;
          provider: string;
          purchase_ref: string;
          received_at: string;
          status: string;
          user_id: string | null;
        };
        ComputedFields: never;
        Insert: {
          attempts?: number;
          buyer_email?: string | null;
          error?: string | null;
          event_type: string;
          external_id: string;
          id?: string;
          license_id?: string | null;
          months?: number | null;
          occurred_at?: string | null;
          processed_at?: string | null;
          product_ref: string;
          provider: string;
          purchase_ref: string;
          received_at?: string;
          status?: string;
          user_id?: string | null;
        };
        Update: {
          attempts?: number;
          buyer_email?: string | null;
          error?: string | null;
          event_type?: string;
          external_id?: string;
          id?: string;
          license_id?: string | null;
          months?: number | null;
          occurred_at?: string | null;
          processed_at?: string | null;
          product_ref?: string;
          provider?: string;
          purchase_ref?: string;
          received_at?: string;
          status?: string;
          user_id?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "purchase_events_license_id_fkey";
            columns: ["license_id"];
            isOneToOne: false;
            referencedRelation: "license_overview";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "purchase_events_license_id_fkey";
            columns: ["license_id"];
            isOneToOne: false;
            referencedRelation: "licenses";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "purchase_events_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      push_subscriptions: {
        Row: {
          auth: string;
          created_at: string;
          endpoint: string;
          id: string;
          last_used_at: string | null;
          p256dh: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          auth: string;
          created_at?: string;
          endpoint: string;
          id?: string;
          last_used_at?: string | null;
          p256dh: string;
          user_id: string;
        };
        Update: {
          auth?: string;
          created_at?: string;
          endpoint?: string;
          id?: string;
          last_used_at?: string | null;
          p256dh?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "push_subscriptions_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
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
          community_enabled: boolean;
          contact_email: string | null;
          contact_name: string | null;
          country: string | null;
          created_at: string;
          created_by: string | null;
          id: string;
          is_demo: boolean;
          messaging_enabled: boolean;
          name: string;
          school_type: string | null;
          student_direct_messages_enabled: boolean;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          archived_at?: string | null;
          city?: string | null;
          community_enabled?: boolean;
          contact_email?: string | null;
          contact_name?: string | null;
          country?: string | null;
          created_at?: string;
          created_by?: string | null;
          id?: string;
          is_demo?: boolean;
          messaging_enabled?: boolean;
          name: string;
          school_type?: string | null;
          student_direct_messages_enabled?: boolean;
          updated_at?: string;
        };
        Update: {
          archived_at?: string | null;
          city?: string | null;
          community_enabled?: boolean;
          contact_email?: string | null;
          contact_name?: string | null;
          country?: string | null;
          created_at?: string;
          created_by?: string | null;
          id?: string;
          is_demo?: boolean;
          messaging_enabled?: boolean;
          name?: string;
          school_type?: string | null;
          student_direct_messages_enabled?: boolean;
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
      support_attachments: {
        Row: {
          created_at: string;
          id: string;
          mime_type: string;
          original_name: string | null;
          size_bytes: number;
          status: string;
          storage_path: string;
          ticket_id: string;
          uploaded_by: string | null;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          id?: string;
          mime_type: string;
          original_name?: string | null;
          size_bytes: number;
          status?: string;
          storage_path: string;
          ticket_id: string;
          uploaded_by?: string | null;
        };
        Update: {
          created_at?: string;
          id?: string;
          mime_type?: string;
          original_name?: string | null;
          size_bytes?: number;
          status?: string;
          storage_path?: string;
          ticket_id?: string;
          uploaded_by?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "support_attachments_ticket_id_fkey";
            columns: ["ticket_id"];
            isOneToOne: false;
            referencedRelation: "support_tickets";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "support_attachments_uploaded_by_fkey";
            columns: ["uploaded_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      support_messages: {
        Row: {
          author_id: string | null;
          body: string;
          created_at: string;
          id: string;
          is_internal: boolean;
          is_staff: boolean;
          ticket_id: string;
        };
        ComputedFields: never;
        Insert: {
          author_id?: string | null;
          body: string;
          created_at?: string;
          id?: string;
          is_internal?: boolean;
          is_staff?: boolean;
          ticket_id: string;
        };
        Update: {
          author_id?: string | null;
          body?: string;
          created_at?: string;
          id?: string;
          is_internal?: boolean;
          is_staff?: boolean;
          ticket_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "support_messages_author_id_fkey";
            columns: ["author_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "support_messages_ticket_id_fkey";
            columns: ["ticket_id"];
            isOneToOne: false;
            referencedRelation: "support_tickets";
            referencedColumns: ["id"];
          },
        ];
      };
      support_tickets: {
        Row: {
          assignee_id: string | null;
          closed_at: string | null;
          created_at: string;
          id: string;
          is_demo: boolean;
          last_activity_at: string;
          priority: string;
          requester_id: string | null;
          status: string;
          subject: string;
          topic: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          assignee_id?: string | null;
          closed_at?: string | null;
          created_at?: string;
          id?: string;
          is_demo?: boolean;
          last_activity_at?: string;
          priority?: string;
          requester_id?: string | null;
          status?: string;
          subject: string;
          topic: string;
          updated_at?: string;
        };
        Update: {
          assignee_id?: string | null;
          closed_at?: string | null;
          created_at?: string;
          id?: string;
          is_demo?: boolean;
          last_activity_at?: string;
          priority?: string;
          requester_id?: string | null;
          status?: string;
          subject?: string;
          topic?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "support_tickets_assignee_id_fkey";
            columns: ["assignee_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "support_tickets_requester_id_fkey";
            columns: ["requester_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      survey_answers: {
        Row: {
          choice_ids: string[] | null;
          question_id: string;
          response_id: string;
          scale_value: number | null;
          text_value: string | null;
        };
        ComputedFields: never;
        Insert: {
          choice_ids?: string[] | null;
          question_id: string;
          response_id: string;
          scale_value?: number | null;
          text_value?: string | null;
        };
        Update: {
          choice_ids?: string[] | null;
          question_id?: string;
          response_id?: string;
          scale_value?: number | null;
          text_value?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "survey_answers_question_id_fkey";
            columns: ["question_id"];
            isOneToOne: false;
            referencedRelation: "survey_questions";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "survey_answers_response_id_fkey";
            columns: ["response_id"];
            isOneToOne: false;
            referencedRelation: "survey_responses";
            referencedColumns: ["id"];
          },
        ];
      };
      survey_participations: {
        Row: {
          round_start: string;
          survey_id: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          round_start: string;
          survey_id: string;
          user_id: string;
        };
        Update: {
          round_start?: string;
          survey_id?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "survey_participations_survey_id_fkey";
            columns: ["survey_id"];
            isOneToOne: false;
            referencedRelation: "surveys";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "survey_participations_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      survey_questions: {
        Row: {
          id: string;
          kind: string;
          max_label: string | null;
          min_label: string | null;
          options: NonNullable<Json>;
          position: number;
          prompt: string;
          required: boolean;
          scale_max: number | null;
          scale_min: number | null;
          survey_id: string;
        };
        ComputedFields: never;
        Insert: {
          id?: string;
          kind: string;
          max_label?: string | null;
          min_label?: string | null;
          options?: NonNullable<Json>;
          position: number;
          prompt: string;
          required?: boolean;
          scale_max?: number | null;
          scale_min?: number | null;
          survey_id: string;
        };
        Update: {
          id?: string;
          kind?: string;
          max_label?: string | null;
          min_label?: string | null;
          options?: NonNullable<Json>;
          position?: number;
          prompt?: string;
          required?: boolean;
          scale_max?: number | null;
          scale_min?: number | null;
          survey_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "survey_questions_survey_id_fkey";
            columns: ["survey_id"];
            isOneToOne: false;
            referencedRelation: "surveys";
            referencedColumns: ["id"];
          },
        ];
      };
      survey_responses: {
        Row: {
          id: string;
          respondent_id: string | null;
          round_start: string;
          submitted_on: string | null;
          survey_id: string;
        };
        ComputedFields: never;
        Insert: {
          id?: string;
          respondent_id?: string | null;
          round_start: string;
          submitted_on?: string | null;
          survey_id: string;
        };
        Update: {
          id?: string;
          respondent_id?: string | null;
          round_start?: string;
          submitted_on?: string | null;
          survey_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "survey_responses_respondent_id_fkey";
            columns: ["respondent_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "survey_responses_survey_id_fkey";
            columns: ["survey_id"];
            isOneToOne: false;
            referencedRelation: "surveys";
            referencedColumns: ["id"];
          },
        ];
      };
      surveys: {
        Row: {
          audience: string[];
          class_id: string | null;
          closes_at: string | null;
          created_at: string;
          created_by: string | null;
          description: string | null;
          id: string;
          is_anonymous: boolean;
          is_demo: boolean;
          opens_at: string | null;
          recurrence: string;
          school_id: string | null;
          scope: string;
          status: string;
          title: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          audience: string[];
          class_id?: string | null;
          closes_at?: string | null;
          created_at?: string;
          created_by?: string | null;
          description?: string | null;
          id?: string;
          is_anonymous?: boolean;
          is_demo?: boolean;
          opens_at?: string | null;
          recurrence?: string;
          school_id?: string | null;
          scope: string;
          status?: string;
          title: string;
          updated_at?: string;
        };
        Update: {
          audience?: string[];
          class_id?: string | null;
          closes_at?: string | null;
          created_at?: string;
          created_by?: string | null;
          description?: string | null;
          id?: string;
          is_anonymous?: boolean;
          is_demo?: boolean;
          opens_at?: string | null;
          recurrence?: string;
          school_id?: string | null;
          scope?: string;
          status?: string;
          title?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "surveys_class_id_fkey";
            columns: ["class_id"];
            isOneToOne: false;
            referencedRelation: "classes";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "surveys_created_by_fkey";
            columns: ["created_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "surveys_school_id_fkey";
            columns: ["school_id"];
            isOneToOne: false;
            referencedRelation: "schools";
            referencedColumns: ["id"];
          },
        ];
      };
      user_blocks: {
        Row: {
          blocked_id: string;
          blocker_id: string;
          created_at: string;
        };
        ComputedFields: never;
        Insert: {
          blocked_id: string;
          blocker_id: string;
          created_at?: string;
        };
        Update: {
          blocked_id?: string;
          blocker_id?: string;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "user_blocks_blocked_id_fkey";
            columns: ["blocked_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "user_blocks_blocker_id_fkey";
            columns: ["blocker_id"];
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
      accept_community_rules: { Args: Record<PropertyKey, never>; Returns: undefined };
      add_class_teacher: { Args: { p_class: string; p_teacher: string }; Returns: undefined };
      add_project_comment: {
        Args: { p_body: string; p_project: string; p_task: string; p_update?: boolean };
        Returns: Json;
      };
      add_project_members: { Args: { p_project: string; p_role?: string; p_users: string[] }; Returns: number };
      add_support_message: { Args: { p_body: string; p_internal?: boolean; p_ticket: string }; Returns: string };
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
      admin_search_users: {
        Args: { p_limit?: number; p_query?: string; p_role?: string };
        Returns: {
          access_disabled: boolean;
          account_kind: string;
          created_at: string;
          display_name: string;
          id: string;
          is_demo: boolean;
          roles: string[];
          schools: string[];
          username: string;
        }[];
      };
      admin_set_account_access: { Args: { p_enabled: boolean; p_reason: string; p_user: string }; Returns: undefined };
      admin_set_module_unlock: {
        Args: { p_available_from: string; p_class: string; p_module: string; p_user: string };
        Returns: undefined;
      };
      admin_set_program_unlock_mode: { Args: { p_mode: string; p_program: string }; Returns: undefined };
      admin_set_setting: { Args: { p_key: string; p_value: Json }; Returns: undefined };
      admin_settings: {
        Args: Record<PropertyKey, never>;
        Returns: {
          key: string;
          updated_at: string;
          value: Json;
        }[];
      };
      admin_stats: { Args: Record<PropertyKey, never>; Returns: Json };
      admin_update_license: {
        Args: { p_ends_at: string; p_license: string; p_max_seats: number; p_notes: string; p_status: string };
        Returns: undefined;
      };
      admin_user_detail: { Args: { p_user: string }; Returns: Json };
      ai_chat_begin: { Args: Record<PropertyKey, never>; Returns: undefined };
      ai_chat_status: { Args: Record<PropertyKey, never>; Returns: boolean };
      ai_flag_queue: {
        Args: Record<PropertyKey, never>;
        Returns: {
          body: string;
          categories: string[];
          flagged_at: string;
          group_id: string;
          post_id: string;
          target_id: string;
          target_type: string;
        }[];
      };
      ai_flags_for: {
        Args: { p_ids: string[] };
        Returns: {
          categories: string[];
          target_id: string;
          target_type: string;
        }[];
      };
      ai_moderation_enabled: { Args: Record<PropertyKey, never>; Returns: boolean };
      ai_moderation_target: {
        Args: { p_id: string; p_type: string };
        Returns: {
          body: string;
        }[];
      };
      block_user: { Args: { p_user: string }; Returns: undefined };
      can_add_students: { Args: { p_class: string }; Returns: Json };
      cancel_event_registration: { Args: { p_id: string }; Returns: undefined };
      check_class_code: { Args: { p_client_key: string; p_code: string }; Returns: Json };
      child_progress: { Args: { p_child: string; p_from?: string; p_locale?: string; p_to?: string }; Returns: Json };
      claim_deliveries: {
        Args: { p_channel: string; p_limit?: number };
        Returns: {
          email: string;
          id: string;
          kind: string;
          link: string;
          locale: string;
          params: Json;
          user_id: string;
        }[];
      };
      claim_my_purchases: { Args: Record<PropertyKey, never>; Returns: number };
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
      class_project_ideas: {
        Args: { p_class?: string };
        Returns: {
          author_name: string;
          class_id: string;
          class_name: string;
          created_at: string;
          description: string;
          id: string;
          note: string;
          project_id: string;
          status: string;
          title: string;
        }[];
      };
      cleanup_notifications: { Args: Record<PropertyKey, never>; Returns: Json };
      close_my_support_ticket: { Args: { p_ticket: string }; Returns: undefined };
      cms_create_media: {
        Args: { p_kind: string; p_locale?: string; p_mime: string; p_name: string; p_size: number; p_title?: string };
        Returns: Json;
      };
      cms_delete: { Args: { p_entity: string; p_id: string }; Returns: undefined };
      cms_delete_media: { Args: { p_id: string }; Returns: string };
      cms_duplicate_module: { Args: { p_id: string }; Returns: string };
      cms_media_path: {
        Args: { p_id: string };
        Returns: {
          mime_type: string;
          storage_path: string;
        }[];
      };
      cms_media_ready: { Args: { p_duration?: number; p_id: string }; Returns: undefined };
      cms_media_usage: { Args: { p_id: string }; Returns: number };
      cms_reorder: { Args: { p_ids: string[]; p_kind: string; p_parent: string }; Returns: undefined };
      cms_restore_version: { Args: { p_version: string }; Returns: undefined };
      cms_save_content: {
        Args: {
          p_audience: string;
          p_captions: string;
          p_duration: number;
          p_id: string;
          p_is_required: boolean;
          p_kind: string;
          p_media: string;
          p_module: string;
          p_translations: Json;
        };
        Returns: string;
      };
      cms_save_exercise: {
        Args: { p_content: string; p_id: string; p_translations: Json; p_type: string };
        Returns: string;
      };
      cms_save_module: {
        Args: {
          p_id: string;
          p_is_placeholder: boolean;
          p_program: string;
          p_translations: Json;
          p_unlock_after_days: number;
        };
        Returns: string;
      };
      cms_save_program: {
        Args: {
          p_audience: string;
          p_content_locale: string;
          p_cover: string;
          p_id: string;
          p_scene: string;
          p_slug: string;
          p_translations: Json;
          p_unlock_mode: string;
        };
        Returns: string;
      };
      cms_set_status: { Args: { p_entity: string; p_id: string; p_status: string }; Returns: undefined };
      cms_update_media: { Args: { p_id: string; p_locale: string; p_title: string }; Returns: undefined };
      collect_expired_support_files: {
        Args: Record<PropertyKey, never>;
        Returns: {
          storage_path: string;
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
      community_member_candidates: {
        Args: { p_school: string };
        Returns: {
          account_kind: string;
          context: string;
          display_name: string;
          user_id: string;
        }[];
      };
      consume_student_access_code: { Args: { p_client_key: string; p_code: string }; Returns: Json };
      content_image: {
        Args: { p_asset: string; p_content: string };
        Returns: {
          mime_type: string;
          storage_path: string;
        }[];
      };
      content_media: {
        Args: { p_content: string; p_variant?: string };
        Returns: {
          mime_type: string;
          storage_path: string;
        }[];
      };
      conversation_messages: {
        Args: { p_before?: string; p_conversation: string; p_limit?: number };
        Returns: {
          body: string;
          created_at: string;
          hidden: boolean;
          id: string;
          is_mine: boolean;
          sender_id: string;
          sender_kind: string;
          sender_name: string;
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
      create_comment: { Args: { p_anonymous?: boolean; p_body: string; p_post: string }; Returns: Json };
      create_group: {
        Args: {
          p_allow_anonymous?: boolean;
          p_description?: string;
          p_kind: string;
          p_members?: string[];
          p_program?: string;
          p_school: string;
          p_title: string;
        };
        Returns: string;
      };
      create_group_conversation: { Args: { p_members: string[]; p_school: string; p_title: string }; Returns: string };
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
      create_post: {
        Args: {
          p_anonymous?: boolean;
          p_body: string;
          p_category: string;
          p_group: string;
          p_poll_days?: number;
          p_poll_options?: string[];
          p_poll_question?: string;
        };
        Returns: Json;
      };
      create_project: {
        Args: {
          p_add_class?: boolean;
          p_class: string;
          p_description: string;
          p_ends: string;
          p_goals: string;
          p_school: string;
          p_starts: string;
          p_theme: string;
          p_title: string;
        };
        Returns: string;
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
      create_support_attachment: {
        Args: { p_mime: string; p_name: string; p_size: number; p_ticket: string };
        Returns: Json;
      };
      create_support_ticket: { Args: { p_body: string; p_subject: string; p_topic: string }; Returns: string };
      current_family_impulse: {
        Args: { p_locale?: string };
        Returns: {
          body: string;
          id: string;
          title: string;
        }[];
      };
      decide_join_request: { Args: { p_approve: boolean; p_membership: string }; Returns: string };
      decide_project_idea: { Args: { p_accept: boolean; p_idea: string; p_note: string }; Returns: string };
      decide_project_partnership: {
        Args: { p_approve: boolean; p_lead?: string; p_partnership: string; p_side: string };
        Returns: string;
      };
      delete_class: { Args: { p_class: string; p_confirm_name: string }; Returns: undefined };
      delete_comment: { Args: { p_comment: string }; Returns: undefined };
      delete_event: { Args: { p_id: string }; Returns: undefined };
      delete_family_impulse: { Args: { p_id: string }; Returns: undefined };
      delete_milestone: { Args: { p_milestone: string }; Returns: undefined };
      delete_post: { Args: { p_post: string }; Returns: undefined };
      delete_project: { Args: { p_confirm_title: string; p_project: string }; Returns: undefined };
      delete_project_comment: { Args: { p_comment: string }; Returns: undefined };
      delete_project_material: { Args: { p_material: string }; Returns: undefined };
      delete_project_result: { Args: { p_result: string }; Returns: undefined };
      delete_project_task: { Args: { p_task: string }; Returns: undefined };
      delete_project_team: { Args: { p_team: string }; Returns: undefined };
      delete_push_subscription: { Args: { p_endpoint?: string }; Returns: undefined };
      delete_survey: { Args: { p_id: string }; Returns: undefined };
      demo_showcase_login: { Args: { p_role: string }; Returns: string };
      dismiss_ai_flag: { Args: { p_id: string; p_type: string }; Returns: undefined };
      end_project_partnership: { Args: { p_partnership: string }; Returns: undefined };
      enroll_created_student: { Args: { p_class: string; p_student: string }; Returns: string };
      event_calendar: {
        Args: { p_from: string; p_to: string };
        Returns: {
          can_manage: boolean;
          capacity: number;
          category: string;
          class_name: string;
          ends_at: string;
          id: string;
          is_registered: boolean;
          location: string;
          meeting_url: string;
          registered_count: number;
          registration: string;
          school_name: string;
          scope: string;
          starts_at: string;
          status: string;
          title: string;
        }[];
      };
      event_detail: { Args: { p_id: string }; Returns: Json };
      event_participants: {
        Args: { p_id: string };
        Returns: {
          name: string;
          registered_at: string;
          role: string;
        }[];
      };
      feedback_inbox: {
        Args: { p_locale?: string; p_status?: string; p_target_type?: string };
        Returns: {
          author_role: string;
          body: string;
          created_on: string;
          id: string;
          is_demo: boolean;
          kind: string;
          program_title: string;
          rating: number;
          status: string;
          target_id: string;
          target_title: string;
          target_type: string;
        }[];
      };
      finish_delivery: { Args: { p_error?: string; p_id: string; p_ok: boolean }; Returns: undefined };
      group_feed: {
        Args: { p_before?: string; p_category?: string; p_group: string; p_limit?: number };
        Returns: {
          author_id: string;
          author_kind: string;
          author_name: string;
          body: string;
          category_key: string;
          comment_count: number;
          created_at: string;
          edited_at: string;
          group_id: string;
          id: string;
          is_anonymous: boolean;
          is_mine: boolean;
          my_reaction: string;
          pinned_at: string;
          poll: Json;
          reactions: Json;
          saved: boolean;
          status: string;
        }[];
      };
      group_members: {
        Args: { p_group: string };
        Returns: {
          account_kind: string;
          display_name: string;
          user_id: string;
        }[];
      };
      hide_post: { Args: { p_post: string }; Returns: undefined };
      ignore_purchase_event: { Args: { p_id: string }; Returns: undefined };
      ingest_purchase_event: {
        Args: {
          p_email: string;
          p_event_type: string;
          p_external_id: string;
          p_months?: number;
          p_occurred_at?: string;
          p_product_ref: string;
          p_provider: string;
          p_purchase_ref: string;
        };
        Returns: Json;
      };
      integration_products: {
        Args: Record<PropertyKey, never>;
        Returns: {
          id: string;
          is_published: boolean;
          key: string;
          product_ref: string;
          title: Json;
        }[];
      };
      invite_partner_school: { Args: { p_project: string; p_school: string }; Returns: string };
      is_demo_showcase: { Args: Record<PropertyKey, never>; Returns: boolean };
      leave_conversation: { Args: { p_conversation: string }; Returns: undefined };
      lift_restriction: { Args: { p_restriction: string }; Returns: undefined };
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
      managed_surveys: {
        Args: Record<PropertyKey, never>;
        Returns: {
          audience: string[];
          class_name: string;
          closes_at: string;
          created_at: string;
          id: string;
          is_anonymous: boolean;
          is_mine: boolean;
          opens_at: string;
          recurrence: string;
          responses_current: number;
          responses_total: number;
          school_name: string;
          scope: string;
          status: string;
          title: string;
        }[];
      };
      mark_conversation_read: { Args: { p_conversation: string }; Returns: undefined };
      mark_notices_read: { Args: Record<PropertyKey, never>; Returns: undefined };
      mark_notifications_read: { Args: { p_ids?: string[] }; Returns: number };
      message_contacts: {
        Args: Record<PropertyKey, never>;
        Returns: {
          context: string;
          display_name: string;
          relation: string;
          user_id: string;
        }[];
      };
      moderate_content: {
        Args: { p_action: string; p_id: string; p_reason?: string; p_type: string };
        Returns: undefined;
      };
      moderate_message: { Args: { p_action: string; p_message: string; p_reason?: string }; Returns: undefined };
      moderate_project_comment: { Args: { p_action: string; p_comment: string }; Returns: undefined };
      moderation_queue: {
        Args: Record<PropertyKey, never>;
        Returns: {
          author_name: string;
          body: string;
          created_at: string;
          group_id: string;
          group_kind: string;
          group_title: string;
          id: string;
          is_anonymous: boolean;
          post_id: string;
          target_type: string;
        }[];
      };
      moderation_reports: {
        Args: Record<PropertyKey, never>;
        Returns: {
          author_name: string;
          body: string;
          can_reveal: boolean;
          context_title: string;
          conversation_kind: string;
          created_at: string;
          group_id: string;
          group_kind: string;
          is_anonymous: boolean;
          note: string;
          post_id: string;
          reason: string;
          report_id: string;
          same_target_reports: number;
          target_id: string;
          target_status: string;
          target_type: string;
        }[];
      };
      moderation_restrictions: {
        Args: Record<PropertyKey, never>;
        Returns: {
          can_lift: boolean;
          created_at: string;
          display_name: string;
          id: string;
          reason: string;
          until: string;
          user_id: string;
        }[];
      };
      move_student: { Args: { p_membership: string; p_target_class: string }; Returns: string };
      my_achievements: { Args: Record<PropertyKey, never>; Returns: Json };
      my_blocks: {
        Args: Record<PropertyKey, never>;
        Returns: {
          created_at: string;
          display_name: string;
          user_id: string;
        }[];
      };
      my_children: { Args: { p_locale?: string }; Returns: Json };
      my_community_status: { Args: Record<PropertyKey, never>; Returns: Json };
      my_conversations: {
        Args: { p_conversation?: string };
        Returns: {
          can_send: boolean;
          id: string;
          kind: string;
          last_message_at: string;
          last_message_preview: string;
          other_user_id: string;
          school_name: string;
          title: string;
          unread: number;
        }[];
      };
      my_event_reminders: {
        Args: Record<PropertyKey, never>;
        Returns: {
          id: string;
          starts_at: string;
          status: string;
          title: string;
        }[];
      };
      my_groups: {
        Args: { p_group?: string };
        Returns: {
          allow_anonymous: boolean;
          can_moderate: boolean;
          description: string;
          id: string;
          kind: string;
          last_activity_at: string;
          moderation_mode: string;
          post_count: number;
          posting_enabled: boolean;
          school_name: string;
          title: string;
        }[];
      };
      my_learning_stats: { Args: { p_tz?: string }; Returns: Json };
      my_notices: {
        Args: Record<PropertyKey, never>;
        Returns: {
          created_at: string;
          group_id: string;
          group_title: string;
          id: string;
          kind: string;
          post_id: string;
          read_at: string;
          target_type: string;
          until: string;
        }[];
      };
      my_notification_settings: { Args: Record<PropertyKey, never>; Returns: Json };
      my_notifications: {
        Args: { p_before?: string; p_limit?: number };
        Returns: {
          created_at: string;
          id: string;
          kind: string;
          link: string;
          params: Json;
          read_at: string;
        }[];
      };
      my_organizer_scopes: { Args: { p_kind: string }; Returns: Json };
      my_parent_viewers: {
        Args: Record<PropertyKey, never>;
        Returns: {
          link_id: string;
          linked_on: string;
          name: string;
        }[];
      };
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
      my_project_contexts: { Args: Record<PropertyKey, never>; Returns: Json };
      my_project_ideas: {
        Args: Record<PropertyKey, never>;
        Returns: {
          class_name: string;
          created_at: string;
          description: string;
          id: string;
          note: string;
          project_id: string;
          status: string;
          title: string;
        }[];
      };
      my_projects: {
        Args: Record<PropertyKey, never>;
        Returns: {
          class_name: string;
          ends_on: string;
          id: string;
          is_owner_school: boolean;
          my_open_tasks: number;
          partner_count: number;
          role: string;
          school_name: string;
          status: string;
          tasks_done: number;
          tasks_total: number;
          theme: string;
          title: string;
          updated_at: string;
        }[];
      };
      my_registered_events: {
        Args: { p_from?: string };
        Returns: {
          description: string;
          ends_at: string;
          id: string;
          location: string;
          meeting_url: string;
          starts_at: string;
          status: string;
          title: string;
          updated_at: string;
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
      my_support_tickets: {
        Args: Record<PropertyKey, never>;
        Returns: {
          created_at: string;
          has_staff_reply: boolean;
          id: string;
          last_activity_at: string;
          status: string;
          subject: string;
          topic: string;
        }[];
      };
      my_surveys: {
        Args: Record<PropertyKey, never>;
        Returns: {
          answered: boolean;
          closes_at: string;
          description: string;
          id: string;
          is_anonymous: boolean;
          question_count: number;
          recurrence: string;
          title: string;
        }[];
      };
      notification_unread_count: { Args: Record<PropertyKey, never>; Returns: number };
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
      parent_materials: {
        Args: { p_child: string; p_locale?: string };
        Returns: {
          content_id: string;
          has_media: boolean;
          kind: string;
          module_is_placeholder: boolean;
          module_position: number;
          module_title: string;
          program_id: string;
          program_title: string;
          title: string;
        }[];
      };
      partner_lead_candidates: {
        Args: { p_partnership: string };
        Returns: {
          name: string;
          user_id: string;
        }[];
      };
      partner_school_options: {
        Args: { p_project: string };
        Returns: {
          id: string;
          name: string;
        }[];
      };
      pending_project_partnerships: {
        Args: Record<PropertyKey, never>;
        Returns: {
          created_at: string;
          id: string;
          owner_approved: boolean;
          owner_school: string;
          partner_school: string;
          partner_school_id: string;
          project_description: string;
          project_goals: string;
          project_id: string;
          project_title: string;
          side: string;
        }[];
      };
      post_comments: {
        Args: { p_post: string };
        Returns: {
          author_id: string;
          author_kind: string;
          author_name: string;
          body: string;
          created_at: string;
          edited_at: string;
          id: string;
          is_anonymous: boolean;
          is_mine: boolean;
          status: string;
        }[];
      };
      post_detail: {
        Args: { p_post: string };
        Returns: {
          author_id: string;
          author_kind: string;
          author_name: string;
          body: string;
          category_key: string;
          comment_count: number;
          created_at: string;
          edited_at: string;
          group_id: string;
          id: string;
          is_anonymous: boolean;
          is_mine: boolean;
          my_reaction: string;
          pinned_at: string;
          poll: Json;
          reactions: Json;
          saved: boolean;
          status: string;
        }[];
      };
      program_cover: {
        Args: { p_program: string };
        Returns: {
          mime_type: string;
          storage_path: string;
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
      project_comments: {
        Args: { p_project: string; p_task?: string };
        Returns: {
          author_name: string;
          author_school: string;
          body: string;
          can_delete: boolean;
          can_moderate: boolean;
          created_at: string;
          id: string;
          is_me: boolean;
          is_update: boolean;
          status: string;
          task_id: string;
        }[];
      };
      project_detail: { Args: { p_project: string }; Returns: Json };
      project_member_candidates: {
        Args: { p_project: string };
        Returns: {
          class_name: string;
          kind: string;
          name: string;
          user_id: string;
        }[];
      };
      project_results: {
        Args: { p_project: string };
        Returns: {
          can_edit: boolean;
          id: string;
          kind: string;
          sections: Json;
          status: string;
          summary: string;
          team_id: string;
          team_name: string;
          title: string;
          updated_at: string;
          visibility: string;
        }[];
      };
      purchase_event_log: {
        Args: { p_status?: string };
        Returns: {
          attempts: number;
          buyer: string;
          error: string;
          event_type: string;
          external_id: string;
          id: string;
          license_id: string;
          processed_at: string;
          product_key: string;
          product_ref: string;
          provider: string;
          purchase_ref: string;
          received_at: string;
          status: string;
        }[];
      };
      push_targets: {
        Args: { p_user: string };
        Returns: {
          auth: string;
          endpoint: string;
          p256dh: string;
        }[];
      };
      rate_limit_hit: {
        Args: { p_bucket: string; p_max: number; p_subject: string; p_window_seconds: number };
        Returns: boolean;
      };
      record_ai_flags: { Args: { p_categories: string[]; p_id: string; p_type: string }; Returns: undefined };
      record_progress: {
        Args: { p_completed?: boolean; p_content: string; p_position_seconds?: number };
        Returns: Json;
      };
      redeem_invitation: { Args: { p_code: string }; Returns: Json };
      redeem_license_code: { Args: { p_code: string }; Returns: Json };
      redeem_parent_link_code: { Args: { p_code: string }; Returns: Json };
      register_event: { Args: { p_id: string; p_remind?: number }; Returns: undefined };
      register_student_join: { Args: { p_code_id: string; p_student: string }; Returns: Json };
      remove_project_member: { Args: { p_project: string; p_user: string }; Returns: undefined };
      remove_push_endpoint: { Args: { p_endpoint: string }; Returns: undefined };
      remove_student_from_class: { Args: { p_membership: string }; Returns: undefined };
      report_content: { Args: { p_id: string; p_note?: string; p_reason: string; p_type: string }; Returns: string };
      reset_progress: { Args: { p_content: string }; Returns: undefined };
      resolve_report: {
        Args: { p_action?: string; p_note?: string; p_report: string; p_status: string };
        Returns: undefined;
      };
      restrict_user: { Args: { p_days: number; p_reason: string; p_user: string }; Returns: string };
      result_detail: { Args: { p_result: string }; Returns: Json };
      retry_purchase_event: { Args: { p_id: string }; Returns: string };
      reveal_author: {
        Args: { p_reason: string; p_report: string };
        Returns: {
          account_kind: string;
          display_name: string;
          schools: string[];
          user_id: string;
        }[];
      };
      revoke_access_code: { Args: { p_code_id: string }; Returns: undefined };
      revoke_parent_link: { Args: { p_link: string }; Returns: undefined };
      revoke_share: { Args: { p_share: string }; Returns: undefined };
      run_scheduled_jobs: { Args: Record<PropertyKey, never>; Returns: Json };
      save_event: {
        Args: {
          p_audience: string[];
          p_capacity: number;
          p_category: string;
          p_class: string;
          p_description: string;
          p_ends: string;
          p_id: string;
          p_location: string;
          p_meeting_url: string;
          p_registration: string;
          p_registration_closes: string;
          p_school: string;
          p_scope: string;
          p_starts: string;
          p_title: string;
        };
        Returns: string;
      };
      save_exercise_response: { Args: { p_answer: Json; p_exercise: string }; Returns: string };
      save_family_impulse: {
        Args: {
          p_active_from?: string;
          p_active_until?: string;
          p_body: string;
          p_id: string;
          p_locale: string;
          p_status: string;
          p_title: string;
        };
        Returns: string;
      };
      save_milestone: {
        Args: { p_due: string; p_milestone: string; p_project: string; p_title: string };
        Returns: string;
      };
      save_project_material: {
        Args: { p_material: string; p_note: string; p_project: string; p_title: string; p_url: string };
        Returns: string;
      };
      save_project_result: {
        Args: {
          p_kind: string;
          p_project: string;
          p_result: string;
          p_sections: Json;
          p_summary: string;
          p_team: string;
          p_title: string;
        };
        Returns: string;
      };
      save_project_task: {
        Args: {
          p_assignee: string;
          p_description: string;
          p_due: string;
          p_milestone: string;
          p_project: string;
          p_task: string;
          p_team: string;
          p_title: string;
        };
        Returns: string;
      };
      save_project_team: { Args: { p_name: string; p_project: string; p_team: string }; Returns: string };
      save_push_subscription: { Args: { p_auth: string; p_endpoint: string; p_p256dh: string }; Returns: undefined };
      save_survey: {
        Args: {
          p_anonymous: boolean;
          p_audience: string[];
          p_class: string;
          p_closes: string;
          p_description: string;
          p_id: string;
          p_opens: string;
          p_questions: Json;
          p_recurrence: string;
          p_school: string;
          p_scope: string;
          p_title: string;
        };
        Returns: string;
      };
      saved_posts: {
        Args: Record<PropertyKey, never>;
        Returns: {
          author_id: string;
          author_kind: string;
          author_name: string;
          body: string;
          category_key: string;
          comment_count: number;
          created_at: string;
          edited_at: string;
          group_id: string;
          id: string;
          is_anonymous: boolean;
          is_mine: boolean;
          my_reaction: string;
          pinned_at: string;
          poll: Json;
          reactions: Json;
          saved: boolean;
          status: string;
        }[];
      };
      send_admin_notice: {
        Args: { p_body: string; p_roles: string[]; p_school: string; p_title: string };
        Returns: number;
      };
      send_message: { Args: { p_body: string; p_conversation: string }; Returns: string };
      set_class_archived: { Args: { p_archived: boolean; p_class: string }; Returns: undefined };
      set_class_product: { Args: { p_class: string; p_enabled: boolean; p_license: string }; Returns: undefined };
      set_event_reminder: { Args: { p_id: string; p_remind: number }; Returns: undefined };
      set_event_status: { Args: { p_id: string; p_status: string }; Returns: undefined };
      set_feedback_status: { Args: { p_id: string; p_status: string }; Returns: undefined };
      set_group_members: { Args: { p_group: string; p_members: string[] }; Returns: undefined };
      set_member_team: { Args: { p_project: string; p_team: string; p_user: string }; Returns: undefined };
      set_milestone_done: { Args: { p_done: boolean; p_milestone: string }; Returns: undefined };
      set_notification_setting: {
        Args: { p_category: string; p_email: boolean; p_in_app: boolean; p_push: boolean };
        Returns: undefined;
      };
      set_product_ref: { Args: { p_product: string; p_ref: string }; Returns: undefined };
      set_project_status: { Args: { p_project: string; p_status: string }; Returns: undefined };
      set_reaction: { Args: { p_kind: string; p_post: string }; Returns: undefined };
      set_result_status: { Args: { p_result: string; p_status: string }; Returns: undefined };
      set_school_communication: {
        Args: { p_community: boolean; p_messaging: boolean; p_school: string; p_student_direct: boolean };
        Returns: undefined;
      };
      set_student_access: { Args: { p_enabled: boolean; p_student: string }; Returns: undefined };
      set_survey_status: { Args: { p_id: string; p_status: string }; Returns: undefined };
      set_task_status: { Args: { p_status: string; p_task: string }; Returns: undefined };
      share_entry: { Args: { p_entry: string; p_teacher: string; p_type: string }; Returns: string };
      share_project_result: { Args: { p_result: string; p_visibility: string }; Returns: undefined };
      shared_results: {
        Args: Record<PropertyKey, never>;
        Returns: {
          id: string;
          kind: string;
          project_title: string;
          shared_at: string;
          summary: string;
          team_name: string;
          theme: string;
          title: string;
          visibility: string;
        }[];
      };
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
      start_direct_conversation: { Args: { p_user: string }; Returns: string };
      submit_feedback: {
        Args: { p_body: string; p_kind: string; p_rating: number; p_target_id: string; p_target_type: string };
        Returns: undefined;
      };
      submit_project_idea: { Args: { p_class: string; p_description: string; p_title: string }; Returns: string };
      submit_survey: { Args: { p_answers: Json; p_id: string }; Returns: undefined };
      support_attachment_path: {
        Args: { p_id: string };
        Returns: {
          mime_type: string;
          original_name: string;
          storage_path: string;
        }[];
      };
      support_attachment_ready: { Args: { p_id: string }; Returns: undefined };
      support_queue: {
        Args: { p_mine?: boolean; p_status?: string };
        Returns: {
          assignee_name: string;
          created_at: string;
          id: string;
          is_demo: boolean;
          last_activity_at: string;
          priority: string;
          requester_kind: string;
          requester_name: string;
          status: string;
          subject: string;
          topic: string;
          waiting_for_staff: boolean;
        }[];
      };
      support_staff: {
        Args: Record<PropertyKey, never>;
        Returns: {
          id: string;
          name: string;
        }[];
      };
      support_ticket_detail: { Args: { p_ticket: string }; Returns: Json };
      survey_export: {
        Args: { p_id: string; p_round: string };
        Returns: {
          answer: string;
          question: string;
          question_position: number;
          respondent: string;
          submitted_on: string;
        }[];
      };
      survey_form: { Args: { p_id: string }; Returns: Json };
      survey_results: { Args: { p_id: string; p_round?: string }; Returns: Json };
      toggle_save: { Args: { p_post: string }; Returns: boolean };
      transfer_class: { Args: { p_class: string; p_name: string; p_school_year: string }; Returns: string };
      unblock_user: { Args: { p_user: string }; Returns: undefined };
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
      update_group: {
        Args: {
          p_allow_anonymous: boolean;
          p_archived?: boolean;
          p_description: string;
          p_group: string;
          p_moderation_mode: string;
          p_posting_enabled: boolean;
          p_title: string;
        };
        Returns: undefined;
      };
      update_post: { Args: { p_body: string; p_category: string; p_post: string }; Returns: Json };
      update_project: {
        Args: {
          p_description: string;
          p_ends: string;
          p_goals: string;
          p_project: string;
          p_starts: string;
          p_theme: string;
          p_title: string;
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
      update_support_ticket: {
        Args: { p_assignee: string; p_priority: string; p_status: string; p_ticket: string };
        Returns: undefined;
      };
      vote_poll: { Args: { p_option: number; p_post: string }; Returns: undefined };
      withdraw_project_idea: { Args: { p_idea: string }; Returns: undefined };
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
