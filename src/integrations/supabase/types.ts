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
    PostgrestVersion: "14.5"
  }
  public: {
    Tables: {
      calendar_events: {
        Row: {
          all_day: boolean
          color: string | null
          created_at: string
          description: string | null
          ends_at: string
          google_etag: string | null
          google_event_id: string | null
          id: string
          kind: Database["public"]["Enums"]["calendar_event_kind"]
          last_synced_at: string | null
          starts_at: string
          subject_id: string | null
          sync_status: Database["public"]["Enums"]["sync_status"]
          title: string
          updated_at: string
          user_id: string
        }
        Insert: {
          all_day?: boolean
          color?: string | null
          created_at?: string
          description?: string | null
          ends_at: string
          google_etag?: string | null
          google_event_id?: string | null
          id?: string
          kind?: Database["public"]["Enums"]["calendar_event_kind"]
          last_synced_at?: string | null
          starts_at: string
          subject_id?: string | null
          sync_status?: Database["public"]["Enums"]["sync_status"]
          title: string
          updated_at?: string
          user_id: string
        }
        Update: {
          all_day?: boolean
          color?: string | null
          created_at?: string
          description?: string | null
          ends_at?: string
          google_etag?: string | null
          google_event_id?: string | null
          id?: string
          kind?: Database["public"]["Enums"]["calendar_event_kind"]
          last_synced_at?: string | null
          starts_at?: string
          subject_id?: string | null
          sync_status?: Database["public"]["Enums"]["sync_status"]
          title?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "calendar_events_subject_id_fkey"
            columns: ["subject_id"]
            isOneToOne: false
            referencedRelation: "subjects"
            referencedColumns: ["id"]
          },
        ]
      }
      daily_review_log: {
        Row: {
          created_at: string
          id: string
          review_date: string
          reviews_count: number
          updated_at: string
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          review_date: string
          reviews_count?: number
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          review_date?: string
          reviews_count?: number
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      feedback: {
        Row: {
          category: string
          created_at: string
          email: string | null
          email_error: string | null
          email_status: string
          id: string
          message: string
          rating: number | null
          subject: string | null
          updated_at: string
          user_id: string
        }
        Insert: {
          category?: string
          created_at?: string
          email?: string | null
          email_error?: string | null
          email_status?: string
          id?: string
          message: string
          rating?: number | null
          subject?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          category?: string
          created_at?: string
          email?: string | null
          email_error?: string | null
          email_status?: string
          id?: string
          message?: string
          rating?: number | null
          subject?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      flashcard_reviews: {
        Row: {
          card_key: string
          created_at: string
          due_at: string
          ease: number
          id: string
          interval_days: number
          lapses: number
          last_rating: string | null
          last_reviewed_at: string | null
          repetitions: number
          study_set_id: string
          updated_at: string
          user_id: string
        }
        Insert: {
          card_key: string
          created_at?: string
          due_at?: string
          ease?: number
          id?: string
          interval_days?: number
          lapses?: number
          last_rating?: string | null
          last_reviewed_at?: string | null
          repetitions?: number
          study_set_id: string
          updated_at?: string
          user_id: string
        }
        Update: {
          card_key?: string
          created_at?: string
          due_at?: string
          ease?: number
          id?: string
          interval_days?: number
          lapses?: number
          last_rating?: string | null
          last_reviewed_at?: string | null
          repetitions?: number
          study_set_id?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "flashcard_reviews_study_set_id_fkey"
            columns: ["study_set_id"]
            isOneToOne: false
            referencedRelation: "study_sets"
            referencedColumns: ["id"]
          },
        ]
      }
      google_calendar_tokens: {
        Row: {
          access_token_enc: string | null
          calendar_id: string
          channel_expires_at: string | null
          channel_id: string | null
          created_at: string
          expires_at: string | null
          google_user_email: string | null
          granted_scopes: string | null
          id: string
          last_auto_sync_at: string | null
          last_synced_at: string | null
          refresh_token_enc: string | null
          resource_id: string | null
          revoked_at: string | null
          sync_frequency: string
          sync_token: string | null
          updated_at: string
          user_id: string
        }
        Insert: {
          access_token_enc?: string | null
          calendar_id?: string
          channel_expires_at?: string | null
          channel_id?: string | null
          created_at?: string
          expires_at?: string | null
          google_user_email?: string | null
          granted_scopes?: string | null
          id?: string
          last_auto_sync_at?: string | null
          last_synced_at?: string | null
          refresh_token_enc?: string | null
          resource_id?: string | null
          revoked_at?: string | null
          sync_frequency?: string
          sync_token?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          access_token_enc?: string | null
          calendar_id?: string
          channel_expires_at?: string | null
          channel_id?: string | null
          created_at?: string
          expires_at?: string | null
          google_user_email?: string | null
          granted_scopes?: string | null
          id?: string
          last_auto_sync_at?: string | null
          last_synced_at?: string | null
          refresh_token_enc?: string | null
          resource_id?: string | null
          revoked_at?: string | null
          sync_frequency?: string
          sync_token?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      google_oauth_states: {
        Row: {
          created_at: string
          expires_at: string
          state: string
          user_id: string
        }
        Insert: {
          created_at?: string
          expires_at?: string
          state: string
          user_id: string
        }
        Update: {
          created_at?: string
          expires_at?: string
          state?: string
          user_id?: string
        }
        Relationships: []
      }
      lifetime_cards: {
        Row: {
          created_at: string
          display_name: string | null
          id: string
          plan: string
          purchased_at: string
          slug: string
          updated_at: string
          user_id: string
        }
        Insert: {
          created_at?: string
          display_name?: string | null
          id?: string
          plan?: string
          purchased_at?: string
          slug: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          display_name?: string | null
          id?: string
          plan?: string
          purchased_at?: string
          slug?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      mcq_attempts: {
        Row: {
          attempted_at: string
          correct_index: number
          id: string
          is_correct: boolean
          note_id: string
          picked_index: number
          question_hash: string
          question_index: number
          question_text: string
          study_set_id: string
          user_id: string
        }
        Insert: {
          attempted_at?: string
          correct_index: number
          id?: string
          is_correct: boolean
          note_id: string
          picked_index: number
          question_hash: string
          question_index: number
          question_text: string
          study_set_id: string
          user_id: string
        }
        Update: {
          attempted_at?: string
          correct_index?: number
          id?: string
          is_correct?: boolean
          note_id?: string
          picked_index?: number
          question_hash?: string
          question_index?: number
          question_text?: string
          study_set_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "mcq_attempts_note_id_fkey"
            columns: ["note_id"]
            isOneToOne: false
            referencedRelation: "notes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "mcq_attempts_study_set_id_fkey"
            columns: ["study_set_id"]
            isOneToOne: false
            referencedRelation: "study_sets"
            referencedColumns: ["id"]
          },
        ]
      }
      note_chat_messages: {
        Row: {
          content: string
          created_at: string
          id: string
          note_id: string
          role: string
          search_tsv: unknown
          user_id: string
        }
        Insert: {
          content?: string
          created_at?: string
          id?: string
          note_id: string
          role: string
          search_tsv?: unknown
          user_id: string
        }
        Update: {
          content?: string
          created_at?: string
          id?: string
          note_id?: string
          role?: string
          search_tsv?: unknown
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "note_chat_messages_note_id_fkey"
            columns: ["note_id"]
            isOneToOne: false
            referencedRelation: "notes"
            referencedColumns: ["id"]
          },
        ]
      }
      note_sources: {
        Row: {
          content: string | null
          created_at: string
          file_name: string | null
          file_path: string | null
          file_size: number | null
          id: string
          note_id: string
          position: number
          source_type: string
          title: string
          updated_at: string
          url: string | null
          user_id: string
        }
        Insert: {
          content?: string | null
          created_at?: string
          file_name?: string | null
          file_path?: string | null
          file_size?: number | null
          id?: string
          note_id: string
          position?: number
          source_type: string
          title: string
          updated_at?: string
          url?: string | null
          user_id: string
        }
        Update: {
          content?: string | null
          created_at?: string
          file_name?: string | null
          file_path?: string | null
          file_size?: number | null
          id?: string
          note_id?: string
          position?: number
          source_type?: string
          title?: string
          updated_at?: string
          url?: string | null
          user_id?: string
        }
        Relationships: []
      }
      notes: {
        Row: {
          content: string | null
          created_at: string
          file_name: string | null
          file_path: string | null
          file_size: number | null
          id: string
          search_tsv: unknown
          source_type: string
          study_mode: string
          subject_id: string | null
          summary: string | null
          title: string
          updated_at: string
          user_id: string
        }
        Insert: {
          content?: string | null
          created_at?: string
          file_name?: string | null
          file_path?: string | null
          file_size?: number | null
          id?: string
          search_tsv?: unknown
          source_type?: string
          study_mode?: string
          subject_id?: string | null
          summary?: string | null
          title: string
          updated_at?: string
          user_id: string
        }
        Update: {
          content?: string | null
          created_at?: string
          file_name?: string | null
          file_path?: string | null
          file_size?: number | null
          id?: string
          search_tsv?: unknown
          source_type?: string
          study_mode?: string
          subject_id?: string | null
          summary?: string | null
          title?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "notes_subject_id_fkey"
            columns: ["subject_id"]
            isOneToOne: false
            referencedRelation: "subjects"
            referencedColumns: ["id"]
          },
        ]
      }
      paddle_events: {
        Row: {
          diagnostics: Json
          event_id: string
          event_type: string
          payload: Json
          processed_at: string
          user_id: string | null
        }
        Insert: {
          diagnostics?: Json
          event_id: string
          event_type: string
          payload: Json
          processed_at?: string
          user_id?: string | null
        }
        Update: {
          diagnostics?: Json
          event_id?: string
          event_type?: string
          payload?: Json
          processed_at?: string
          user_id?: string | null
        }
        Relationships: []
      }
      profiles: {
        Row: {
          avatar_url: string | null
          bg_enabled: boolean
          bg_intensity: number
          bg_palette: string
          created_at: string
          dashboard_layout: Json
          display_name: string | null
          email: string | null
          first_name: string | null
          id: string
          is_premium: boolean
          last_name: string | null
          notes_shortcuts: Json
          onboarded: boolean
          paddle_customer_id: string | null
          paddle_subscription_id: string | null
          plan: string | null
          plan_streak_best: number
          plan_streak_current: number
          plan_streak_last_day: string | null
          premium_until: string | null
          trial_expires_at: string | null
          trial_started_at: string | null
          updated_at: string
          user_id: string
          user_type: string | null
        }
        Insert: {
          avatar_url?: string | null
          bg_enabled?: boolean
          bg_intensity?: number
          bg_palette?: string
          created_at?: string
          dashboard_layout?: Json
          display_name?: string | null
          email?: string | null
          first_name?: string | null
          id?: string
          is_premium?: boolean
          last_name?: string | null
          notes_shortcuts?: Json
          onboarded?: boolean
          paddle_customer_id?: string | null
          paddle_subscription_id?: string | null
          plan?: string | null
          plan_streak_best?: number
          plan_streak_current?: number
          plan_streak_last_day?: string | null
          premium_until?: string | null
          trial_expires_at?: string | null
          trial_started_at?: string | null
          updated_at?: string
          user_id: string
          user_type?: string | null
        }
        Update: {
          avatar_url?: string | null
          bg_enabled?: boolean
          bg_intensity?: number
          bg_palette?: string
          created_at?: string
          dashboard_layout?: Json
          display_name?: string | null
          email?: string | null
          first_name?: string | null
          id?: string
          is_premium?: boolean
          last_name?: string | null
          notes_shortcuts?: Json
          onboarded?: boolean
          paddle_customer_id?: string | null
          paddle_subscription_id?: string | null
          plan?: string | null
          plan_streak_best?: number
          plan_streak_current?: number
          plan_streak_last_day?: string | null
          premium_until?: string | null
          trial_expires_at?: string | null
          trial_started_at?: string | null
          updated_at?: string
          user_id?: string
          user_type?: string | null
        }
        Relationships: []
      }
      promo_codes: {
        Row: {
          code: string
          created_at: string
          created_by: string
          days_granted: number
          expires_at: string | null
          id: string
          max_redemptions: number
          notes: string | null
          updated_at: string
        }
        Insert: {
          code: string
          created_at?: string
          created_by: string
          days_granted: number
          expires_at?: string | null
          id?: string
          max_redemptions: number
          notes?: string | null
          updated_at?: string
        }
        Update: {
          code?: string
          created_at?: string
          created_by?: string
          days_granted?: number
          expires_at?: string | null
          id?: string
          max_redemptions?: number
          notes?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      promo_redemptions: {
        Row: {
          days_granted: number
          id: string
          premium_until_after: string
          promo_code_id: string
          redeemed_at: string
          user_id: string
        }
        Insert: {
          days_granted: number
          id?: string
          premium_until_after: string
          promo_code_id: string
          redeemed_at?: string
          user_id: string
        }
        Update: {
          days_granted?: number
          id?: string
          premium_until_after?: string
          promo_code_id?: string
          redeemed_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "promo_redemptions_promo_code_id_fkey"
            columns: ["promo_code_id"]
            isOneToOne: false
            referencedRelation: "promo_codes"
            referencedColumns: ["id"]
          },
        ]
      }
      quiz_share_attempts: {
        Row: {
          attempted_at: string
          attempter_user_id: string | null
          display_name: string | null
          fingerprint: string | null
          id: string
          score_correct: number
          score_total: number
          share_id: string
        }
        Insert: {
          attempted_at?: string
          attempter_user_id?: string | null
          display_name?: string | null
          fingerprint?: string | null
          id?: string
          score_correct?: number
          score_total?: number
          share_id: string
        }
        Update: {
          attempted_at?: string
          attempter_user_id?: string | null
          display_name?: string | null
          fingerprint?: string | null
          id?: string
          score_correct?: number
          score_total?: number
          share_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "quiz_share_attempts_share_id_fkey"
            columns: ["share_id"]
            isOneToOne: false
            referencedRelation: "quiz_shares"
            referencedColumns: ["id"]
          },
        ]
      }
      quiz_shares: {
        Row: {
          allow_retake: boolean
          created_at: string
          hide_watermark: boolean
          id: string
          is_premium_at_share: boolean
          note_id: string | null
          payload: Json
          public_slug: string
          score_correct: number
          score_total: number
          study_set_id: string
          taken_at: string
          title: string | null
          updated_at: string
          user_id: string
        }
        Insert: {
          allow_retake?: boolean
          created_at?: string
          hide_watermark?: boolean
          id?: string
          is_premium_at_share?: boolean
          note_id?: string | null
          payload?: Json
          public_slug: string
          score_correct?: number
          score_total?: number
          study_set_id: string
          taken_at?: string
          title?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          allow_retake?: boolean
          created_at?: string
          hide_watermark?: boolean
          id?: string
          is_premium_at_share?: boolean
          note_id?: string | null
          payload?: Json
          public_slug?: string
          score_correct?: number
          score_total?: number
          study_set_id?: string
          taken_at?: string
          title?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "quiz_shares_note_id_fkey"
            columns: ["note_id"]
            isOneToOne: false
            referencedRelation: "notes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "quiz_shares_study_set_id_fkey"
            columns: ["study_set_id"]
            isOneToOne: false
            referencedRelation: "study_sets"
            referencedColumns: ["id"]
          },
        ]
      }
      referral_codes: {
        Row: {
          code: string
          created_at: string
          user_id: string
        }
        Insert: {
          code: string
          created_at?: string
          user_id: string
        }
        Update: {
          code?: string
          created_at?: string
          user_id?: string
        }
        Relationships: []
      }
      referrals: {
        Row: {
          code: string
          created_at: string
          id: string
          premium_granted_until: string | null
          qualified_at: string | null
          referred_user_id: string
          referrer_user_id: string
          rewarded_at: string | null
          status: Database["public"]["Enums"]["referral_status"]
          updated_at: string
        }
        Insert: {
          code: string
          created_at?: string
          id?: string
          premium_granted_until?: string | null
          qualified_at?: string | null
          referred_user_id: string
          referrer_user_id: string
          rewarded_at?: string | null
          status?: Database["public"]["Enums"]["referral_status"]
          updated_at?: string
        }
        Update: {
          code?: string
          created_at?: string
          id?: string
          premium_granted_until?: string | null
          qualified_at?: string | null
          referred_user_id?: string
          referrer_user_id?: string
          rewarded_at?: string | null
          status?: Database["public"]["Enums"]["referral_status"]
          updated_at?: string
        }
        Relationships: []
      }
      solver_sessions: {
        Row: {
          answer: Json | null
          audio_path: string | null
          created_at: string
          error: string | null
          id: string
          image_path: string | null
          input_kind: Database["public"]["Enums"]["solver_input_kind"]
          model: string | null
          prompt: string | null
          user_id: string
        }
        Insert: {
          answer?: Json | null
          audio_path?: string | null
          created_at?: string
          error?: string | null
          id?: string
          image_path?: string | null
          input_kind: Database["public"]["Enums"]["solver_input_kind"]
          model?: string | null
          prompt?: string | null
          user_id: string
        }
        Update: {
          answer?: Json | null
          audio_path?: string | null
          created_at?: string
          error?: string | null
          id?: string
          image_path?: string | null
          input_kind?: Database["public"]["Enums"]["solver_input_kind"]
          model?: string | null
          prompt?: string | null
          user_id?: string
        }
        Relationships: []
      }
      study_plan_days: {
        Row: {
          completed: boolean
          completed_at: string | null
          created_at: string
          day_date: string
          id: string
          notes: string | null
          plan_id: string
          total_minutes: number
          updated_at: string
          user_id: string
        }
        Insert: {
          completed?: boolean
          completed_at?: string | null
          created_at?: string
          day_date: string
          id?: string
          notes?: string | null
          plan_id: string
          total_minutes?: number
          updated_at?: string
          user_id: string
        }
        Update: {
          completed?: boolean
          completed_at?: string | null
          created_at?: string
          day_date?: string
          id?: string
          notes?: string | null
          plan_id?: string
          total_minutes?: number
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "study_plan_days_plan_id_fkey"
            columns: ["plan_id"]
            isOneToOne: false
            referencedRelation: "study_plans"
            referencedColumns: ["id"]
          },
        ]
      }
      study_plan_generations: {
        Row: {
          created_at: string
          id: string
          kind: string
          model: string | null
          plan_id: string | null
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          kind?: string
          model?: string | null
          plan_id?: string | null
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          kind?: string
          model?: string | null
          plan_id?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "study_plan_generations_plan_id_fkey"
            columns: ["plan_id"]
            isOneToOne: false
            referencedRelation: "study_plans"
            referencedColumns: ["id"]
          },
        ]
      }
      study_plan_sessions: {
        Row: {
          calendar_event_id: string | null
          completed: boolean
          completed_at: string | null
          created_at: string
          day_id: string
          description: string | null
          id: string
          minutes: number
          plan_id: string
          position: number
          skipped: boolean
          subject: string
          task_id: string | null
          technique: Database["public"]["Enums"]["study_technique"]
          topic: string | null
          updated_at: string
          user_id: string
        }
        Insert: {
          calendar_event_id?: string | null
          completed?: boolean
          completed_at?: string | null
          created_at?: string
          day_id: string
          description?: string | null
          id?: string
          minutes?: number
          plan_id: string
          position?: number
          skipped?: boolean
          subject: string
          task_id?: string | null
          technique?: Database["public"]["Enums"]["study_technique"]
          topic?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          calendar_event_id?: string | null
          completed?: boolean
          completed_at?: string | null
          created_at?: string
          day_id?: string
          description?: string | null
          id?: string
          minutes?: number
          plan_id?: string
          position?: number
          skipped?: boolean
          subject?: string
          task_id?: string | null
          technique?: Database["public"]["Enums"]["study_technique"]
          topic?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "study_plan_sessions_calendar_event_id_fkey"
            columns: ["calendar_event_id"]
            isOneToOne: false
            referencedRelation: "calendar_events"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "study_plan_sessions_day_id_fkey"
            columns: ["day_id"]
            isOneToOne: false
            referencedRelation: "study_plan_days"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "study_plan_sessions_plan_id_fkey"
            columns: ["plan_id"]
            isOneToOne: false
            referencedRelation: "study_plans"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "study_plan_sessions_task_id_fkey"
            columns: ["task_id"]
            isOneToOne: false
            referencedRelation: "tasks"
            referencedColumns: ["id"]
          },
        ]
      }
      study_plans: {
        Row: {
          completion_pct: number
          created_at: string
          daily_minutes: number
          exam_date: string
          generation_meta: Json
          id: string
          intensity: Database["public"]["Enums"]["study_plan_intensity"]
          status: Database["public"]["Enums"]["study_plan_status"]
          study_days: number[]
          subjects: string[]
          title: string
          topics: Json
          updated_at: string
          user_id: string
        }
        Insert: {
          completion_pct?: number
          created_at?: string
          daily_minutes?: number
          exam_date: string
          generation_meta?: Json
          id?: string
          intensity?: Database["public"]["Enums"]["study_plan_intensity"]
          status?: Database["public"]["Enums"]["study_plan_status"]
          study_days?: number[]
          subjects?: string[]
          title: string
          topics?: Json
          updated_at?: string
          user_id: string
        }
        Update: {
          completion_pct?: number
          created_at?: string
          daily_minutes?: number
          exam_date?: string
          generation_meta?: Json
          id?: string
          intensity?: Database["public"]["Enums"]["study_plan_intensity"]
          status?: Database["public"]["Enums"]["study_plan_status"]
          study_days?: number[]
          subjects?: string[]
          title?: string
          topics?: Json
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      study_sets: {
        Row: {
          created_at: string
          id: string
          mode: string
          note_id: string
          payload: Json
          updated_at: string
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          mode: string
          note_id: string
          payload: Json
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          mode?: string
          note_id?: string
          payload?: Json
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "study_sets_note_id_fkey"
            columns: ["note_id"]
            isOneToOne: false
            referencedRelation: "notes"
            referencedColumns: ["id"]
          },
        ]
      }
      subjects: {
        Row: {
          color: string
          created_at: string
          emoji: string
          id: string
          name: string
          updated_at: string
          user_id: string
        }
        Insert: {
          color?: string
          created_at?: string
          emoji?: string
          id?: string
          name: string
          updated_at?: string
          user_id: string
        }
        Update: {
          color?: string
          created_at?: string
          emoji?: string
          id?: string
          name?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      tasks: {
        Row: {
          completed_at: string | null
          created_at: string
          due_at: string | null
          id: string
          notes: string | null
          position: number
          priority: Database["public"]["Enums"]["task_priority"]
          status: Database["public"]["Enums"]["task_status"]
          subject_id: string | null
          title: string
          updated_at: string
          user_id: string
        }
        Insert: {
          completed_at?: string | null
          created_at?: string
          due_at?: string | null
          id?: string
          notes?: string | null
          position?: number
          priority?: Database["public"]["Enums"]["task_priority"]
          status?: Database["public"]["Enums"]["task_status"]
          subject_id?: string | null
          title: string
          updated_at?: string
          user_id: string
        }
        Update: {
          completed_at?: string | null
          created_at?: string
          due_at?: string | null
          id?: string
          notes?: string | null
          position?: number
          priority?: Database["public"]["Enums"]["task_priority"]
          status?: Database["public"]["Enums"]["task_status"]
          subject_id?: string | null
          title?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "tasks_subject_id_fkey"
            columns: ["subject_id"]
            isOneToOne: false
            referencedRelation: "subjects"
            referencedColumns: ["id"]
          },
        ]
      }
      xp_events: {
        Row: {
          created_at: string
          delta: number
          id: string
          reason: string
          ref_id: string | null
          ref_table: string | null
          user_id: string
        }
        Insert: {
          created_at?: string
          delta: number
          id?: string
          reason: string
          ref_id?: string | null
          ref_table?: string | null
          user_id: string
        }
        Update: {
          created_at?: string
          delta?: number
          id?: string
          reason?: string
          ref_id?: string | null
          ref_table?: string | null
          user_id?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      activate_premium_trial: {
        Args: { _duration_minutes?: number }
        Returns: Json
      }
      admin_create_promo_code: {
        Args: {
          _code: string
          _days_granted: number
          _expires_at?: string
          _max_redemptions: number
          _notes?: string
        }
        Returns: Json
      }
      admin_delete_promo_code: { Args: { _id: string }; Returns: Json }
      admin_list_promo_codes: {
        Args: never
        Returns: {
          code: string
          created_at: string
          days_granted: number
          expires_at: string
          id: string
          max_redemptions: number
          notes: string
          redemptions_used: number
        }[]
      }
      admin_list_promo_redemptions: {
        Args: { _promo_code_id: string }
        Returns: {
          days_granted: number
          display_name: string
          email: string
          redeemed_at: string
          user_id: string
        }[]
      }
      award_xp: {
        Args: {
          _delta: number
          _reason: string
          _ref_id?: string
          _ref_table?: string
        }
        Returns: undefined
      }
      claim_referral: { Args: { _code: string }; Returns: Json }
      consume_premium_trial: { Args: { _reason?: string }; Returns: Json }
      generate_referral_code: { Args: never; Returns: string }
      get_my_referral_stats: { Args: never; Returns: Json }
      get_my_share_attempt: {
        Args: { _fingerprint?: string; _share_id: string }
        Returns: {
          attempted_at: string
          display_name: string
          id: string
          score_correct: number
          score_total: number
        }[]
      }
      get_public_lifetime_card: {
        Args: { _slug: string }
        Returns: {
          display_name: string
          plan: string
          purchased_at: string
          slug: string
        }[]
      }
      get_public_quiz_share: {
        Args: { _slug: string }
        Returns: {
          created_at: string
          hide_watermark: boolean
          id: string
          is_owner: boolean
          is_premium_at_share: boolean
          payload: Json
          public_slug: string
          score_correct: number
          score_total: number
          taken_at: string
          title: string
        }[]
      }
      get_share_leaderboard: {
        Args: { _share_id: string }
        Returns: {
          attempted_at: string
          display_name: string
          id: string
          score_correct: number
          score_total: number
        }[]
      }
      is_owner_user: { Args: never; Returns: boolean }
      mark_plan_day_complete: { Args: { _day_id: string }; Returns: Json }
      qualify_referral: { Args: never; Returns: Json }
      redeem_promo_code: { Args: { _code: string }; Returns: Json }
      search_chat_messages_ranked: {
        Args: { max_results?: number; q: string }
        Returns: {
          content: string
          created_at: string
          id: string
          note_id: string
          rank: number
          role: string
        }[]
      }
      search_notes_ranked: {
        Args: { max_results?: number; q: string }
        Returns: {
          content: string
          id: string
          matched_field: string
          rank: number
          summary: string
          title: string
          updated_at: string
        }[]
      }
      study_plan_generations_last_7d: { Args: never; Returns: number }
    }
    Enums: {
      calendar_event_kind: "exam" | "study" | "deadline" | "other"
      referral_status: "pending" | "qualified" | "rewarded"
      solver_input_kind: "text" | "image" | "voice" | "mixed"
      study_plan_intensity: "light" | "balanced" | "intensive"
      study_plan_status: "active" | "archived" | "completed"
      study_technique:
        | "active_recall"
        | "spaced_repetition"
        | "practice_questions"
        | "review"
        | "feynman"
      sync_status: "local" | "synced" | "pending" | "error"
      task_priority: "low" | "medium" | "high" | "urgent"
      task_status: "todo" | "in_progress" | "done"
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never,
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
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
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never,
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
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {
      calendar_event_kind: ["exam", "study", "deadline", "other"],
      referral_status: ["pending", "qualified", "rewarded"],
      solver_input_kind: ["text", "image", "voice", "mixed"],
      study_plan_intensity: ["light", "balanced", "intensive"],
      study_plan_status: ["active", "archived", "completed"],
      study_technique: [
        "active_recall",
        "spaced_repetition",
        "practice_questions",
        "review",
        "feynman",
      ],
      sync_status: ["local", "synced", "pending", "error"],
      task_priority: ["low", "medium", "high", "urgent"],
      task_status: ["todo", "in_progress", "done"],
    },
  },
} as const
