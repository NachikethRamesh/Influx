/**
 * Repository factory.
 * This provides a single import location so storage backend can be swapped later.
 */

import {
  InMemoryInventoryRepository,
  type InventoryRepository,
} from "@/infrastructure/repositories/inventory-repository";
import { SupabaseInventoryRepository } from "@/infrastructure/repositories/supabase-inventory-repository";
import { getSupabaseEnv, isInMemoryDbEnabled } from "@/shared/config/env";

// Hold a singleton repository instance to avoid duplicate store initialization.
let repository: InventoryRepository | null = null;

// Return the active repository implementation.
export function getInventoryRepository(): InventoryRepository {
  // Reuse singleton repository for consistent state during request handling.
  if (!repository) {
    const supabaseEnv = getSupabaseEnv();
    repository = !isInMemoryDbEnabled() && supabaseEnv.configured
      ? new SupabaseInventoryRepository()
      : new InMemoryInventoryRepository();
  }

  return repository;
}
