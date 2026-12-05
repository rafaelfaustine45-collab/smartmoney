import 'server-only'
import { createClient } from '@/lib/supabase/server'
import type {
  BudgetRow,
  CategoryRow,
  ParentPermissionRow,
  ProfileRow,
  SavingsDepositRow,
  SavingsGoalRow,
  SavingTipRow,
  TransactionRow,
} from '@/lib/database.types'

export async function fetchActiveSavingTips(): Promise<SavingTipRow[]> {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from('saving_tips')
    .select('*')
    .eq('is_active', true)
    .order('created_at', { ascending: false })

  if (error || !data) {
    return []
  }
  return data as SavingTipRow[]
}

export interface UserFinanceBundle {
  categories: CategoryRow[]
  transactions: TransactionRow[]
  budgets: BudgetRow[]
  savingsGoals: SavingsGoalRow[]
  savingsDeposits: SavingsDepositRow[]
  parentPermissions: ParentPermissionRow[]
}

export async function fetchUserFinanceBundle(targetUserId: string): Promise<UserFinanceBundle> {
  const supabase = await createClient()

  const [catRes, txRes, budgetRes, goalRes, depRes, permRes] = await Promise.all([
    supabase
      .from('categories')
      .select('*')
      .eq('is_archived', false)
      .order('type', { ascending: true })
      .order('name', { ascending: true }),
    supabase
      .from('transactions')
      .select('*')
      .eq('user_id', targetUserId)
      .eq('is_archived', false)
      .order('tx_date', { ascending: false })
      .order('id', { ascending: false }),
    supabase
      .from('budgets')
      .select('*')
      .eq('user_id', targetUserId)
      .eq('is_archived', false)
      .order('month', { ascending: false }),
    supabase
      .from('savings_goals')
      .select('*')
      .eq('user_id', targetUserId)
      .eq('is_archived', false)
      .order('created_at', { ascending: false }),
    supabase
      .from('savings_deposits')
      .select('*')
      .eq('user_id', targetUserId)
      .order('created_at', { ascending: false })
      .limit(100),
    supabase
      .from('parent_permissions')
      .select('*')
      .eq('child_id', targetUserId)
      .eq('is_archived', false)
      .order('created_at', { ascending: false }),
  ])

  return {
    categories: (catRes.data ?? []) as CategoryRow[],
    transactions: (txRes.data ?? []) as TransactionRow[],
    budgets: (budgetRes.data ?? []) as BudgetRow[],
    savingsGoals: (goalRes.data ?? []) as SavingsGoalRow[],
    savingsDeposits: (depRes.data ?? []) as SavingsDepositRow[],
    parentPermissions: (permRes.data ?? []) as ParentPermissionRow[],
  }
}

export async function fetchAuthorizedChildren(): Promise<ProfileRow[]> {
  const supabase = await createClient()
  const { data: perms } = await supabase
    .from('parent_permissions')
    .select('child_id')
    .eq('is_archived', false)

  const childIds = Array.from(new Set((perms ?? []).map((p) => p.child_id)))
  if (childIds.length === 0) return []

  const { data: childProfiles } = await supabase
    .from('profiles')
    .select('*')
    .in('id', childIds)
    .eq('is_archived', false)
    .order('full_name', { ascending: true })

  return (childProfiles ?? []) as ProfileRow[]
}
