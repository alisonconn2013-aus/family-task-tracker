export type Profile = {
  id: string;
  full_name: string;
  email: string;
};

export type Task = {
  id: string;
  title: string;
  assigned_to: string | null;
  created_by: string | null;
  due_date: string | null; // YYYY-MM-DD
  done: boolean;
  created_at: string;
};
