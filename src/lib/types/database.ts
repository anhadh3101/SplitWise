export type GroupRole = "owner" | "member";

export type Profile = {
  id: string;
  email: string | null;
  name: string;
  stripe_customer_id: string | null;
  default_payment_method_id: string | null;
  stripe_account_id: string | null;
  connect_onboarding_complete: boolean;
  payment_method_ready: boolean;
};

export type Group = {
  id: string;
  name: string;
  created_by: string;
  created_at: string;
  updated_at: string;
};

export type GroupWithRole = Group & {
  role: GroupRole;
};

export type GroupInvite = {
  id: string;
  group_id: string;
  code: string;
  created_by: string;
  created_at: string;
  expires_at: string;
};

export type Expense = {
  id: string;
  group_id: string;
  description: string;
  amount_cents: number;
  paid_by: string;
  created_by: string;
  created_at: string;
};

export type ExpenseSplit = {
  id: string;
  expense_id: string;
  user_id: string;
  share_cents: number;
};

export type SettlementStatus = "pending" | "completed" | "failed";

export type Settlement = {
  id: string;
  group_id: string;
  from_user: string;
  to_user: string;
  amount_cents: number;
  created_by: string;
  created_at: string;
  stripe_payment_intent_id: string | null;
  status: SettlementStatus;
};

export type UserBalance = {
  user_id: string;
  balance_cents: number;
};

export type SimplifiedDebt = {
  from_user: string;
  to_user: string;
  amount_cents: number;
};
