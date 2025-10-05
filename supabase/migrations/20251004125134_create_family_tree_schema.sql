/*
  # Create Family Tree Schema

  1. New Tables
    - `family_members`
      - `id` (uuid, primary key)
      - `first_name` (text, required) - Member's first name
      - `last_name` (text, required) - Member's last name
      - `birth_date` (date, optional) - Date of birth
      - `death_date` (date, optional) - Date of death
      - `birth_place` (text, optional) - Place of birth
      - `current_location` (text, optional) - Current or last known location
      - `notes` (text, optional) - Additional information
      - `created_at` (timestamptz) - Record creation timestamp
      - `updated_at` (timestamptz) - Record update timestamp
    
    - `family_relationships`
      - `id` (uuid, primary key)
      - `parent_id` (uuid, foreign key) - Reference to parent member
      - `child_id` (uuid, foreign key) - Reference to child member
      - `created_at` (timestamptz) - Record creation timestamp
    
    - `migration_locations`
      - `id` (uuid, primary key)
      - `family_member_id` (uuid, foreign key) - Reference to family member
      - `location_name` (text, required) - Name of the location
      - `latitude` (numeric, optional) - Latitude coordinate
      - `longitude` (numeric, optional) - Longitude coordinate
      - `start_year` (integer, optional) - Year they moved to this location
      - `end_year` (integer, optional) - Year they left this location
      - `order_index` (integer, required) - Order of location in migration path
      - `created_at` (timestamptz) - Record creation timestamp

  2. Security
    - Enable RLS on all tables
    - Add policies for public read access (since this is a personal family tree)
    - Add policies for authenticated insert/update/delete operations
*/

-- Create family_members table
CREATE TABLE IF NOT EXISTS family_members (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  first_name text NOT NULL,
  last_name text NOT NULL,
  birth_date date,
  death_date date,
  birth_place text,
  current_location text,
  notes text,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- Create family_relationships table
CREATE TABLE IF NOT EXISTS family_relationships (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  parent_id uuid NOT NULL REFERENCES family_members(id) ON DELETE CASCADE,
  child_id uuid NOT NULL REFERENCES family_members(id) ON DELETE CASCADE,
  created_at timestamptz DEFAULT now(),
  CONSTRAINT different_parent_child CHECK (parent_id != child_id),
  CONSTRAINT unique_parent_child UNIQUE (parent_id, child_id)
);

-- Create migration_locations table
CREATE TABLE IF NOT EXISTS migration_locations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  family_member_id uuid NOT NULL REFERENCES family_members(id) ON DELETE CASCADE,
  location_name text NOT NULL,
  latitude numeric,
  longitude numeric,
  start_year integer,
  end_year integer,
  order_index integer NOT NULL DEFAULT 0,
  created_at timestamptz DEFAULT now()
);

-- Create indexes for better query performance
CREATE INDEX IF NOT EXISTS idx_relationships_parent ON family_relationships(parent_id);
CREATE INDEX IF NOT EXISTS idx_relationships_child ON family_relationships(child_id);
CREATE INDEX IF NOT EXISTS idx_migration_locations_member ON migration_locations(family_member_id);
CREATE INDEX IF NOT EXISTS idx_migration_locations_order ON migration_locations(family_member_id, order_index);

-- Enable Row Level Security
ALTER TABLE family_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE family_relationships ENABLE ROW LEVEL SECURITY;
ALTER TABLE migration_locations ENABLE ROW LEVEL SECURITY;

-- RLS Policies for family_members
CREATE POLICY "Anyone can view family members"
  ON family_members FOR SELECT
  USING (true);

CREATE POLICY "Authenticated users can insert family members"
  ON family_members FOR INSERT
  TO authenticated
  WITH CHECK (true);

CREATE POLICY "Authenticated users can update family members"
  ON family_members FOR UPDATE
  TO authenticated
  USING (true)
  WITH CHECK (true);

CREATE POLICY "Authenticated users can delete family members"
  ON family_members FOR DELETE
  TO authenticated
  USING (true);

-- RLS Policies for family_relationships
CREATE POLICY "Anyone can view relationships"
  ON family_relationships FOR SELECT
  USING (true);

CREATE POLICY "Authenticated users can insert relationships"
  ON family_relationships FOR INSERT
  TO authenticated
  WITH CHECK (true);

CREATE POLICY "Authenticated users can update relationships"
  ON family_relationships FOR UPDATE
  TO authenticated
  USING (true)
  WITH CHECK (true);

CREATE POLICY "Authenticated users can delete relationships"
  ON family_relationships FOR DELETE
  TO authenticated
  USING (true);

-- RLS Policies for migration_locations
CREATE POLICY "Anyone can view migration locations"
  ON migration_locations FOR SELECT
  USING (true);

CREATE POLICY "Authenticated users can insert migration locations"
  ON migration_locations FOR INSERT
  TO authenticated
  WITH CHECK (true);

CREATE POLICY "Authenticated users can update migration locations"
  ON migration_locations FOR UPDATE
  TO authenticated
  USING (true)
  WITH CHECK (true);

CREATE POLICY "Authenticated users can delete migration locations"
  ON migration_locations FOR DELETE
  TO authenticated
  USING (true);