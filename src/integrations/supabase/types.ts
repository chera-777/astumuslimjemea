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
        ComputedFields: never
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
          meta: NonNullable<Json>
          target_id: string | null
          target_type: string | null
        }
        ComputedFields: never
        Insert: {
          action: string
          actor_id?: string | null
          created_at?: string
          id?: string
          meta?: NonNullable<Json>
          target_id?: string | null
          target_type?: string | null
        }
        Update: {
          action?: string
          actor_id?: string | null
          created_at?: string
          id?: string
          meta?: NonNullable<Json>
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
          updated_at: string
          votes_against: number
          votes_for: number
        }
        ComputedFields: never
        Insert: {
          committee_slug?: string
          created_at?: string
          created_by?: string | null
          division?: string
          id?: string
          outcome?: string
          summary?: string
          title: string
          university_id: string
          updated_at?: string
          votes_against?: number
          votes_for?: number
        }
        Update: {
          committee_slug?: string
          created_at?: string
          created_by?: string | null
          division?: string
          id?: string
          outcome?: string
          summary?: string
          title?: string
          university_id?: string
          updated_at?: string
          votes_against?: number
          votes_for?: number
        }
        Relationships: [
          {
            foreignKeyName: "committee_decisions_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "committee_decisions_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "v_university_leaderboard"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "committee_decisions_university_id_fkey"
            columns: ["university_id"]
            isOneToOne: false
            referencedRelation: "universities"
            referencedColumns: ["id"]
          },
        ]
      }
      committee_meeting_participants: {
        Row: {
          created_at: string
          is_host: boolean
          is_muted: boolean
          is_video_on: boolean
          joined_at: string
          meeting_id: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          is_host?: boolean
          is_muted?: boolean
          is_video_on?: boolean
          joined_at?: string
          meeting_id: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          is_host?: boolean
          is_muted?: boolean
          is_video_on?: boolean
          joined_at?: string
          meeting_id?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "committee_meeting_participants_meeting_id_fkey"
            columns: ["meeting_id"]
            isOneToOne: false
            referencedRelation: "committee_meetings"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "committee_meeting_participants_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "committee_meeting_participants_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "v_university_leaderboard"
            referencedColumns: ["id"]
          },
        ]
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
        ComputedFields: never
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
        Relationships: [
          {
            foreignKeyName: "committee_meetings_host_id_fkey"
            columns: ["host_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "committee_meetings_host_id_fkey"
            columns: ["host_id"]
            isOneToOne: false
            referencedRelation: "v_university_leaderboard"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "committee_meetings_university_id_fkey"
            columns: ["university_id"]
            isOneToOne: false
            referencedRelation: "universities"
            referencedColumns: ["id"]
          },
        ]
      }
      community_call_participants: {
        Row: {
          call_id: string
          created_at: string
          is_host: boolean
          is_muted: boolean
          is_screen_sharing: boolean
          is_video_on: boolean
          joined_at: string | null
          left_at: string | null
          status: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          call_id: string
          created_at?: string
          is_host?: boolean
          is_muted?: boolean
          is_screen_sharing?: boolean
          is_video_on?: boolean
          joined_at?: string | null
          left_at?: string | null
          status?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          call_id?: string
          created_at?: string
          is_host?: boolean
          is_muted?: boolean
          is_screen_sharing?: boolean
          is_video_on?: boolean
          joined_at?: string | null
          left_at?: string | null
          status?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "community_call_participants_call_id_fkey"
            columns: ["call_id"]
            isOneToOne: false
            referencedRelation: "community_calls"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "community_call_participants_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "community_call_participants_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "v_university_leaderboard"
            referencedColumns: ["id"]
          },
        ]
      }
      community_calls: {
        Row: {
          answered_at: string | null
          avatar_color: string
          avatar_initials: string
          call_scope: string
          caller_id: string
          conversation_id: string
          created_at: string
          duration_sec: number
          ended_at: string | null
          id: string
          media_kind: string
          started_at: string
          status: string
          title: string
          university_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          answered_at?: string | null
          avatar_color?: string
          avatar_initials?: string
          call_scope: string
          caller_id: string
          conversation_id: string
          created_at?: string
          duration_sec?: number
          ended_at?: string | null
          id?: string
          media_kind: string
          started_at?: string
          status?: string
          title: string
          university_id: string
          updated_at?: string
        }
        Update: {
          answered_at?: string | null
          avatar_color?: string
          avatar_initials?: string
          call_scope?: string
          caller_id?: string
          conversation_id?: string
          created_at?: string
          duration_sec?: number
          ended_at?: string | null
          id?: string
          media_kind?: string
          started_at?: string
          status?: string
          title?: string
          university_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "community_calls_caller_id_fkey"
            columns: ["caller_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "community_calls_caller_id_fkey"
            columns: ["caller_id"]
            isOneToOne: false
            referencedRelation: "v_university_leaderboard"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "community_calls_conversation_id_fkey"
            columns: ["conversation_id"]
            isOneToOne: false
            referencedRelation: "community_conversations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "community_calls_university_id_fkey"
            columns: ["university_id"]
            isOneToOne: false
            referencedRelation: "universities"
            referencedColumns: ["id"]
          },
        ]
      }
      community_conversations: {
        Row: {
          avatar_color: string
          boost_count: number
          channel_settings: NonNullable<Json>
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
        ComputedFields: never
        Insert: {
          avatar_color?: string
          boost_count?: number
          channel_settings?: NonNullable<Json>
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
          channel_settings?: NonNullable<Json>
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
        Relationships: [
          {
            foreignKeyName: "community_conversations_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "community_conversations_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "v_university_leaderboard"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "community_conversations_university_id_fkey"
            columns: ["university_id"]
            isOneToOne: false
            referencedRelation: "universities"
            referencedColumns: ["id"]
          },
        ]
      }
      community_members: {
        Row: {
          conversation_id: string
          created_at: string
          draft_text: string
          is_muted: boolean
          is_pinned: boolean
          joined_at: string
          last_read_at: string
          permissions: NonNullable<Json>
          role: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          conversation_id: string
          created_at?: string
          draft_text?: string
          is_muted?: boolean
          is_pinned?: boolean
          joined_at?: string
          last_read_at?: string
          permissions?: NonNullable<Json>
          role?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          conversation_id?: string
          created_at?: string
          draft_text?: string
          is_muted?: boolean
          is_pinned?: boolean
          joined_at?: string
          last_read_at?: string
          permissions?: NonNullable<Json>
          role?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "community_members_conversation_id_fkey"
            columns: ["conversation_id"]
            isOneToOne: false
            referencedRelation: "community_conversations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "community_members_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "community_members_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "v_university_leaderboard"
            referencedColumns: ["id"]
          },
        ]
      }
      community_message_reactions: {
        Row: {
          created_at: string
          emoji: string
          message_id: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          emoji: string
          message_id: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          emoji?: string
          message_id?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "community_message_reactions_message_id_fkey"
            columns: ["message_id"]
            isOneToOne: false
            referencedRelation: "community_messages"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "community_message_reactions_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "community_message_reactions_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "v_university_leaderboard"
            referencedColumns: ["id"]
          },
        ]
      }
      community_messages: {
        Row: {
          attachments: NonNullable<Json>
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
          updated_at: string
          views_count: number
        }
        ComputedFields: never
        Insert: {
          attachments?: NonNullable<Json>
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
          updated_at?: string
          views_count?: number
        }
        Update: {
          attachments?: NonNullable<Json>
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
          updated_at?: string
          views_count?: number
        }
        Relationships: [
          {
            foreignKeyName: "community_messages_conversation_id_fkey"
            columns: ["conversation_id"]
            isOneToOne: false
            referencedRelation: "community_conversations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "community_messages_reply_to_id_fkey"
            columns: ["reply_to_id"]
            isOneToOne: false
            referencedRelation: "community_messages"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "community_messages_sender_id_fkey"
            columns: ["sender_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "community_messages_sender_id_fkey"
            columns: ["sender_id"]
            isOneToOne: false
            referencedRelation: "v_university_leaderboard"
            referencedColumns: ["id"]
          },
        ]
      }
      community_poll_votes: {
        Row: {
          created_at: string
          message_id: string
          option_id: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          message_id: string
          option_id: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          message_id?: string
          option_id?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "community_poll_votes_message_id_fkey"
            columns: ["message_id"]
            isOneToOne: false
            referencedRelation: "community_messages"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "community_poll_votes_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "community_poll_votes_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "v_university_leaderboard"
            referencedColumns: ["id"]
          },
        ]
      }
      community_user_settings: {
        Row: {
          accessibility_preferences: NonNullable<Json>
          created_at: string
          media_preferences: NonNullable<Json>
          notification_preferences: NonNullable<Json>
          privacy_settings: NonNullable<Json>
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          accessibility_preferences?: NonNullable<Json>
          created_at?: string
          media_preferences?: NonNullable<Json>
          notification_preferences?: NonNullable<Json>
          privacy_settings?: NonNullable<Json>
          updated_at?: string
          user_id: string
        }
        Update: {
          accessibility_preferences?: NonNullable<Json>
          created_at?: string
          media_preferences?: NonNullable<Json>
          notification_preferences?: NonNullable<Json>
          privacy_settings?: NonNullable<Json>
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "community_user_settings_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "community_user_settings_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "v_university_leaderboard"
            referencedColumns: ["id"]
          },
        ]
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
        ComputedFields: never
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
        ComputedFields: never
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
      election_candidates: {
        Row: {
          created_at: string
          department: string
          election_id: string
          full_name: string
          id: string
          is_shortlisted: boolean
          manifesto: string
          submitted_by: string
          updated_at: string
          user_id: string | null
          verified_identity: boolean
          vote_count: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          department?: string
          election_id: string
          full_name: string
          id?: string
          is_shortlisted?: boolean
          manifesto?: string
          submitted_by?: string
          updated_at?: string
          user_id?: string | null
          verified_identity?: boolean
          vote_count?: number
        }
        Update: {
          created_at?: string
          department?: string
          election_id?: string
          full_name?: string
          id?: string
          is_shortlisted?: boolean
          manifesto?: string
          submitted_by?: string
          updated_at?: string
          user_id?: string | null
          verified_identity?: boolean
          vote_count?: number
        }
        Relationships: [
          {
            foreignKeyName: "election_candidates_election_id_fkey"
            columns: ["election_id"]
            isOneToOne: false
            referencedRelation: "elections"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "election_candidates_submitted_by_fkey"
            columns: ["submitted_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "election_candidates_submitted_by_fkey"
            columns: ["submitted_by"]
            isOneToOne: false
            referencedRelation: "v_university_leaderboard"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "election_candidates_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "election_candidates_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "v_university_leaderboard"
            referencedColumns: ["id"]
          },
        ]
      }
      election_votes: {
        Row: {
          cast_at: string
          created_at: string
          election_id: string
          id: string
          updated_at: string
          voter_id: string
        }
        ComputedFields: never
        Insert: {
          cast_at?: string
          created_at?: string
          election_id: string
          id?: string
          updated_at?: string
          voter_id: string
        }
        Update: {
          cast_at?: string
          created_at?: string
          election_id?: string
          id?: string
          updated_at?: string
          voter_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "election_votes_election_id_fkey"
            columns: ["election_id"]
            isOneToOne: false
            referencedRelation: "elections"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "election_votes_voter_id_fkey"
            columns: ["voter_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "election_votes_voter_id_fkey"
            columns: ["voter_id"]
            isOneToOne: false
            referencedRelation: "v_university_leaderboard"
            referencedColumns: ["id"]
          },
        ]
      }
      elections: {
        Row: {
          created_at: string
          created_by: string | null
          division: string
          election_year: number
          id: string
          phase: string
          sector_slug: string
          title: string
          university_id: string
          updated_at: string
          voting_date: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          division: string
          election_year: number
          id?: string
          phase?: string
          sector_slug?: string
          title: string
          university_id: string
          updated_at?: string
          voting_date: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          division?: string
          election_year?: number
          id?: string
          phase?: string
          sector_slug?: string
          title?: string
          university_id?: string
          updated_at?: string
          voting_date?: string
        }
        Relationships: [
          {
            foreignKeyName: "elections_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "elections_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "v_university_leaderboard"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "elections_university_id_fkey"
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
        ComputedFields: never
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
        ComputedFields: never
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
        ComputedFields: never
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
        ComputedFields: never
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
        ComputedFields: never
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
        ComputedFields: never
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
        ComputedFields: never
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
        ComputedFields: never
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
          updated_at: string
        }
        ComputedFields: never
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
          university_id: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          description?: string
          division_scope?: string
          id?: string
          is_active?: boolean
          name?: string
          portal_kind?: string
          slug?: string
          sort_order?: number
          university_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "portal_units_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "portal_units_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "v_university_leaderboard"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "portal_units_university_id_fkey"
            columns: ["university_id"]
            isOneToOne: false
            referencedRelation: "universities"
            referencedColumns: ["id"]
          },
        ]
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
          timings: NonNullable<Json>
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          city: string
          country: string
          created_at?: string
          date: string
          hijri_date?: string | null
          id?: string
          method?: number
          timings: NonNullable<Json>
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
          timings?: NonNullable<Json>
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
          is_cafe_student: boolean | null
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
        ComputedFields: never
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
          is_cafe_student?: boolean | null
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
          is_cafe_student?: boolean | null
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
          device_info: NonNullable<Json>
          id: string
          last_seen_at: string
          onesignal_subscription_id: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          device_info?: NonNullable<Json>
          id?: string
          last_seen_at?: string
          onesignal_subscription_id?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          device_info?: NonNullable<Json>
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
        ComputedFields: never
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
        ComputedFields: never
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
      unit_memberships: {
        Row: {
          assigned_by: string | null
          created_at: string
          custom_title: string | null
          division: string
          id: string
          is_active: boolean
          permissions: NonNullable<Json>
          portal_kind: string
          position_role: string
          unit_id: string
          university_id: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          assigned_by?: string | null
          created_at?: string
          custom_title?: string | null
          division?: string
          id?: string
          is_active?: boolean
          permissions?: NonNullable<Json>
          portal_kind: string
          position_role: string
          unit_id: string
          university_id: string
          updated_at?: string
          user_id: string
        }
        Update: {
          assigned_by?: string | null
          created_at?: string
          custom_title?: string | null
          division?: string
          id?: string
          is_active?: boolean
          permissions?: NonNullable<Json>
          portal_kind?: string
          position_role?: string
          unit_id?: string
          university_id?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "unit_memberships_assigned_by_fkey"
            columns: ["assigned_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "unit_memberships_assigned_by_fkey"
            columns: ["assigned_by"]
            isOneToOne: false
            referencedRelation: "v_university_leaderboard"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "unit_memberships_unit_id_fkey"
            columns: ["unit_id"]
            isOneToOne: false
            referencedRelation: "portal_units"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "unit_memberships_university_id_fkey"
            columns: ["university_id"]
            isOneToOne: false
            referencedRelation: "universities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "unit_memberships_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "unit_memberships_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "v_university_leaderboard"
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
        ComputedFields: never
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
        ComputedFields: never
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
        ComputedFields: never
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
          meta: NonNullable<Json>
          source: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          delta: number
          id?: string
          meta?: NonNullable<Json>
          source: string
          user_id: string
        }
        Update: {
          created_at?: string
          delta?: number
          id?: string
          meta?: NonNullable<Json>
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
        ComputedFields: never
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
        Args: Record<PropertyKey, never>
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
      cast_election_vote: {
        Args: { _candidate_id: string; _election_id: string }
        Returns: boolean
      }
      create_community_call: {
        Args: {
          _call_scope: string
          _callee_ids?: string[]
          _conversation_id: string
          _media_kind: string
        }
        Returns: string
      }
      get_community_directory: {
        Args: Record<PropertyKey, never>
        Returns: {
          avatar_url: string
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
      invite_call_participants: {
        Args: { _call_id: string; _user_ids: string[] }
        Returns: undefined
      }
      portal_staff_directory: {
        Args: Record<PropertyKey, never>
        Returns: {
          assigned_at: string
          custom_title: string
          department: string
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
          username: string
        }[]
      }
      send_call_signal: {
        Args: { _call_id: string; _event: string; _payload: Json }
        Returns: undefined
      }
      send_community_typing: {
        Args: { _conversation_id: string }
        Returns: undefined
      }
      update_community_call_status: {
        Args: { _call_id: string; _duration_sec?: number; _status: string }
        Returns: undefined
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
