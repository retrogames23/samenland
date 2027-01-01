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
    PostgrestVersion: "14.18"
  }
  public: {
    Tables: {
      blessings: {
        Row: {
          created_at: string
          id: string
          kind: string
          seed_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          kind: string
          seed_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          kind?: string
          seed_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "blessings_seed_id_fkey"
            columns: ["seed_id"]
            isOneToOne: false
            referencedRelation: "seeds"
            referencedColumns: ["id"]
          },
        ]
      }
      boon_effects: {
        Row: {
          choice: string
          event: string
          frage: boolean
          growth: number
          hours: number
          min_cost: number
        }
        ComputedFields: never
        Insert: {
          choice: string
          event: string
          frage?: boolean
          growth: number
          hours: number
          min_cost?: number
        }
        Update: {
          choice?: string
          event?: string
          frage?: boolean
          growth?: number
          hours?: number
          min_cost?: number
        }
        Relationships: []
      }
      bug_reports: {
        Row: {
          body: string
          context: NonNullable<Json>
          created_at: string
          id: string
          kind: string
          sent_at: string | null
          shots: string[]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          body: string
          context?: NonNullable<Json>
          created_at?: string
          id?: string
          kind?: string
          sent_at?: string | null
          shots?: string[]
          user_id: string
        }
        Update: {
          body?: string
          context?: NonNullable<Json>
          created_at?: string
          id?: string
          kind?: string
          sent_at?: string | null
          shots?: string[]
          user_id?: string
        }
        Relationships: []
      }
      build_mail: {
        Row: {
          created_at: string
          enabled: boolean
          lang: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          enabled?: boolean
          lang?: string
          user_id: string
        }
        Update: {
          created_at?: string
          enabled?: boolean
          lang?: string
          user_id?: string
        }
        Relationships: []
      }
      build_mail_outbox: {
        Row: {
          attempts: number
          claim_token: string | null
          claimed_at: string | null
          created_at: string
          done_at: string
          item: string
          last_error: string | null
          purchase_id: string
          seed_id: string
          sent_at: string | null
          status: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          attempts?: number
          claim_token?: string | null
          claimed_at?: string | null
          created_at?: string
          done_at: string
          item: string
          last_error?: string | null
          purchase_id: string
          seed_id: string
          sent_at?: string | null
          status?: string
          user_id: string
        }
        Update: {
          attempts?: number
          claim_token?: string | null
          claimed_at?: string | null
          created_at?: string
          done_at?: string
          item?: string
          last_error?: string | null
          purchase_id?: string
          seed_id?: string
          sent_at?: string | null
          status?: string
          user_id?: string
        }
        Relationships: []
      }
      building_moves: {
        Row: {
          cost: number
          created_at: string
          id: string
          item: string
          seed_id: string
          user_id: string
          x: number
          y: number
        }
        ComputedFields: never
        Insert: {
          cost?: number
          created_at?: string
          id?: string
          item: string
          seed_id: string
          user_id: string
          x: number
          y: number
        }
        Update: {
          cost?: number
          created_at?: string
          id?: string
          item?: string
          seed_id?: string
          user_id?: string
          x?: number
          y?: number
        }
        Relationships: [
          {
            foreignKeyName: "building_moves_seed_id_fkey"
            columns: ["seed_id"]
            isOneToOne: false
            referencedRelation: "seeds"
            referencedColumns: ["id"]
          },
        ]
      }
      charters: {
        Row: {
          created_at: string
          id: string
          path: string
          seed_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          path: string
          seed_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          path?: string
          seed_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "charters_seed_id_fkey"
            columns: ["seed_id"]
            isOneToOne: true
            referencedRelation: "seeds"
            referencedColumns: ["id"]
          },
        ]
      }
      chat_blocks: {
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
      chat_messages: {
        Row: {
          body: string
          created_at: string
          edited_at: string | null
          id: string
          realm: string
          recipient_id: string | null
          sender_id: string
          sender_seed: string
        }
        ComputedFields: never
        Insert: {
          body: string
          created_at?: string
          edited_at?: string | null
          id?: string
          realm: string
          recipient_id?: string | null
          sender_id: string
          sender_seed: string
        }
        Update: {
          body?: string
          created_at?: string
          edited_at?: string | null
          id?: string
          realm?: string
          recipient_id?: string | null
          sender_id?: string
          sender_seed?: string
        }
        Relationships: [
          {
            foreignKeyName: "chat_messages_sender_seed_fkey"
            columns: ["sender_seed"]
            isOneToOne: false
            referencedRelation: "seeds"
            referencedColumns: ["id"]
          },
        ]
      }
      chat_reads: {
        Row: {
          channel: string
          seen_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          channel: string
          seen_at?: string
          user_id: string
        }
        Update: {
          channel?: string
          seen_at?: string
          user_id?: string
        }
        Relationships: []
      }
      chest_mail: {
        Row: {
          enabled: boolean
          lang: string
          last_sent_at: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          enabled?: boolean
          lang?: string
          last_sent_at?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          enabled?: boolean
          lang?: string
          last_sent_at?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      civic_place_certs: {
        Row: {
          chain: string
          issued_at: string
          realm: string
          seed_id: string
          user_id: string
          x: number
          y: number
        }
        ComputedFields: never
        Insert: {
          chain: string
          issued_at?: string
          realm: string
          seed_id: string
          user_id: string
          x: number
          y: number
        }
        Update: {
          chain?: string
          issued_at?: string
          realm?: string
          seed_id?: string
          user_id?: string
          x?: number
          y?: number
        }
        Relationships: [
          {
            foreignKeyName: "civic_place_certs_seed_id_fkey"
            columns: ["seed_id"]
            isOneToOne: false
            referencedRelation: "seeds"
            referencedColumns: ["id"]
          },
        ]
      }
      civic_quota: {
        Row: {
          seed_id: string
          stone: number
          through_day: string
          wood: number
        }
        ComputedFields: never
        Insert: {
          seed_id: string
          stone: number
          through_day: string
          wood: number
        }
        Update: {
          seed_id?: string
          stone?: number
          through_day?: string
          wood?: number
        }
        Relationships: [
          {
            foreignKeyName: "civic_quota_seed_id_fkey"
            columns: ["seed_id"]
            isOneToOne: true
            referencedRelation: "seeds"
            referencedColumns: ["id"]
          },
        ]
      }
      civic_sites: {
        Row: {
          build_from: string | null
          build_until: string | null
          chain: string
          created_at: string
          realm: string
          seed_id: string
          stage: string | null
          x: number
          y: number
        }
        ComputedFields: never
        Insert: {
          build_from?: string | null
          build_until?: string | null
          chain: string
          created_at?: string
          realm: string
          seed_id: string
          stage?: string | null
          x: number
          y: number
        }
        Update: {
          build_from?: string | null
          build_until?: string | null
          chain?: string
          created_at?: string
          realm?: string
          seed_id?: string
          stage?: string | null
          x?: number
          y?: number
        }
        Relationships: [
          {
            foreignKeyName: "civic_sites_seed_id_fkey"
            columns: ["seed_id"]
            isOneToOne: false
            referencedRelation: "seeds"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "civic_sites_stage_fkey"
            columns: ["stage"]
            isOneToOne: false
            referencedRelation: "civic_stage_defs"
            referencedColumns: ["item"]
          },
        ]
      }
      civic_stage_defs: {
        Row: {
          after_item: string | null
          build_days: number
          chain: string
          item: string
          min_rank: number
          price: number
          step: number
        }
        ComputedFields: never
        Insert: {
          after_item?: string | null
          build_days: number
          chain: string
          item: string
          min_rank: number
          price: number
          step: number
        }
        Update: {
          after_item?: string | null
          build_days?: number
          chain?: string
          item?: string
          min_rank?: number
          price?: number
          step?: number
        }
        Relationships: [
          {
            foreignKeyName: "civic_stage_defs_after_item_fkey"
            columns: ["after_item"]
            isOneToOne: false
            referencedRelation: "civic_stage_defs"
            referencedColumns: ["item"]
          },
        ]
      }
      civic_stages: {
        Row: {
          budget: number
          build_days: number
          done_at: string | null
          funded_at: string | null
          item: string
          kontor_spent: number
          material_at: string | null
          need_stone: number
          need_wood: number
          opened_at: string
          price: number
          seed_id: string
          stone_got: number
          wood_got: number
        }
        ComputedFields: never
        Insert: {
          budget: number
          build_days: number
          done_at?: string | null
          funded_at?: string | null
          item: string
          kontor_spent?: number
          material_at?: string | null
          need_stone: number
          need_wood: number
          opened_at?: string
          price: number
          seed_id: string
          stone_got?: number
          wood_got?: number
        }
        Update: {
          budget?: number
          build_days?: number
          done_at?: string | null
          funded_at?: string | null
          item?: string
          kontor_spent?: number
          material_at?: string | null
          need_stone?: number
          need_wood?: number
          opened_at?: string
          price?: number
          seed_id?: string
          stone_got?: number
          wood_got?: number
        }
        Relationships: [
          {
            foreignKeyName: "civic_stages_item_fkey"
            columns: ["item"]
            isOneToOne: false
            referencedRelation: "civic_stage_defs"
            referencedColumns: ["item"]
          },
          {
            foreignKeyName: "civic_stages_seed_id_fkey"
            columns: ["seed_id"]
            isOneToOne: false
            referencedRelation: "seeds"
            referencedColumns: ["id"]
          },
        ]
      }
      economy_sync_state: {
        Row: {
          singleton: boolean
          strict_since: string | null
        }
        ComputedFields: never
        Insert: {
          singleton?: boolean
          strict_since?: string | null
        }
        Update: {
          singleton?: boolean
          strict_since?: string | null
        }
        Relationships: []
      }
      encounters: {
        Row: {
          choice: string
          cost: number
          created_at: string
          event: string
          id: string
          request_id: string | null
          seed_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          choice: string
          cost?: number
          created_at?: string
          event: string
          id?: string
          request_id?: string | null
          seed_id: string
          user_id: string
        }
        Update: {
          choice?: string
          cost?: number
          created_at?: string
          event?: string
          id?: string
          request_id?: string | null
          seed_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "encounters_request_id_fkey"
            columns: ["request_id"]
            isOneToOne: false
            referencedRelation: "ratsbuch_requests"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "encounters_seed_id_fkey"
            columns: ["seed_id"]
            isOneToOne: false
            referencedRelation: "seeds"
            referencedColumns: ["id"]
          },
        ]
      }
      feast_reads: {
        Row: {
          feast: string
          read_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          feast: string
          read_at?: string
          user_id: string
        }
        Update: {
          feast?: string
          read_at?: string
          user_id?: string
        }
        Relationships: []
      }
      first_roads: {
        Row: {
          created_at: string
          id: string
          seed_id: string
          target_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          seed_id: string
          target_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          seed_id?: string
          target_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "first_roads_seed_id_fkey"
            columns: ["seed_id"]
            isOneToOne: false
            referencedRelation: "seeds"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "first_roads_target_id_fkey"
            columns: ["target_id"]
            isOneToOne: false
            referencedRelation: "seeds"
            referencedColumns: ["id"]
          },
        ]
      }
      founding_certs: {
        Row: {
          issued_at: string
          realm: string
          seed_id: string
          sig: string
          user_id: string
          x: number
          y: number
        }
        ComputedFields: never
        Insert: {
          issued_at?: string
          realm: string
          seed_id: string
          sig: string
          user_id: string
          x: number
          y: number
        }
        Update: {
          issued_at?: string
          realm?: string
          seed_id?: string
          sig?: string
          user_id?: string
          x?: number
          y?: number
        }
        Relationships: []
      }
      gift_reads: {
        Row: {
          gift_id: string
          read_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          gift_id: string
          read_at?: string
          user_id?: string
        }
        Update: {
          gift_id?: string
          read_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "gift_reads_gift_id_fkey"
            columns: ["gift_id"]
            isOneToOne: false
            referencedRelation: "gifts"
            referencedColumns: ["id"]
          },
        ]
      }
      gifts: {
        Row: {
          amount: number
          created_at: string
          from_seed: string | null
          id: string
          kind: string
          note: number
          to_seed: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          amount?: number
          created_at?: string
          from_seed?: string | null
          id?: string
          kind: string
          note?: number
          to_seed?: string | null
          user_id: string
        }
        Update: {
          amount?: number
          created_at?: string
          from_seed?: string | null
          id?: string
          kind?: string
          note?: number
          to_seed?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "gifts_from_seed_fkey"
            columns: ["from_seed"]
            isOneToOne: false
            referencedRelation: "seeds"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "gifts_to_seed_fkey"
            columns: ["to_seed"]
            isOneToOne: false
            referencedRelation: "seeds"
            referencedColumns: ["id"]
          },
        ]
      }
      integrity_events: {
        Row: {
          details: NonNullable<Json>
          fingerprint: string
          first_seen: string
          id: number
          kind: string
          last_seen: string
          seed_id: string | null
          seen: number
        }
        ComputedFields: never
        Insert: {
          details?: NonNullable<Json>
          fingerprint: string
          first_seen?: string
          id?: never
          kind: string
          last_seen?: string
          seed_id?: string | null
          seen?: number
        }
        Update: {
          details?: NonNullable<Json>
          fingerprint?: string
          first_seen?: string
          id?: never
          kind?: string
          last_seen?: string
          seed_id?: string | null
          seen?: number
        }
        Relationships: []
      }
      knighthoods: {
        Row: {
          created_at: string
          seed_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          seed_id: string
        }
        Update: {
          created_at?: string
          seed_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "knighthoods_seed_id_fkey"
            columns: ["seed_id"]
            isOneToOne: true
            referencedRelation: "seeds"
            referencedColumns: ["id"]
          },
        ]
      }
      letter_bodies: {
        Row: {
          body: string
          letter_id: string
          recipient_id: string | null
          sender_id: string
        }
        ComputedFields: never
        Insert: {
          body: string
          letter_id: string
          recipient_id?: string | null
          sender_id: string
        }
        Update: {
          body?: string
          letter_id?: string
          recipient_id?: string | null
          sender_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "letter_bodies_letter_id_fkey"
            columns: ["letter_id"]
            isOneToOne: true
            referencedRelation: "letters"
            referencedColumns: ["id"]
          },
        ]
      }
      letters: {
        Row: {
          created_at: string
          from_seed: string
          id: string
          to_seed: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          from_seed: string
          id?: string
          to_seed: string
          user_id: string
        }
        Update: {
          created_at?: string
          from_seed?: string
          id?: string
          to_seed?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "letters_from_seed_fkey"
            columns: ["from_seed"]
            isOneToOne: false
            referencedRelation: "seeds"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "letters_to_seed_fkey"
            columns: ["to_seed"]
            isOneToOne: false
            referencedRelation: "seeds"
            referencedColumns: ["id"]
          },
        ]
      }
      market_sales: {
        Row: {
          created_at: string
          day: string
          id: string
          reward: number
          seed_id: string
          small: boolean
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          day?: string
          id?: string
          reward?: number
          seed_id: string
          small?: boolean
          user_id: string
        }
        Update: {
          created_at?: string
          day?: string
          id?: string
          reward?: number
          seed_id?: string
          small?: boolean
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "market_sales_seed_id_fkey"
            columns: ["seed_id"]
            isOneToOne: false
            referencedRelation: "seeds"
            referencedColumns: ["id"]
          },
        ]
      }
      plantings: {
        Row: {
          created_at: string
          id: string
          kind: string
          seed_id: string
          x: number
          y: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          kind: string
          seed_id: string
          x: number
          y: number
        }
        Update: {
          created_at?: string
          id?: string
          kind?: string
          seed_id?: string
          x?: number
          y?: number
        }
        Relationships: [
          {
            foreignKeyName: "plantings_seed_id_fkey"
            columns: ["seed_id"]
            isOneToOne: false
            referencedRelation: "seeds"
            referencedColumns: ["id"]
          },
        ]
      }
      princely_errands: {
        Row: {
          created_at: string
          errand: string
          id: string
          seed_id: string
          task_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          errand: string
          id?: string
          seed_id: string
          task_id: string
        }
        Update: {
          created_at?: string
          errand?: string
          id?: string
          seed_id?: string
          task_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "princely_errands_seed_id_fkey"
            columns: ["seed_id"]
            isOneToOne: false
            referencedRelation: "seeds"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "princely_errands_task_id_fkey"
            columns: ["task_id"]
            isOneToOne: false
            referencedRelation: "princely_tasks"
            referencedColumns: ["id"]
          },
        ]
      }
      princely_tasks: {
        Row: {
          accepted_at: string
          done_at: string | null
          id: string
          reward: number
          seed_id: string
          step: number
          swapped_at: string | null
          task: string
        }
        ComputedFields: never
        Insert: {
          accepted_at?: string
          done_at?: string | null
          id?: string
          reward?: number
          seed_id: string
          step: number
          swapped_at?: string | null
          task: string
        }
        Update: {
          accepted_at?: string
          done_at?: string | null
          id?: string
          reward?: number
          seed_id?: string
          step?: number
          swapped_at?: string | null
          task?: string
        }
        Relationships: [
          {
            foreignKeyName: "princely_tasks_seed_id_fkey"
            columns: ["seed_id"]
            isOneToOne: false
            referencedRelation: "seeds"
            referencedColumns: ["id"]
          },
        ]
      }
      purchases: {
        Row: {
          cost: number
          created_at: string
          id: string
          item: string
          kontor_max: number | null
          material: Json | null
          seed_id: string
          user_id: string
          x: number | null
          y: number | null
        }
        ComputedFields: never
        Insert: {
          cost?: number
          created_at?: string
          id?: string
          item: string
          kontor_max?: number | null
          material?: Json | null
          seed_id: string
          user_id: string
          x?: number | null
          y?: number | null
        }
        Update: {
          cost?: number
          created_at?: string
          id?: string
          item?: string
          kontor_max?: number | null
          material?: Json | null
          seed_id?: string
          user_id?: string
          x?: number | null
          y?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "purchases_seed_id_fkey"
            columns: ["seed_id"]
            isOneToOne: false
            referencedRelation: "seeds"
            referencedColumns: ["id"]
          },
        ]
      }
      quest_claims: {
        Row: {
          created_at: string
          id: string
          quest: string
          reward: number
          seed_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          quest: string
          reward?: number
          seed_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          quest?: string
          reward?: number
          seed_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "quest_claims_seed_id_fkey"
            columns: ["seed_id"]
            isOneToOne: false
            referencedRelation: "seeds"
            referencedColumns: ["id"]
          },
        ]
      }
      rank_certificates: {
        Row: {
          certified_at: string
          citizens: number
          rank: number
          seed_id: string
          ways: number
        }
        ComputedFields: never
        Insert: {
          certified_at?: string
          citizens?: number
          rank: number
          seed_id: string
          ways?: number
        }
        Update: {
          certified_at?: string
          citizens?: number
          rank?: number
          seed_id?: string
          ways?: number
        }
        Relationships: []
      }
      ratsbuch_requests: {
        Row: {
          closed_at: string | null
          created_at: string
          day: string
          id: string
          kind: string
          seed_id: string
          status: string
        }
        ComputedFields: never
        Insert: {
          closed_at?: string | null
          created_at?: string
          day: string
          id?: string
          kind: string
          seed_id: string
          status?: string
        }
        Update: {
          closed_at?: string | null
          created_at?: string
          day?: string
          id?: string
          kind?: string
          seed_id?: string
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "ratsbuch_requests_seed_id_fkey"
            columns: ["seed_id"]
            isOneToOne: false
            referencedRelation: "seeds"
            referencedColumns: ["id"]
          },
        ]
      }
      ratsbuch_state: {
        Row: {
          seed_id: string
          through_day: string
        }
        ComputedFields: never
        Insert: {
          seed_id: string
          through_day: string
        }
        Update: {
          seed_id?: string
          through_day?: string
        }
        Relationships: [
          {
            foreignKeyName: "ratsbuch_state_seed_id_fkey"
            columns: ["seed_id"]
            isOneToOne: true
            referencedRelation: "seeds"
            referencedColumns: ["id"]
          },
        ]
      }
      referral_codes: {
        Row: {
          code: string
          created_at: string
          seed_id: string
        }
        ComputedFields: never
        Insert: {
          code: string
          created_at?: string
          seed_id: string
        }
        Update: {
          code?: string
          created_at?: string
          seed_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "referral_codes_seed_id_fkey"
            columns: ["seed_id"]
            isOneToOne: true
            referencedRelation: "seeds"
            referencedColumns: ["id"]
          },
        ]
      }
      referrals: {
        Row: {
          created_at: string
          id: string
          referee_seed: string | null
          referee_user: string
          referrer_seed: string | null
          reward: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          referee_seed?: string | null
          referee_user: string
          referrer_seed?: string | null
          reward?: number
        }
        Update: {
          created_at?: string
          id?: string
          referee_seed?: string | null
          referee_user?: string
          referrer_seed?: string | null
          reward?: number
        }
        Relationships: [
          {
            foreignKeyName: "referrals_referee_seed_fkey"
            columns: ["referee_seed"]
            isOneToOne: false
            referencedRelation: "seeds"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "referrals_referrer_seed_fkey"
            columns: ["referrer_seed"]
            isOneToOne: false
            referencedRelation: "seeds"
            referencedColumns: ["id"]
          },
        ]
      }
      resource_ledger: {
        Row: {
          amount: number
          at: string
          created_at: string
          id: string
          kind: string
          ref: string
          resource: string
          seed_id: string
        }
        ComputedFields: never
        Insert: {
          amount: number
          at: string
          created_at?: string
          id?: string
          kind: string
          ref: string
          resource: string
          seed_id: string
        }
        Update: {
          amount?: number
          at?: string
          created_at?: string
          id?: string
          kind?: string
          ref?: string
          resource?: string
          seed_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "resource_ledger_seed_id_fkey"
            columns: ["seed_id"]
            isOneToOne: false
            referencedRelation: "seeds"
            referencedColumns: ["id"]
          },
        ]
      }
      resource_state: {
        Row: {
          seed_id: string
          through_day: string
        }
        ComputedFields: never
        Insert: {
          seed_id: string
          through_day: string
        }
        Update: {
          seed_id?: string
          through_day?: string
        }
        Relationships: [
          {
            foreignKeyName: "resource_state_seed_id_fkey"
            columns: ["seed_id"]
            isOneToOne: true
            referencedRelation: "seeds"
            referencedColumns: ["id"]
          },
        ]
      }
      ritter_sitze: {
        Row: {
          created_at: string
          realm: string
          seed_id: string
          x: number
          y: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          realm: string
          seed_id: string
          x: number
          y: number
        }
        Update: {
          created_at?: string
          realm?: string
          seed_id?: string
          x?: number
          y?: number
        }
        Relationships: [
          {
            foreignKeyName: "ritter_sitze_seed_id_fkey"
            columns: ["seed_id"]
            isOneToOne: true
            referencedRelation: "seeds"
            referencedColumns: ["id"]
          },
        ]
      }
      road_archive: {
        Row: {
          done_at: string
          ended_at: string
          id: number
          seed_id: string
        }
        ComputedFields: never
        Insert: {
          done_at: string
          ended_at: string
          id?: never
          seed_id: string
        }
        Update: {
          done_at?: string
          ended_at?: string
          id?: never
          seed_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "road_archive_seed_id_fkey"
            columns: ["seed_id"]
            isOneToOne: false
            referencedRelation: "seeds"
            referencedColumns: ["id"]
          },
        ]
      }
      seeds: {
        Row: {
          created_at: string
          hue: number
          id: string
          mayor_age: number | null
          mayor_gender: string | null
          mayor_traits: string[] | null
          name: string
          owner: string
          realm: string
          renamed_at: string | null
          user_id: string | null
          x: number
          y: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          hue?: number
          id?: string
          mayor_age?: number | null
          mayor_gender?: string | null
          mayor_traits?: string[] | null
          name: string
          owner: string
          realm?: string
          renamed_at?: string | null
          user_id?: string | null
          x: number
          y: number
        }
        Update: {
          created_at?: string
          hue?: number
          id?: string
          mayor_age?: number | null
          mayor_gender?: string | null
          mayor_traits?: string[] | null
          name?: string
          owner?: string
          realm?: string
          renamed_at?: string | null
          user_id?: string | null
          x?: number
          y?: number
        }
        Relationships: []
      }
      signposts: {
        Row: {
          created_at: string
          id: string
          message: string
          seed_id: string
          target_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          message: string
          seed_id: string
          target_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          message?: string
          seed_id?: string
          target_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "signposts_seed_id_fkey"
            columns: ["seed_id"]
            isOneToOne: false
            referencedRelation: "seeds"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "signposts_target_id_fkey"
            columns: ["target_id"]
            isOneToOne: false
            referencedRelation: "seeds"
            referencedColumns: ["id"]
          },
        ]
      }
      stift_stages: {
        Row: {
          bau: string
          done_at: string | null
          funded_at: string | null
          kontor: number | null
          nr: number
          opened_at: string
          paid: number
          price: number
          seed_id: string
          stone_store: number | null
          until_at: string | null
          wood_store: number | null
        }
        ComputedFields: never
        Insert: {
          bau: string
          done_at?: string | null
          funded_at?: string | null
          kontor?: number | null
          nr: number
          opened_at?: string
          paid?: number
          price: number
          seed_id: string
          stone_store?: number | null
          until_at?: string | null
          wood_store?: number | null
        }
        Update: {
          bau?: string
          done_at?: string | null
          funded_at?: string | null
          kontor?: number | null
          nr?: number
          opened_at?: string
          paid?: number
          price?: number
          seed_id?: string
          stone_store?: number | null
          until_at?: string | null
          wood_store?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "stift_stages_seed_id_fkey"
            columns: ["seed_id"]
            isOneToOne: false
            referencedRelation: "seeds"
            referencedColumns: ["id"]
          },
        ]
      }
      story_state: {
        Row: {
          access: string
          applied_actions: string[]
          done_at: string | null
          events: NonNullable<Json>
          facts: NonNullable<Json>
          rev: number
          seed_id: string
          started_at: string
          step: string
          story: string
          story_version: number
          task_started_at: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          access: string
          applied_actions: string[]
          done_at?: string | null
          events: NonNullable<Json>
          facts: NonNullable<Json>
          rev: number
          seed_id: string
          started_at: string
          step: string
          story: string
          story_version: number
          task_started_at?: string | null
          updated_at: string
        }
        Update: {
          access?: string
          applied_actions?: string[]
          done_at?: string | null
          events?: NonNullable<Json>
          facts?: NonNullable<Json>
          rev?: number
          seed_id?: string
          started_at?: string
          step?: string
          story?: string
          story_version?: number
          task_started_at?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "story_state_seed_id_fkey"
            columns: ["seed_id"]
            isOneToOne: false
            referencedRelation: "seeds"
            referencedColumns: ["id"]
          },
        ]
      }
      stroll_memory: {
        Row: {
          data: NonNullable<Json>
          rev: number
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          data: NonNullable<Json>
          rev: number
          updated_at: string
          user_id: string
        }
        Update: {
          data?: NonNullable<Json>
          rev?: number
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      supporter_rewards: {
        Row: {
          amount_cents: number
          created_at: string
          environment: string
          id: string
          reward: string
          seed_id: string
          stripe_session_id: string
        }
        ComputedFields: never
        Insert: {
          amount_cents: number
          created_at?: string
          environment?: string
          id?: string
          reward: string
          seed_id: string
          stripe_session_id: string
        }
        Update: {
          amount_cents?: number
          created_at?: string
          environment?: string
          id?: string
          reward?: string
          seed_id?: string
          stripe_session_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "supporter_rewards_seed_id_fkey"
            columns: ["seed_id"]
            isOneToOne: false
            referencedRelation: "seeds"
            referencedColumns: ["id"]
          },
        ]
      }
      survey_answers: {
        Row: {
          answers: NonNullable<Json>
          created_at: string
          lang: string
          status: string
          survey: string
          user_id: string
          wish: string
        }
        ComputedFields: never
        Insert: {
          answers?: NonNullable<Json>
          created_at?: string
          lang?: string
          status: string
          survey?: string
          user_id: string
          wish?: string
        }
        Update: {
          answers?: NonNullable<Json>
          created_at?: string
          lang?: string
          status?: string
          survey?: string
          user_id?: string
          wish?: string
        }
        Relationships: []
      }
      tax_cutover: {
        Row: {
          at: string
          singleton: boolean
        }
        ComputedFields: never
        Insert: {
          at?: string
          singleton?: boolean
        }
        Update: {
          at?: string
          singleton?: boolean
        }
        Relationships: []
      }
      tax_receipts: {
        Row: {
          assessed_at: string
          day: number
          households: number
          income: number
          population: number
          seed_id: string
          version: number
        }
        ComputedFields: never
        Insert: {
          assessed_at: string
          day: number
          households: number
          income: number
          population: number
          seed_id: string
          version?: number
        }
        Update: {
          assessed_at?: string
          day?: number
          households?: number
          income?: number
          population?: number
          seed_id?: string
          version?: number
        }
        Relationships: [
          {
            foreignKeyName: "tax_receipts_seed_id_fkey"
            columns: ["seed_id"]
            isOneToOne: false
            referencedRelation: "seeds"
            referencedColumns: ["id"]
          },
        ]
      }
      twin_votes: {
        Row: {
          created_at: string
          id: string
          pact: string
          partner_id: string
          seed_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          pact: string
          partner_id: string
          seed_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          pact?: string
          partner_id?: string
          seed_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "twin_votes_partner_id_fkey"
            columns: ["partner_id"]
            isOneToOne: false
            referencedRelation: "seeds"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "twin_votes_seed_id_fkey"
            columns: ["seed_id"]
            isOneToOne: false
            referencedRelation: "seeds"
            referencedColumns: ["id"]
          },
        ]
      }
      twin_works: {
        Row: {
          cost: number
          created_at: string
          id: string
          partner_id: string | null
          seed_id: string
          user_id: string
          work: string
        }
        ComputedFields: never
        Insert: {
          cost?: number
          created_at?: string
          id?: string
          partner_id?: string | null
          seed_id: string
          user_id: string
          work: string
        }
        Update: {
          cost?: number
          created_at?: string
          id?: string
          partner_id?: string | null
          seed_id?: string
          user_id?: string
          work?: string
        }
        Relationships: [
          {
            foreignKeyName: "twin_works_partner_id_fkey"
            columns: ["partner_id"]
            isOneToOne: false
            referencedRelation: "seeds"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "twin_works_seed_id_fkey"
            columns: ["seed_id"]
            isOneToOne: false
            referencedRelation: "seeds"
            referencedColumns: ["id"]
          },
        ]
      }
      user_activity: {
        Row: {
          lang: string
          last_active_at: string
          user_id: string
          warning_sent_at: string | null
        }
        ComputedFields: never
        Insert: {
          lang?: string
          last_active_at?: string
          user_id: string
          warning_sent_at?: string | null
        }
        Update: {
          lang?: string
          last_active_at?: string
          user_id?: string
          warning_sent_at?: string | null
        }
        Relationships: []
      }
      user_days: {
        Row: {
          day: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          day: string
          user_id: string
        }
        Update: {
          day?: string
          user_id?: string
        }
        Relationships: []
      }
      user_roles: {
        Row: {
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
      versorgung_tage: {
        Row: {
          art: string
          bedarf: number
          beleg: NonNullable<Json>
          bis: string
          esser: number
          gaeste: number
          gebucht_am: string
          getreide: number
          kaese: number
          mehl: number
          regel: number
          seed_id: string
          tag: number
          ungedeckt: number
        }
        ComputedFields: never
        Insert: {
          art: string
          bedarf: number
          beleg: NonNullable<Json>
          bis: string
          esser: number
          gaeste: number
          gebucht_am?: string
          getreide: number
          kaese: number
          mehl: number
          regel: number
          seed_id: string
          tag: number
          ungedeckt: number
        }
        Update: {
          art?: string
          bedarf?: number
          beleg?: NonNullable<Json>
          bis?: string
          esser?: number
          gaeste?: number
          gebucht_am?: string
          getreide?: number
          kaese?: number
          mehl?: number
          regel?: number
          seed_id?: string
          tag?: number
          ungedeckt?: number
        }
        Relationships: [
          {
            foreignKeyName: "versorgung_tage_seed_id_fkey"
            columns: ["seed_id"]
            isOneToOne: false
            referencedRelation: "seeds"
            referencedColumns: ["id"]
          },
        ]
      }
      village_dogs: {
        Row: {
          name: string
          seed_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          name: string
          seed_id: string
          updated_at?: string
        }
        Update: {
          name?: string
          seed_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "village_dogs_seed_id_fkey"
            columns: ["seed_id"]
            isOneToOne: true
            referencedRelation: "seeds"
            referencedColumns: ["id"]
          },
        ]
      }
      village_sites: {
        Row: {
          certified_at: string
          seed_id: string
          way: string
        }
        ComputedFields: never
        Insert: {
          certified_at?: string
          seed_id: string
          way: string
        }
        Update: {
          certified_at?: string
          seed_id?: string
          way?: string
        }
        Relationships: [
          {
            foreignKeyName: "village_sites_seed_id_fkey"
            columns: ["seed_id"]
            isOneToOne: true
            referencedRelation: "seeds"
            referencedColumns: ["id"]
          },
        ]
      }
      village_visits: {
        Row: {
          created_at: string
          id: string
          last_at: string | null
          reward: number
          visited_seed: string | null
          visitor_seed: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          last_at?: string | null
          reward?: number
          visited_seed?: string | null
          visitor_seed: string
        }
        Update: {
          created_at?: string
          id?: string
          last_at?: string | null
          reward?: number
          visited_seed?: string | null
          visitor_seed?: string
        }
        Relationships: [
          {
            foreignKeyName: "village_visits_visited_seed_fkey"
            columns: ["visited_seed"]
            isOneToOne: false
            referencedRelation: "seeds"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "village_visits_visitor_seed_fkey"
            columns: ["visitor_seed"]
            isOneToOne: false
            referencedRelation: "seeds"
            referencedColumns: ["id"]
          },
        ]
      }
      village_world_rev: {
        Row: {
          changed_at: string
          rev: number
          seed_id: string
        }
        ComputedFields: never
        Insert: {
          changed_at?: string
          rev: number
          seed_id: string
        }
        Update: {
          changed_at?: string
          rev?: number
          seed_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "village_world_rev_seed_id_fkey"
            columns: ["seed_id"]
            isOneToOne: true
            referencedRelation: "seeds"
            referencedColumns: ["id"]
          },
        ]
      }
      wedding_audit_retry: {
        Row: {
          attempts: number
          first_failed: string
          last_failed: string
          message: string
          realm: string
          seed_id: string
        }
        ComputedFields: never
        Insert: {
          attempts?: number
          first_failed?: string
          last_failed?: string
          message: string
          realm: string
          seed_id: string
        }
        Update: {
          attempts?: number
          first_failed?: string
          last_failed?: string
          message?: string
          realm?: string
          seed_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "wedding_audit_retry_seed_id_fkey"
            columns: ["seed_id"]
            isOneToOne: true
            referencedRelation: "seeds"
            referencedColumns: ["id"]
          },
        ]
      }
      wedding_audit_state: {
        Row: {
          after_seed: string | null
          realm: string
          rounds: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          after_seed?: string | null
          realm: string
          rounds?: number
          updated_at?: string
        }
        Update: {
          after_seed?: string | null
          realm?: string
          rounds?: number
          updated_at?: string
        }
        Relationships: []
      }
      wedding_quarantine: {
        Row: {
          details: NonNullable<Json>
          detected_at: string
          id: number
          indices: number[]
          reason: string
          release_note: string | null
          released_at: string | null
          seed_id: string
        }
        ComputedFields: never
        Insert: {
          details?: NonNullable<Json>
          detected_at?: string
          id?: number
          indices?: number[]
          reason: string
          release_note?: string | null
          released_at?: string | null
          seed_id: string
        }
        Update: {
          details?: NonNullable<Json>
          detected_at?: string
          id?: number
          indices?: number[]
          reason?: string
          release_note?: string | null
          released_at?: string | null
          seed_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "wedding_quarantine_seed_id_fkey"
            columns: ["seed_id"]
            isOneToOne: false
            referencedRelation: "seeds"
            referencedColumns: ["id"]
          },
        ]
      }
      wedding_receipts: {
        Row: {
          dowry: number
          is_grand: boolean
          is_town: boolean
          next_at: string | null
          occurred_at: string
          seed_id: string
          version: number
          wedding_index: number
        }
        ComputedFields: never
        Insert: {
          dowry: number
          is_grand: boolean
          is_town: boolean
          next_at?: string | null
          occurred_at: string
          seed_id: string
          version?: number
          wedding_index: number
        }
        Update: {
          dowry?: number
          is_grand?: boolean
          is_town?: boolean
          next_at?: string | null
          occurred_at?: string
          seed_id?: string
          version?: number
          wedding_index?: number
        }
        Relationships: [
          {
            foreignKeyName: "wedding_receipts_seed_id_fkey"
            columns: ["seed_id"]
            isOneToOne: false
            referencedRelation: "seeds"
            referencedColumns: ["id"]
          },
        ]
      }
      wedding_settlement: {
        Row: {
          anchor_index: number
          quiet_until: string
          seed_id: string
          settled_through: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          anchor_index: number
          quiet_until: string
          seed_id: string
          settled_through: string
          updated_at?: string
        }
        Update: {
          anchor_index?: number
          quiet_until?: string
          seed_id?: string
          settled_through?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "wedding_settlement_seed_id_fkey"
            columns: ["seed_id"]
            isOneToOne: true
            referencedRelation: "seeds"
            referencedColumns: ["id"]
          },
        ]
      }
      wonder_finds: {
        Row: {
          created_at: string
          first: boolean
          id: string
          realm: string
          reward: number
          seed_id: string
          site: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          first?: boolean
          id?: string
          realm: string
          reward?: number
          seed_id: string
          site: string
        }
        Update: {
          created_at?: string
          first?: boolean
          id?: string
          realm?: string
          reward?: number
          seed_id?: string
          site?: string
        }
        Relationships: [
          {
            foreignKeyName: "wonder_finds_seed_id_fkey"
            columns: ["seed_id"]
            isOneToOne: false
            referencedRelation: "seeds"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "wonder_finds_site_fkey"
            columns: ["site"]
            isOneToOne: false
            referencedRelation: "wonder_sites"
            referencedColumns: ["key"]
          },
        ]
      }
      wonder_sites: {
        Row: {
          key: string
          kind: string
          x: number
          y: number
        }
        ComputedFields: never
        Insert: {
          key: string
          kind: string
          x: number
          y: number
        }
        Update: {
          key?: string
          kind?: string
          x?: number
          y?: number
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      abandon_village: { Args: { _seed: string }; Returns: undefined }
      active_boons: { Args: { _at: string; _seed: string }; Returns: number }
      ankauf_book: {
        Args: {
          _d: string
          _d0: string
          _owner: string
          _seed: string
          _stone: number
          _wood: number
        }
        Returns: undefined
      }
      ankauf_price: {
        Args: { _at: string; _resource: string; _seed: string }
        Returns: number
      }
      ankauf_since: { Args: { _realm: string }; Returns: string }
      build_mail_claim: {
        Args: {
          _lease_minutes?: number
          _limit?: number
          _max_attempts?: number
        }
        Returns: {
          attempts: number
          claim_token: string | null
          claimed_at: string | null
          created_at: string
          done_at: string
          item: string
          last_error: string | null
          purchase_id: string
          seed_id: string
          sent_at: string | null
          status: string
          user_id: string
        }[]
        SetofOptions: {
          from: "*"
          to: "build_mail_outbox"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      build_mail_enqueue: {
        Args: {
          _done: string
          _item: string
          _purchase: string
          _seed: string
          _user: string
        }
        Returns: boolean
      }
      build_mail_finish: {
        Args: {
          _error?: string
          _ok: boolean
          _purchase: string
          _token: string
        }
        Returns: boolean
      }
      build_mail_retry: { Args: { _purchase: string }; Returns: boolean }
      charter_tax: {
        Args: { _at: string; _charter: string; _created: string }
        Returns: number
      }
      civic_cash_from: { Args: { _seed: string; _t: string }; Returns: number }
      civic_day: {
        Args: { _d: string; _d0: string; _seed: string }
        Returns: undefined
      }
      civic_deposit_price: {
        Args: { _amount: number; _item: string; _seed: string }
        Returns: number
      }
      civic_open: {
        Args: { _budget: number; _item: string; _seed: string }
        Returns: Json
      }
      civic_place: { Args: { _chain: string; _seed: string }; Returns: Json }
      civic_place_redeem: {
        Args: { _chain: string; _seed: string }
        Returns: undefined
      }
      civic_raise_budget: {
        Args: { _budget: number; _item: string; _seed: string }
        Returns: Json
      }
      civic_raise_budget_v2: {
        Args: { _budget: number; _client: number; _item: string; _seed: string }
        Returns: Json
      }
      claim_invite: { Args: { _code: string; _seed: string }; Returns: number }
      claim_referral: { Args: { _ref: string; _seed: string }; Returns: number }
      claim_visit: {
        Args: { _seed: string; _visited: string }
        Returns: number
      }
      claim_wonder: { Args: { _seed: string; _site: string }; Returns: number }
      client_gate_lead: { Args: Record<PropertyKey, never>; Returns: string }
      client_gate_open: { Args: { _seed: string }; Returns: boolean }
      client_protocol_min: { Args: Record<PropertyKey, never>; Returns: number }
      dorffragen_answer: {
        Args: { _choice: string; _event: string }
        Returns: {
          cost: number
          stone: number
          wood: number
        }[]
      }
      dorffragen_resources: {
        Args: {
          _paid: boolean
          _ref: string
          _seed: string
          _stone: number
          _wood: number
        }
        Returns: undefined
      }
      dorffragen_since: { Args: { _realm: string }; Returns: string }
      dorftag_book: {
        Args: {
          _nach_tag: number
          _rows: Json
          _seed: string
          _steuer: Json
          _world_rev: number
        }
        Returns: Json
      }
      economy_guard_check: {
        Args: Record<PropertyKey, never>
        Returns: {
          fehler: number
          pruefung: string
        }[]
      }
      economy_integrity_check: {
        Args: Record<PropertyKey, never>
        Returns: {
          fehler: number
          pruefung: string
        }[]
      }
      economy_sync_strict: {
        Args: Record<PropertyKey, never>
        Returns: boolean
      }
      economy_world_check: {
        Args: { _seed: string; _world_rev: number }
        Returns: undefined
      }
      encounter_pack_since: { Args: { _realm: string }; Returns: string }
      encounter_resources: {
        Args: { _ref: string; _seed: string; _stone: number; _wood: number }
        Returns: undefined
      }
      estate_assessment: {
        Args: { _pop: number; _wealth: number }
        Returns: number
      }
      founding_lock_key: { Args: { _realm: string }; Returns: number }
      founding_world_sig: {
        Args: { _realm: string; _x: number; _y: number }
        Returns: string
      }
      ft2_1_since: { Args: { _realm: string }; Returns: string }
      ft2_3_since: { Args: { _realm: string }; Returns: string }
      ft2_4_since: { Args: { _realm: string }; Returns: string }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      integrity_event: {
        Args: {
          _details: Json
          _fingerprint: string
          _kind: string
          _seed: string
        }
        Returns: number
      }
      mark_blocked: {
        Args: { _realm: string; _x: number; _y: number }
        Returns: boolean
      }
      meister_since: { Args: { _realm: string }; Returns: string }
      monument_base_price: { Args: { _item: string }; Returns: number }
      monument_deposit_price: {
        Args: { _amount: number; _item: string; _seed: string }
        Returns: number
      }
      monument_new_price: { Args: { _item: string }; Returns: number }
      monument_paid: { Args: { _item: string; _seed: string }; Returns: number }
      monument_price_since: { Args: { _realm: string }; Returns: string }
      monument_step_price: {
        Args: { _item: string; _seed: string }
        Returns: number
      }
      move_price: { Args: { _item: string }; Returns: number }
      princely_audience: { Args: { _seed: string }; Returns: string }
      princely_errand: {
        Args: { _errand: string; _seed: string }
        Returns: number
      }
      princely_knight: { Args: { _seed: string }; Returns: string }
      princely_road_open: { Args: { _seed: string }; Returns: boolean }
      princely_swap: { Args: { _seed: string }; Returns: string }
      princely_task_def: {
        Args: { _step: number }
        Returns: Record<string, unknown>
      }
      princely_task_met: {
        Args: { _seed: string; _since: string; _task: string }
        Returns: boolean
      }
      purge_user_data: { Args: { _uid: string }; Returns: undefined }
      ratsbuch_decline: {
        Args: { _request: string; _seed: string }
        Returns: boolean
      }
      ratsbuch_kind: {
        Args: { _age_h: number; _day: string; _seed: string }
        Returns: string
      }
      ratsbuch_refresh: { Args: { _seed: string }; Returns: number }
      ratsbuch_refresh_at: {
        Args: { _seed: string; _today: string }
        Returns: number
      }
      ratsbuch_since: { Args: Record<PropertyKey, never>; Returns: string }
      realm_day_start: { Args: { _seed: string }; Returns: string }
      referral_code: { Args: { _seed: string }; Returns: string }
      rename_seed: {
        Args: { p_name: string; p_seed: string }
        Returns: undefined
      }
      resource_book: {
        Args: {
          _amount: number
          _at: string
          _kind: string
          _ref: string
          _resource: string
          _seed: string
        }
        Returns: boolean
      }
      resource_cap: {
        Args: { _at: string; _resource: string; _seed: string }
        Returns: number
      }
      resource_daily: { Args: { _day: string; _rate: number }; Returns: number }
      resource_kontor: {
        Args: { _seed: string; _stone: number; _wood: number }
        Returns: number
      }
      resource_kontor_at: {
        Args: { _at: string; _seed: string; _stone: number; _wood: number }
        Returns: number
      }
      resource_overview: { Args: { _seed: string }; Returns: Json }
      resource_overview_v2: {
        Args: { _client: number; _seed: string }
        Returns: Json
      }
      resource_rate: {
        Args: { _at: string; _resource: string; _seed: string }
        Returns: number
      }
      resource_refresh: { Args: { _seed: string }; Returns: undefined }
      resource_refresh_at: {
        Args: { _seed: string; _today: string }
        Returns: undefined
      }
      resource_refresh_try: {
        Args: { _seed: string; _today: string }
        Returns: string
      }
      resource_stock: {
        Args: { _before?: string; _resource: string; _seed: string }
        Returns: number
      }
      resources_since: { Args: { _realm: string }; Returns: string }
      road_done: { Args: { _a: string; _b: string }; Returns: string }
      road_finish: {
        Args: {
          _ax: number
          _ay: number
          _bx: number
          _by: number
          _ta: string
          _tb: string
        }
        Returns: string
      }
      road_hours: {
        Args: { _ax: number; _ay: number; _bx: number; _by: number }
        Returns: number
      }
      send_letter: {
        Args: { _body: string; _from: string; _to: string }
        Returns: string
      }
      sitz_bauen: {
        Args: {
          _at: string
          _seed: string
          _sig: string
          _user: string
          _x: number
          _y: number
        }
        Returns: Json
      }
      sitz_belegt: {
        Args: { _realm: string; _x: number; _y: number }
        Returns: boolean
      }
      stift_close: {
        Args: { _bau: string; _client: number; _max: number; _seed: string }
        Returns: Json
      }
      stift_deposit: {
        Args: {
          _amount: number
          _bau: string
          _client: number
          _n: number
          _seed: string
        }
        Returns: Json
      }
      stift_endowed_at: {
        Args: { _at: string; _bau: string; _seed: string }
        Returns: boolean
      }
      stift_enter: {
        Args: { _bau: string; _client: number; _seed: string }
        Returns: string
      }
      stift_free_quota: {
        Args: { _seed: string }
        Returns: Record<string, unknown>
      }
      stift_neu: { Args: { _seed: string }; Returns: boolean }
      stift_neu_since: { Args: { _realm: string }; Returns: string }
      stift_open: {
        Args: { _bau: string; _client: number; _seed: string }
        Returns: Json
      }
      stift_overview: {
        Args: { _client: number; _seed: string }
        Returns: Json
      }
      stift_reserved: {
        Args: { _seed: string }
        Returns: Record<string, unknown>
      }
      stift_row_price: {
        Args: { _cost: number; _item: string; _seed: string }
        Returns: number
      }
      stift_since: { Args: { _realm: string }; Returns: string }
      stift_until_at: {
        Args: { _at: string; _bau: string; _seed: string }
        Returns: string
      }
      stift_vorrang: { Args: { _seed: string }; Returns: string }
      story_apply: {
        Args: {
          _access: string
          _action: string
          _basis?: Json
          _first: string
          _pace: string
          _rev: number
          _seed: string
          _story: string
          _t: Json
          _user: string
          _version: number
        }
        Returns: Json
      }
      stroll_memory_keep: {
        Args: { _data: Json; _rev: number }
        Returns: number
      }
      survey_open: { Args: Record<PropertyKey, never>; Returns: boolean }
      survey_submit: {
        Args: { _answers: Json; _lang: string; _status: string; _wish: string }
        Returns: boolean
      }
      tax_receipt_start: { Args: Record<PropertyKey, never>; Returns: string }
      tax_receipts_book: {
        Args: { _rows: Json; _seed: string; _world_rev: number }
        Returns: Json
      }
      touch_activity: { Args: { _lang?: string }; Returns: undefined }
      update_mayor: {
        Args: {
          _age: number
          _gender: string
          _owner: string
          _seed: string
          _traits: string[]
        }
        Returns: undefined
      }
      versorgung_book: {
        Args: {
          _nach_tag: number
          _rows: Json
          _seed: string
          _world_rev: number
        }
        Returns: Json
      }
      versorgung_pruefung: {
        Args: { _seed?: string }
        Returns: {
          anzahl: number
          art: string
          pruefung: string
        }[]
      }
      versorgung_since: { Args: { _realm: string }; Returns: string }
      versorgung_zeile_fehler: {
        Args: { _vor: Json; _z: Json }
        Returns: string
      }
      versorgungsstand: { Args: { _seed: string }; Returns: Json }
      village_balance: { Args: { _seed: string }; Returns: number }
      village_balance_checked: { Args: { _seed: string }; Returns: Json }
      village_balance_legacy: {
        Args: { _at: string; _seed: string }
        Returns: number
      }
      village_balance_walk: {
        Args: { _at: string; _seed: string; _since: string }
        Returns: number
      }
      village_capped_tax: {
        Args: { _at: string; _seed: string }
        Returns: number
      }
      village_capped_tax_fast: {
        Args: { _at: string; _seed: string }
        Returns: number
      }
      village_civic_wealth: {
        Args: { _at: string; _seed: string }
        Returns: number
      }
      village_dowry: {
        Args: { _at: string; _created: string }
        Returns: number
      }
      village_estate_tax: {
        Args: { _at: string; _seed: string }
        Returns: number
      }
      village_estate_tax_legacy: {
        Args: { _at: string; _seed: string }
        Returns: number
      }
      village_last_seen: {
        Args: { _seeds: string[] }
        Returns: {
          days_ago: number
          seed_id: string
        }[]
      }
      village_raid_list: {
        Args: { _from: string; _seed: string; _to: string }
        Returns: {
          loss: number
          t: string
        }[]
      }
      village_raids: {
        Args: { _at: string; _created: string; _seed: string }
        Returns: number
      }
      village_receipt_total: { Args: { _seed: string }; Returns: number }
      village_tax: { Args: { _at: string; _created: string }; Returns: number }
      village_tax_pop: {
        Args: { _at: string; _h: number; _seed: string }
        Returns: number
      }
      village_wedding_list: {
        Args: { _at: string; _food: string[]; _seed: string }
        Returns: {
          dowry: number
          t: string
        }[]
      }
      village_weddings: {
        Args: { _at: string; _seed: string }
        Returns: {
          dowry: number
          last_at: string
          n: number
        }[]
      }
      village_weddings_fast: {
        Args: { _at: string; _seed: string }
        Returns: {
          dowry: number
          last_at: string
          n: number
        }[]
      }
      village_weddings_legacy: {
        Args: { _at: string; _seed: string }
        Returns: {
          dowry: number
          last_at: string
          n: number
        }[]
      }
      visit_reward: { Args: { _age_hours: number }; Returns: number }
      wedding_activation_inventory: {
        Args: Record<PropertyKey, never>
        Returns: {
          abweichungen: number
          anker_naechste: string
          belege: number
          grund: string
          klasse: string
          nachweis_bis: string
          nachweis_ruhig_bis: string
          quarantaene: string
          realm: string
          seed_id: string
          status: string
        }[]
      }
      wedding_anchor_inventory: {
        Args: Record<PropertyKey, never>
        Returns: {
          alt_abweichend: number
          anker_bei: string
          belege: number
          hoechster_index: number
          kettenbrueche: number
          klasse: string
          naechste: string
          quarantaene: string
          realm: string
          seed_id: string
          v2_ohne_anker: number
        }[]
      }
      wedding_audit_advance: {
        Args: { _expect: string; _next: string; _realm: string }
        Returns: boolean
      }
      wedding_audit_retry_clear: { Args: { _seed: string }; Returns: boolean }
      wedding_audit_retry_set: {
        Args: { _message: string; _realm: string; _seed: string }
        Returns: number
      }
      wedding_audit_touch: { Args: { _realm: string }; Returns: undefined }
      wedding_lock_key: { Args: { _seed: string }; Returns: number }
      wedding_money_check: {
        Args: { _price: number; _seed: string }
        Returns: undefined
      }
      wedding_quarantine_release: {
        Args: { _note: string; _seed: string }
        Returns: number
      }
      wedding_quarantine_set: {
        Args: {
          _details: Json
          _indices: number[]
          _reason: string
          _seed: string
        }
        Returns: number
      }
      wedding_quarantine_set_v2: {
        Args: {
          _details: Json
          _indices: number[]
          _reason: string
          _seed: string
          _world_rev: number
        }
        Returns: number
      }
      wedding_receipt_diff: {
        Args: { _seed: string }
        Returns: {
          idx: number
          receipt_at: string
          receipt_dowry: number
          sql_at: string
          sql_dowry: number
        }[]
      }
      wedding_receipt_inventory: {
        Args: Record<PropertyKey, never>
        Returns: {
          belege: number
          doppelt: number
          falsche_version: number
          fehlt: number
          luecken: number
          realm: string
          seed_id: string
          weicht_ab: number
        }[]
      }
      wedding_receipts_book: {
        Args: { _rows: Json; _seed: string }
        Returns: Json
      }
      wedding_receipts_book_v2: {
        Args: { _rows: Json; _seed: string; _world_rev: number }
        Returns: Json
      }
      wedding_settle: {
        Args: { _rows: Json; _seed: string; _through: string }
        Returns: Json
      }
      wedding_settle_v2: {
        Args: {
          _rows: Json
          _seed: string
          _through: string
          _world_rev: number
        }
        Returns: Json
      }
      wedding_settled_at: {
        Args: { _at: string; _seed: string }
        Returns: boolean
      }
      wedding_switch_since: { Args: { _realm: string }; Returns: string }
      zuzug_staende: { Args: { _realm: string }; Returns: Json }
    }
    Enums: {
      app_role: "admin" | "user"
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
      app_role: ["admin", "user"],
    },
  },
} as const
