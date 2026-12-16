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
    PostgrestVersion: "14.17"
  }
  public: {
    Tables: {
      academic_programs: {
        Row: {
          created_at: string
          created_by: string | null
          division: string
          downloads_count: number
          id: string
          instructor: string
          kind: string
          level_label: string
          location: string
          pages_count: number | null
          schedule_label: string
          spots_label: string
          status: string
          subject: string
          title: string
          university_id: string
        }
        Insert: {
          created_at?: string
          created_by?: string | null
          division?: string
          downloads_count?: number
          id?: string
          instructor?: string
          kind: string
          level_label?: string
          location?: string
          pages_count?: number | null
          schedule_label?: string
          spots_label?: string
          status?: string
          subject?: string
          title: string
          university_id?: string
        }
        Update: Partial<Database["public"]["Tables"]["academic_programs"]["Insert"]>
        Relationships: []
      }
      announcements: {
        Row: {
          audience: string
          body: string
          created_at: string
          created_by: string
          id: string
          pinned: boolean
          title: string
          university_id: string
          updated_at: string
        }
        Insert: {
          audience?: string
          body: string
          created_at?: string
          created_by: string
          id?: string
          pinned?: boolean
          title: string
          university_id: string
          updated_at?: string
        }
        Update: {
          audience?: string
          body?: string
          created_at?: string
          created_by?: string
          id?: string
          pinned?: boolean
          title?: string
          university_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "announcements_university_id_fkey"
            columns: ["university_id"]
            isOneToOne: false
            referencedRelation: "universities"
            referencedColumns: ["id"]
          },
        ]
      }
      audit_log: {
        Row: {
          action: string
          actor_id: string | null
          created_at: string
          id: string
          meta: Json
          target_id: string | null
          target_type: string | null
        }
        Insert: {
          action: string
          actor_id?: string | null
          created_at?: string
          id?: string
          meta?: Json
          target_id?: string | null
          target_type?: string | null
        }
        Update: {
          action?: string
          actor_id?: string | null
          created_at?: string
          id?: string
          meta?: Json
          target_id?: string | null
          target_type?: string | null
        }
        Relationships: []
      }
      committee_decisions: {
        Row: {
          committee_slug: string
          created_at: string
          created_by: string | null
          division: string
          id: string
          outcome: string
          summary: string
          title: string
          university_id: string
          votes_against: number
          votes_for: number
        }
        Insert: {
          committee_slug?: string
          created_at?: string
          created_by?: string | null
          division?: string
          id?: string
          outcome?: string
          summary?: string
          title: string
          university_id?: string
          votes_against?: number
          votes_for?: number
        }
        Update: Partial<Database["public"]["Tables"]["committee_decisions"]["Insert"]>
        Relationships: []
      }
      election_candidates: {
        Row: {
          created_at: string
          department: string
          election_id: string
          full_name: string
          id: string
          is_shortlisted: boolean
          manifesto: string
          user_id: string | null
          verified_identity: boolean
          vote_count: number
        }
        Insert: {
          created_at?: string
          department?: string
          election_id: string
          full_name: string
          id?: string
          is_shortlisted?: boolean
          manifesto?: string
          user_id?: string | null
          verified_identity?: boolean
          vote_count?: number
        }
        Update: Partial<Database["public"]["Tables"]["election_candidates"]["Insert"]>
        Relationships: []
      }
      election_votes: {
        Row: {
          cast_at: string
          election_id: string
          id: string
          voter_id: string
        }
        Insert: {
          cast_at?: string
          election_id: string
          id?: string
          voter_id: string
        }
        Update: Partial<Database["public"]["Tables"]["election_votes"]["Insert"]>
        Relationships: []
      }
      elections: {
        Row: {
          created_at: string
          created_by: string | null
          division: string
          id: string
          phase: string
          sector_slug: string
          title: string
          university_id: string
          voting_date: string
        }
        Insert: {
          created_at?: string
          created_by?: string | null
          division?: string
          id?: string
          phase?: string
          sector_slug?: string
          title: string
          university_id?: string
          voting_date: string
        }
        Update: Partial<Database["public"]["Tables"]["elections"]["Insert"]>
        Relationships: []
      }
      financial_campaigns: {
        Row: {
          category: string
          created_at: string
          created_by: string | null
          description: string
          goal_amount: number
          id: string
          is_active: boolean
          name: string
          slug: string
          university_id: string
        }
        Insert: {
          category?: string
          created_at?: string
          created_by?: string | null
          description?: string
          goal_amount?: number
          id?: string
          is_active?: boolean
          name: string
          slug: string
          university_id?: string
        }
        Update: Partial<Database["public"]["Tables"]["financial_campaigns"]["Insert"]>
        Relationships: []
      }
      financial_ledger_entries: {
        Row: {
          amount: number
          campaign_slug: string
          created_at: string
          division: string
          entry_type: string
          id: string
          notes: string
          recorded_by: string | null
          title: string
          university_id: string
        }
        Insert: {
          amount: number
          campaign_slug?: string
          created_at?: string
          division?: string
          entry_type: string
          id?: string
          notes?: string
          recorded_by?: string | null
          title: string
          university_id?: string
        }
        Update: Partial<Database["public"]["Tables"]["financial_ledger_entries"]["Insert"]>
        Relationships: []
      }
      islamic_resources_items: {
        Row: {
          author_or_speaker: string
          category: string
          created_at: string
          created_by: string | null
          description: string
          division: string
          duration_or_pages: string
          id: string
          kind: string
          location: string
          schedule_label: string
          status: string
          title: string
          university_id: string
          xp_reward: number
        }
        Insert: {
          author_or_speaker?: string
          category?: string
          created_at?: string
          created_by?: string | null
          description?: string
          division?: string
          duration_or_pages?: string
          id?: string
          kind: string
          location?: string
          schedule_label?: string
          status?: string
          title: string
          university_id?: string
          xp_reward?: number
        }
        Update: Partial<Database["public"]["Tables"]["islamic_resources_items"]["Insert"]>
        Relationships: []
      }
      portal_units: {
        Row: {
          created_at: string
          created_by: string | null
          description: string
          division_scope: string
          id: string
          is_active: boolean
          name: string
          portal_kind: string
          slug: string
          sort_order: number
          university_id: string
        }
        Insert: {
          created_at?: string
          created_by?: string | null
          description?: string
          division_scope?: string
          id?: string
          is_active?: boolean
          name: string
          portal_kind: string
          slug: string
          sort_order?: number
          university_id?: string
        }
        Update: Partial<Database["public"]["Tables"]["portal_units"]["Insert"]>
        Relationships: []
      }
      sector_directives: {
        Row: {
          assigned_by: string | null
          assignee_name: string
          created_at: string
          division: string
          due_label: string
          id: string
          priority: string
          sector_slug: string
          status: string
          title: string
          university_id: string
        }
        Insert: {
          assigned_by?: string | null
          assignee_name?: string
          created_at?: string
          division?: string
          due_label?: string
          id?: string
          priority?: string
          sector_slug: string
          status?: string
          title: string
          university_id?: string
        }
        Update: Partial<Database["public"]["Tables"]["sector_directives"]["Insert"]>
        Relationships: []
      }
      sector_reports: {
        Row: {
          author_id: string | null
          author_name: string
          created_at: string
          division: string
          id: string
          review_status: string
          reviewed_by: string | null
          reviewer_notes: string | null
          sector_slug: string
          summary: string
          title: string
          university_id: string
        }
        Insert: {
          author_id?: string | null
          author_name: string
          created_at?: string
          division?: string
          id?: string
          review_status?: string
          reviewed_by?: string | null
          reviewer_notes?: string | null
          sector_slug: string
          summary: string
          title: string
          university_id?: string
        }
        Update: Partial<Database["public"]["Tables"]["sector_reports"]["Insert"]>
        Relationships: []
      }
      unit_memberships: {
        Row: {
          assigned_by: string | null
          created_at: string
          custom_title: string | null
          division: string
          id: string
          is_active: boolean
          permissions: Json
          portal_kind: string
          position_role: string
          unit_id: string
          university_id: string
          updated_at: string
          user_id: string
        }
        Insert: {
          assigned_by?: string | null
          created_at?: string
          custom_title?: string | null
          division?: string
          id?: string
          is_active?: boolean
          permissions?: Json
          portal_kind: string
          position_role: string
          unit_id: string
          university_id?: string
          updated_at?: string
          user_id: string
        }
        Update: Partial<Database["public"]["Tables"]["unit_memberships"]["Insert"]>
        Relationships: [
          {
            foreignKeyName: "unit_memberships_unit_id_fkey"
            columns: ["unit_id"]
            isOneToOne: false
            referencedRelation: "portal_units"
            referencedColumns: ["id"]
          },
        ]
      }
      welfare_items: {
        Row: {
          created_at: string
          created_by: string | null
          description: string
          division: string
          id: string
          kind: string
          location: string
          schedule_label: string
          status: string
          title: string
          university_id: string
        }
        Insert: {
          created_at?: string
          created_by?: string | null
          description?: string
          division?: string
          id?: string
          kind: string
          location?: string
          schedule_label?: string
          status?: string
          title: string
          university_id?: string
        }
        Update: Partial<Database["public"]["Tables"]["welfare_items"]["Insert"]>
        Relationships: []
      }
      committee_meeting_participants: {
        Row: {
          is_host: boolean
          is_muted: boolean
          is_video_on: boolean
          joined_at: string
          meeting_id: string
          user_id: string
        }
        Insert: {
          is_host?: boolean
          is_muted?: boolean
          is_video_on?: boolean
          joined_at?: string
          meeting_id: string
          user_id: string
        }
        Update: {
          is_host?: boolean
          is_muted?: boolean
          is_video_on?: boolean
          joined_at?: string
          meeting_id?: string
          user_id?: string
        }
        Relationships: []
      }
      committee_meetings: {
        Row: {
          created_at: string
          description: string
          ended_at: string | null
          host_id: string
          id: string
          invited_user_ids: string[]
          meeting_type: string
          notifications_sent_at: string | null
          scheduled_date: string
          scheduled_time: string
          started_at: string | null
          status: string
          title: string
          university_id: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          description?: string
          ended_at?: string | null
          host_id: string
          id?: string
          invited_user_ids?: string[]
          meeting_type?: string
          notifications_sent_at?: string | null
          scheduled_date: string
          scheduled_time: string
          started_at?: string | null
          status?: string
          title: string
          university_id: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          description?: string
          ended_at?: string | null
          host_id?: string
          id?: string
          invited_user_ids?: string[]
          meeting_type?: string
          notifications_sent_at?: string | null
          scheduled_date?: string
          scheduled_time?: string
          started_at?: string | null
          status?: string
          title?: string
          university_id?: string
          updated_at?: string
        }
        Relationships: []
      }
      community_conversations: {
        Row: {
          avatar_color: string
          boost_count: number
          channel_settings: Json
          created_at: string
          created_by: string
          description: string | null
          id: string
          invite_code: string
          is_public: boolean
          sharing_disabled: boolean
          title: string
          type: string
          university_id: string
          updated_at: string
          username: string | null
          wallpaper_id: string
        }
        Insert: {
          avatar_color?: string
          boost_count?: number
          channel_settings?: Json
          created_at?: string
          created_by: string
          description?: string | null
          id?: string
          invite_code?: string
          is_public?: boolean
          sharing_disabled?: boolean
          title: string
          type: string
          university_id: string
          updated_at?: string
          username?: string | null
          wallpaper_id?: string
        }
        Update: {
          avatar_color?: string
          boost_count?: number
          channel_settings?: Json
          created_at?: string
          created_by?: string
          description?: string | null
          id?: string
          invite_code?: string
          is_public?: boolean
          sharing_disabled?: boolean
          title?: string
          type?: string
          university_id?: string
          updated_at?: string
          username?: string | null
          wallpaper_id?: string
        }
        Relationships: []
      }
      community_members: {
        Row: {
          conversation_id: string
          draft_text: string
          is_muted: boolean
          is_pinned: boolean
          joined_at: string
          last_read_at: string
          permissions: Json
          role: string
          user_id: string
        }
        Insert: {
          conversation_id: string
          draft_text?: string
          is_muted?: boolean
          is_pinned?: boolean
          joined_at?: string
          last_read_at?: string
          permissions?: Json
          role?: string
          user_id: string
        }
        Update: {
          conversation_id?: string
          draft_text?: string
          is_muted?: boolean
          is_pinned?: boolean
          joined_at?: string
          last_read_at?: string
          permissions?: Json
          role?: string
          user_id?: string
        }
        Relationships: []
      }
      community_message_reactions: {
        Row: {
          created_at: string
          emoji: string
          message_id: string
          user_id: string
        }
        Insert: {
          created_at?: string
          emoji: string
          message_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          emoji?: string
          message_id?: string
          user_id?: string
        }
        Relationships: []
      }
      community_messages: {
        Row: {
          attachments: Json
          conversation_id: string
          created_at: string
          deleted_for_all: boolean
          edited_at: string | null
          forwarded_from: Json | null
          id: string
          is_pinned: boolean
          poll: Json | null
          reply_to_id: string | null
          sender_id: string
          text: string
          views_count: number
        }
        Insert: {
          attachments?: Json
          conversation_id: string
          created_at?: string
          deleted_for_all?: boolean
          edited_at?: string | null
          forwarded_from?: Json | null
          id?: string
          is_pinned?: boolean
          poll?: Json | null
          reply_to_id?: string | null
          sender_id: string
          text?: string
          views_count?: number
        }
        Update: {
          attachments?: Json
          conversation_id?: string
          created_at?: string
          deleted_for_all?: boolean
          edited_at?: string | null
          forwarded_from?: Json | null
          id?: string
          is_pinned?: boolean
          poll?: Json | null
          reply_to_id?: string | null
          sender_id?: string
          text?: string
          views_count?: number
        }
        Relationships: []
      }
      community_poll_votes: {
        Row: {
          created_at: string
          message_id: string
          option_id: string
          user_id: string
        }
        Insert: {
          created_at?: string
          message_id: string
          option_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          message_id?: string
          option_id?: string
          user_id?: string
        }
        Relationships: []
      }
      community_user_settings: {
        Row: {
          accessibility_preferences: Json
          media_preferences: Json
          notification_preferences: Json
          privacy_settings: Json
          updated_at: string
          user_id: string
        }
        Insert: {
          accessibility_preferences?: Json
          media_preferences?: Json
          notification_preferences?: Json
          privacy_settings?: Json
          updated_at?: string
          user_id: string
        }
        Update: {
          accessibility_preferences?: Json
          media_preferences?: Json
          notification_preferences?: Json
          privacy_settings?: Json
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      content_reports: {
        Row: {
          created_at: string
          id: string
          reason: string
          reporter_id: string
          resolver_id: string | null
          resolver_note: string | null
          status: string
          target_id: string
          target_type: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          id?: string
          reason: string
          reporter_id: string
          resolver_id?: string | null
          resolver_note?: string | null
          status?: string
          target_id: string
          target_type: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          reason?: string
          reporter_id?: string
          resolver_id?: string | null
          resolver_note?: string | null
          status?: string
          target_id?: string
          target_type?: string
          updated_at?: string
        }
        Relationships: []
      }
      donations: {
        Row: {
          amount: number
          campaign: string | null
          created_at: string
          donor_id: string | null
          id: string
          is_anonymous: boolean | null
          university_id: string
        }
        Insert: {
          amount: number
          campaign?: string | null
          created_at?: string
          donor_id?: string | null
          id?: string
          is_anonymous?: boolean | null
          university_id: string
        }
        Update: {
          amount?: number
          campaign?: string | null
          created_at?: string
          donor_id?: string | null
          id?: string
          is_anonymous?: boolean | null
          university_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "donations_university_id_fkey"
            columns: ["university_id"]
            isOneToOne: false
            referencedRelation: "universities"
            referencedColumns: ["id"]
          },
        ]
      }
      event_rsvps: {
        Row: {
          created_at: string
          event_id: string
          id: string
          status: string
          updated_at: string
          user_id: string
        }
        Insert: {
          created_at?: string
          event_id: string
          id?: string
          status?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          event_id?: string
          id?: string
          status?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "event_rsvps_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "events"
            referencedColumns: ["id"]
          },
        ]
      }
      events: {
        Row: {
          capacity: number | null
          category: string
          created_at: string
          created_by: string
          description: string | null
          ends_at: string | null
          id: string
          image_url: string | null
          is_published: boolean
          location: string | null
          starts_at: string
          title: string
          university_id: string
          updated_at: string
          xp_reward: number
        }
        Insert: {
          capacity?: number | null
          category?: string
          created_at?: string
          created_by: string
          description?: string | null
          ends_at?: string | null
          id?: string
          image_url?: string | null
          is_published?: boolean
          location?: string | null
          starts_at: string
          title: string
          university_id: string
          updated_at?: string
          xp_reward?: number
        }
        Update: {
          capacity?: number | null
          category?: string
          created_at?: string
          created_by?: string
          description?: string | null
          ends_at?: string | null
          id?: string
          image_url?: string | null
          is_published?: boolean
          location?: string | null
          starts_at?: string
          title?: string
          university_id?: string
          updated_at?: string
          xp_reward?: number
        }
        Relationships: [
          {
            foreignKeyName: "events_university_id_fkey"
            columns: ["university_id"]
            isOneToOne: false
            referencedRelation: "universities"
            referencedColumns: ["id"]
          },
        ]
      }
      group_members: {
        Row: {
          created_at: string
          group_id: string
          id: string
          role: string
          updated_at: string
          user_id: string
        }
        Insert: {
          created_at?: string
          group_id: string
          id?: string
          role?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          group_id?: string
          id?: string
          role?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "group_members_group_id_fkey"
            columns: ["group_id"]
            isOneToOne: false
            referencedRelation: "student_groups"
            referencedColumns: ["id"]
          },
        ]
      }
      khadim_registrations: {
        Row: {
          availability_notes: string | null
          created_at: string
          id: string
          is_approved: boolean | null
          period: string
          preferred_roles: string[] | null
          university_id: string
          updated_at: string
          user_id: string
        }
        Insert: {
          availability_notes?: string | null
          created_at?: string
          id?: string
          is_approved?: boolean | null
          period: string
          preferred_roles?: string[] | null
          university_id: string
          updated_at?: string
          user_id: string
        }
        Update: {
          availability_notes?: string | null
          created_at?: string
          id?: string
          is_approved?: boolean | null
          period?: string
          preferred_roles?: string[] | null
          university_id?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "khadim_registrations_university_id_fkey"
            columns: ["university_id"]
            isOneToOne: false
            referencedRelation: "universities"
            referencedColumns: ["id"]
          },
        ]
      }
      khadim_schedule: {
        Row: {
          assigned_date: string
          assigned_role: string
          created_at: string
          id: string
          khadim_id: string
          meal_type: string
          university_id: string
          updated_at: string
        }
        Insert: {
          assigned_date: string
          assigned_role: string
          created_at?: string
          id?: string
          khadim_id: string
          meal_type: string
          university_id: string
          updated_at?: string
        }
        Update: {
          assigned_date?: string
          assigned_role?: string
          created_at?: string
          id?: string
          khadim_id?: string
          meal_type?: string
          university_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "khadim_schedule_khadim_id_fkey"
            columns: ["khadim_id"]
            isOneToOne: false
            referencedRelation: "khadim_registrations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "khadim_schedule_university_id_fkey"
            columns: ["university_id"]
            isOneToOne: false
            referencedRelation: "universities"
            referencedColumns: ["id"]
          },
        ]
      }
      messages: {
        Row: {
          content: string
          created_at: string
          id: string
          room: string
          university_id: string
          updated_at: string
          user_id: string
        }
        Insert: {
          content: string
          created_at?: string
          id?: string
          room?: string
          university_id: string
          updated_at?: string
          user_id: string
        }
        Update: {
          content?: string
          created_at?: string
          id?: string
          room?: string
          university_id?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      news: {
        Row: {
          author_id: string | null
          category: string
          content: string | null
          created_at: string
          id: string
          is_featured: boolean | null
          summary: string | null
          title: string
          university_id: string
        }
        Insert: {
          author_id?: string | null
          category?: string
          content?: string | null
          created_at?: string
          id?: string
          is_featured?: boolean | null
          summary?: string | null
          title: string
          university_id: string
        }
        Update: {
          author_id?: string | null
          category?: string
          content?: string | null
          created_at?: string
          id?: string
          is_featured?: boolean | null
          summary?: string | null
          title?: string
          university_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "news_university_id_fkey"
            columns: ["university_id"]
            isOneToOne: false
            referencedRelation: "universities"
            referencedColumns: ["id"]
          },
        ]
      }
      notifications: {
        Row: {
          body: string | null
          category: string
          created_at: string
          deep_link: string | null
          id: string
          read_at: string | null
          title: string
          updated_at: string
          user_id: string
        }
        Insert: {
          body?: string | null
          category?: string
          created_at?: string
          deep_link?: string | null
          id?: string
          read_at?: string | null
          title: string
          updated_at?: string
          user_id: string
        }
        Update: {
          body?: string | null
          category?: string
          created_at?: string
          deep_link?: string | null
          id?: string
          read_at?: string | null
          title?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      prayer_times_cache: {
        Row: {
          city: string
          country: string
          created_at: string
          date: string
          hijri_date: string | null
          id: string
          method: number
          timings: Json
          updated_at: string
        }
        Insert: {
          city: string
          country: string
          created_at?: string
          date: string
          hijri_date?: string | null
          id?: string
          method?: number
          timings: Json
          updated_at?: string
        }
        Update: {
          city?: string
          country?: string
          created_at?: string
          date?: string
          hijri_date?: string | null
          id?: string
          method?: number
          timings?: Json
          updated_at?: string
        }
        Relationships: []
      }
      profiles: {
        Row: {
          academic_school: string | null
          batch_year: string | null
          bio: string | null
          created_at: string
          department: string | null
          full_name: string
          gender: string
          id: string
          id_card_url: string | null
          id_verification_note: string | null
          id_verification_status: string
          id_verified_at: string | null
          is_active: boolean
          is_cafe_student: boolean | null
          is_super_admin: boolean
          is_verified: boolean | null
          last_seen_at: string
          level: number
          online_status: string
          phone: string | null
          profile_photo_url: string | null
          semester: string | null
          student_id: string | null
          university_id: string
          updated_at: string
          username: string | null
          xp: number
        }
        Insert: {
          academic_school?: string | null
          batch_year?: string | null
          bio?: string | null
          created_at?: string
          department?: string | null
          full_name: string
          gender: string
          id: string
          id_card_url?: string | null
          id_verification_note?: string | null
          id_verification_status?: string
          id_verified_at?: string | null
          is_active?: boolean
          is_cafe_student?: boolean | null
          is_super_admin?: boolean
          is_verified?: boolean | null
          last_seen_at?: string
          level?: number
          online_status?: string
          phone?: string | null
          profile_photo_url?: string | null
          semester?: string | null
          student_id?: string | null
          university_id: string
          updated_at?: string
          username?: string | null
          xp?: number
        }
        Update: {
          academic_school?: string | null
          batch_year?: string | null
          bio?: string | null
          created_at?: string
          department?: string | null
          full_name?: string
          gender?: string
          id?: string
          id_card_url?: string | null
          id_verification_note?: string | null
          id_verification_status?: string
          id_verified_at?: string | null
          is_active?: boolean
          is_cafe_student?: boolean | null
          is_super_admin?: boolean
          is_verified?: boolean | null
          last_seen_at?: string
          level?: number
          online_status?: string
          phone?: string | null
          profile_photo_url?: string | null
          semester?: string | null
          student_id?: string | null
          university_id?: string
          updated_at?: string
          username?: string | null
          xp?: number
        }
        Relationships: [
          {
            foreignKeyName: "profiles_university_id_fkey"
            columns: ["university_id"]
            isOneToOne: false
            referencedRelation: "universities"
            referencedColumns: ["id"]
          },
        ]
      }
      push_subscriptions: {
        Row: {
          created_at: string
          device_info: Json
          id: string
          last_seen_at: string
          onesignal_subscription_id: string | null
          updated_at: string
          user_id: string
        }
        Insert: {
          created_at?: string
          device_info?: Json
          id?: string
          last_seen_at?: string
          onesignal_subscription_id?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          device_info?: Json
          id?: string
          last_seen_at?: string
          onesignal_subscription_id?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      service_requests: {
        Row: {
          created_at: string
          details: string
          id: string
          is_anonymous: boolean
          kind: string
          location: string | null
          service: string
          staff_note: string | null
          status: string
          subject: string
          university_id: string
          updated_at: string
          user_id: string
        }
        Insert: {
          created_at?: string
          details: string
          id?: string
          is_anonymous?: boolean
          kind?: string
          location?: string | null
          service: string
          staff_note?: string | null
          status?: string
          subject: string
          university_id: string
          updated_at?: string
          user_id?: string
        }
        Update: {
          created_at?: string
          details?: string
          id?: string
          is_anonymous?: boolean
          kind?: string
          location?: string | null
          service?: string
          staff_note?: string | null
          status?: string
          subject?: string
          university_id?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "service_requests_university_id_fkey"
            columns: ["university_id"]
            isOneToOne: false
            referencedRelation: "universities"
            referencedColumns: ["id"]
          },
        ]
      }
      student_groups: {
        Row: {
          academic_year: string | null
          activities: string[]
          created_at: string
          department: string | null
          description: string | null
          focus_tags: string[]
          gender: string
          id: string
          name: string
          university_id: string
          updated_at: string
        }
        Insert: {
          academic_year?: string | null
          activities?: string[]
          created_at?: string
          department?: string | null
          description?: string | null
          focus_tags?: string[]
          gender: string
          id?: string
          name: string
          university_id: string
          updated_at?: string
        }
        Update: {
          academic_year?: string | null
          activities?: string[]
          created_at?: string
          department?: string | null
          description?: string | null
          focus_tags?: string[]
          gender?: string
          id?: string
          name?: string
          university_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "student_groups_university_id_fkey"
            columns: ["university_id"]
            isOneToOne: false
            referencedRelation: "universities"
            referencedColumns: ["id"]
          },
        ]
      }
      universities: {
        Row: {
          city: string
          created_at: string
          id: string
          name: string
          short_name: string
        }
        Insert: {
          city: string
          created_at?: string
          id?: string
          name: string
          short_name: string
        }
        Update: {
          city?: string
          created_at?: string
          id?: string
          name?: string
          short_name?: string
        }
        Relationships: []
      }
      user_blocks: {
        Row: {
          blocked_id: string
          blocker_id: string
          created_at: string
          id: string
        }
        Insert: {
          blocked_id: string
          blocker_id: string
          created_at?: string
          id?: string
        }
        Update: {
          blocked_id?: string
          blocker_id?: string
          created_at?: string
          id?: string
        }
        Relationships: []
      }
      user_roles: {
        Row: {
          id: string
          role: Database["public"]["Enums"]["app_role"]
          sector: string | null
          university_id: string | null
          user_id: string
        }
        Insert: {
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          sector?: string | null
          university_id?: string | null
          user_id: string
        }
        Update: {
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          sector?: string | null
          university_id?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_roles_university_id_fkey"
            columns: ["university_id"]
            isOneToOne: false
            referencedRelation: "universities"
            referencedColumns: ["id"]
          },
        ]
      }
      xp_events: {
        Row: {
          created_at: string
          delta: number
          id: string
          meta: Json
          source: string
          user_id: string
        }
        Insert: {
          created_at?: string
          delta: number
          id?: string
          meta?: Json
          source: string
          user_id: string
        }
        Update: {
          created_at?: string
          delta?: number
          id?: string
          meta?: Json
          source?: string
          user_id?: string
        }
        Relationships: []
      }
    }
    Views: {
      v_university_leaderboard: {
        Row: {
          full_name: string | null
          gender: string | null
          id: string | null
          level: number | null
          monthly_xp: number | null
          total_xp: number | null
          university_id: string | null
        }
        Relationships: [
          {
            foreignKeyName: "profiles_university_id_fkey"
            columns: ["university_id"]
            isOneToOne: false
            referencedRelation: "universities"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Functions: {
      admin_student_directory: {
        Args: never
        Returns: {
          batch_year: string
          department: string
          full_name: string
          gender: string
          id: string
          is_verified: boolean
          university_id: string
        }[]
      }
      boost_community_channel: {
        Args: { _conversation_id: string }
        Returns: number
      }
      get_community_directory: {
        Args: never
        Returns: {
          avatar_url: string | null
          batch_year: string
          bio: string
          department: string
          full_name: string
          id: string
          is_verified: boolean
          last_seen_at: string
          online_status: string
          portal_roles: string[]
          username: string
        }[]
      }
      get_group_roster: {
        Args: { _group_id: string }
        Returns: {
          batch_year: string
          full_name: string
          role: string
          user_id: string
        }[]
      }
      get_or_create_direct_conversation: {
        Args: { _target_user_id: string }
        Returns: string
      }
      get_user_university: { Args: { _user_id: string }; Returns: string }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      has_super_admin: {
        Args: Record<string, never>
        Returns: boolean
      }
      cast_election_vote: {
        Args: { _election_id: string; _candidate_id: string }
        Returns: boolean
      }
      portal_staff_directory: {
        Args: Record<string, never>
        Returns: {
          assigned_at: string
          custom_title: string | null
          department: string | null
          division: string
          full_name: string
          gender: string
          is_active: boolean
          is_verified: boolean
          membership_id: string
          permissions: Json
          portal_kind: string
          position_role: string
          unit_id: string
          unit_name: string
          unit_slug: string
          user_id: string
          username: string | null
        }[]
      }
      resolve_staff_login_email: {
        Args: { _identifier: string }
        Returns: string | null
      }
    }
    Enums: {
      app_role: "admin" | "amir" | "committee" | "student" | "guest"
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
    Enums: {
      app_role: ["admin", "amir", "committee", "student", "guest"],
    },
  },
} as const
