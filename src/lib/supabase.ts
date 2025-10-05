import { createClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

export const supabase = createClient(supabaseUrl, supabaseAnonKey);

export type Gender = 'male' | 'female' | 'other';

export interface FamilyMember {
  id: string;
  first_name: string;
  last_name: string;
  birth_date?: string;
  death_date?: string;
  birth_place?: string;
  current_location?: string;
  gender?: Gender;
  photo_url?: string;
  notes?: string;
  created_at: string;
  updated_at: string;
}

export type RelationshipType = 'parent' | 'child' | 'spouse' | 'sibling' | 'cousin' | 'aunt_uncle' | 'nephew_niece' | 'godparent';

export interface FamilyRelationship {
  id: string;
  person1_id: string;
  person2_id: string;
  relationship_type: RelationshipType;
  created_at: string;
}

export interface MigrationLocation {
  id: string;
  family_member_id: string;
  location_name: string;
  latitude?: number;
  longitude?: number;
  start_year?: number;
  end_year?: number;
  order_index: number;
  location_type: 'birth' | 'lived' | 'current' | 'death';
  duration_years?: number;
  notes?: string;
  created_at: string;
}

export interface FamilyHistory {
  id: string;
  family_name: string;
  history_text: string;
  created_at: string;
  updated_at: string;
}

export interface MemberNote {
  id: string;
  about_member_id: string;
  written_by_member_id: string;
  note_text: string;
  created_at: string;
  updated_at: string;
}
