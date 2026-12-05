export type UserRole = 'admin' | 'user' | 'parent'
export type TransactionType = 'income' | 'expense'
export type SavingsStatus = 'Berjalan' | 'Tercapai'
export type TipTone = 'emerald' | 'amber' | 'sky'

export type ProfileRow = {
  id: string
  full_name: string
  email: string
  role: UserRole
  onboarding_completed: boolean
  is_active: boolean
  is_archived: boolean
  last_active_at: string
  created_at: string
  updated_at: string
}

export type CategoryRow = {
  id: number
  name: string
  type: TransactionType
  is_default: boolean
  is_archived: boolean
  created_by: string | null
  created_at: string
  updated_at: string
}

export type TransactionRow = {
  id: number
  user_id: string
  tx_date: string
  type: TransactionType
  amount: number
  category_id: number | null
  category_name: string
  note: string
  is_archived: boolean
  archived_at: string | null
  created_at: string
  updated_at: string
}

export type BudgetRow = {
  id: number
  user_id: string
  month: string
  category_name: string
  limit_amount: number
  is_archived: boolean
  created_at: string
  updated_at: string
}

export type SavingsGoalRow = {
  id: number
  user_id: string
  goal_name: string
  target_amount: number
  collected_amount: number
  target_date: string | null
  status: SavingsStatus
  is_archived: boolean
  created_at: string
  updated_at: string
}

export type SavingsDepositRow = {
  id: number
  goal_id: number
  user_id: string
  amount: number
  note: string
  created_at: string
}

export type ParentPermissionRow = {
  id: number
  child_id: string
  parent_email: string
  is_archived: boolean
  revoked_at: string | null
  created_at: string
}

export type SavingTipRow = {
  id: number
  title: string
  body: string
  tone: TipTone
  is_active: boolean
  created_by: string | null
  created_at: string
  updated_at: string
}

export type AdminAuditLogRow = {
  id: number
  actor_id: string | null
  actor_email: string
  action: string
  target_label: string
  created_at: string
}

export type AdminAccountSummary = {
  id: string
  full_name: string
  email: string
  role: UserRole
  onboarding_completed: boolean
  is_active: boolean
  is_archived: boolean
  last_active_at: string
  created_at: string
  total_transactions: number
}

export type WebActivityPoint = {
  day: string
  new_users: number
  tx_count: number
}

export type Database = {
  __InternalSupabase: {
    PostgrestVersion: '12'
  }
  public: {
    Tables: {
      profiles: {
        Row: ProfileRow
        Insert: {
          id: string
          full_name: string
          email: string
          role?: UserRole
          onboarding_completed?: boolean
          is_active?: boolean
          is_archived?: boolean
          last_active_at?: string
          created_at?: string
          updated_at?: string
        }
        Update: {
          full_name?: string
          email?: string
          role?: UserRole
          onboarding_completed?: boolean
          is_active?: boolean
          is_archived?: boolean
          last_active_at?: string
          updated_at?: string
        }
        Relationships: []
      }
      categories: {
        Row: CategoryRow
        Insert: {
          name: string
          type: TransactionType
          is_default?: boolean
          is_archived?: boolean
          created_by?: string | null
        }
        Update: {
          name?: string
          type?: TransactionType
          is_archived?: boolean
        }
        Relationships: []
      }
      transactions: {
        Row: TransactionRow
        Insert: {
          user_id: string
          tx_date: string
          type: TransactionType
          amount: number
          category_id?: number | null
          category_name: string
          note?: string
          is_archived?: boolean
        }
        Update: {
          tx_date?: string
          type?: TransactionType
          amount?: number
          category_id?: number | null
          category_name?: string
          note?: string
          is_archived?: boolean
        }
        Relationships: []
      }
      budgets: {
        Row: BudgetRow
        Insert: {
          user_id: string
          month: string
          category_name: string
          limit_amount: number
          is_archived?: boolean
        }
        Update: {
          month?: string
          category_name?: string
          limit_amount?: number
          is_archived?: boolean
        }
        Relationships: []
      }
      savings_goals: {
        Row: SavingsGoalRow
        Insert: {
          user_id: string
          goal_name: string
          target_amount: number
          collected_amount?: number
          target_date?: string | null
          status?: SavingsStatus
          is_archived?: boolean
        }
        Update: {
          goal_name?: string
          target_amount?: number
          target_date?: string | null
          is_archived?: boolean
        }
        Relationships: []
      }
      savings_deposits: {
        Row: SavingsDepositRow
        Insert: {
          goal_id: number
          user_id: string
          amount: number
          note?: string
        }
        Update: {
          note?: string
        }
        Relationships: []
      }
      parent_permissions: {
        Row: ParentPermissionRow
        Insert: {
          child_id: string
          parent_email: string
          is_archived?: boolean
        }
        Update: {
          is_archived?: boolean
          revoked_at?: string | null
        }
        Relationships: []
      }
      saving_tips: {
        Row: SavingTipRow
        Insert: {
          title: string
          body: string
          tone?: TipTone
          is_active?: boolean
          created_by?: string | null
        }
        Update: {
          title?: string
          body?: string
          tone?: TipTone
          is_active?: boolean
        }
        Relationships: []
      }
      admin_audit_logs: {
        Row: AdminAuditLogRow
        Insert: {
          actor_id?: string | null
          actor_email: string
          action: string
          target_label?: string
        }
        Update: Record<string, never>
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      deposit_savings: {
        Args: {
          p_goal_id: number
          p_amount: number
          p_note?: string
        }
        Returns: SavingsGoalRow
      }
      admin_get_accounts_summary: {
        Args: Record<string, never>
        Returns: AdminAccountSummary[]
      }
      admin_set_account_status: {
        Args: {
          p_target_user_id: string
          p_is_active: boolean
          p_is_archived: boolean
        }
        Returns: ProfileRow
      }
      admin_set_user_role: {
        Args: {
          p_target_user_id: string
          p_new_role: UserRole
        }
        Returns: ProfileRow
      }
      admin_update_member: {
        Args: {
          p_target_user_id: string
          p_full_name: string
          p_role: UserRole
          p_is_active: boolean
          p_is_archived?: boolean
        }
        Returns: ProfileRow
      }
      admin_get_web_activity_stats: {
        Args: Record<string, never>
        Returns: WebActivityPoint[]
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
