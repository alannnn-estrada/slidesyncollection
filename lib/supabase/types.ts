export type Json = string | number | boolean | null | { [key: string]: Json } | Json[]

export type Database = {
  public: {
    Tables: {
      sessions: {
        Row: {
          id: string
          host_id: string
          title: string
          code: string
          status: 'waiting' | 'live' | 'ended'
          current_slide: number
          total_slides: number
          confetti_slide: number | null
          is_public: boolean
          join_password: string | null
          created_at: string
        }
        Insert: {
          host_id: string
          title: string
          code: string
          status?: 'waiting' | 'live' | 'ended'
          current_slide?: number
          total_slides?: number
          confetti_slide?: number | null
          is_public?: boolean
          join_password?: string | null
        }
        Update: {
          title?: string
          status?: 'waiting' | 'live' | 'ended'
          current_slide?: number
          total_slides?: number
          confetti_slide?: number | null
          is_public?: boolean
          join_password?: string | null
        }
        Relationships: []
      }
      slides: {
        Row: {
          id: string
          session_id: string
          slide_index: number
          content: string
          notes: string | null
        }
        Insert: {
          session_id: string
          slide_index: number
          content: string
          notes?: string | null
        }
        Update: {
          content?: string
          notes?: string | null
        }
        Relationships: []
      }
      guests: {
        Row: {
          id: string
          session_id: string
          fingerprint: string
          ip: string | null
          nickname: string | null
          joined_at: string
          last_seen: string
        }
        Insert: {
          session_id: string
          fingerprint: string
          ip?: string | null
          nickname?: string | null
        }
        Update: {
          nickname?: string | null
          last_seen?: string
        }
        Relationships: []
      }
      polls: {
        Row: {
          id: string
          session_id: string
          slide_index: number | null
          question: string
          options: Json
          is_active: boolean
          created_at: string
        }
        Insert: {
          session_id: string
          question: string
          options: Json
          slide_index?: number | null
          is_active?: boolean
        }
        Update: {
          is_active?: boolean
          question?: string
          options?: Json
        }
        Relationships: []
      }
      poll_votes: {
        Row: {
          id: string
          poll_id: string
          guest_id: string
          option_id: string
          created_at: string
        }
        Insert: {
          poll_id: string
          guest_id: string
          option_id: string
        }
        Update: {
          [key: string]: never
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      [_ in never]: never
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

export type Session = Database['public']['Tables']['sessions']['Row']
export type Slide = Database['public']['Tables']['slides']['Row']
export type Guest = Database['public']['Tables']['guests']['Row']
export type Poll = Database['public']['Tables']['polls']['Row'] & {
  options: { id: string; text: string }[]
}
export type PollVote = Database['public']['Tables']['poll_votes']['Row']
