export interface Paginated<T> {
  items: T[];
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface NamedEntity {
  id: string;
  name: string;
  key?: string;
  description?: string | null;
  status?: string;
  createdAt?: string;
  updatedAt?: string;
}
